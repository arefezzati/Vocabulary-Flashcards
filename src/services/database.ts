import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { Collection, UserSettings, Word, WordStats, WordAudio, TTSSettings } from '../types';
import { v4 as uuidv4 } from 'uuid';

interface FlashcardsDB extends DBSchema {
  collections: {
    key: string;
    value: Collection;
    indexes: { 'by-name': string };
  };
  settings: {
    key: string;
    value: UserSettings;
  };
  audioRecordings: {
    key: string;
    value: {
      id: string;
      wordId: string;
      blob: Blob;
      createdAt: string;
    };
  };
}

const DB_NAME = 'vocabulary-flashcards';
const DB_VERSION = 2;

let dbInstance: IDBPDatabase<FlashcardsDB> | null = null;

// Default TTS settings
const DEFAULT_TTS_SETTINGS: TTSSettings = {
  enabled: true,
  voiceURI: null,
  voiceName: null,
  rate: 1.0,
  pitch: 1.0,
};

export async function getDB(): Promise<IDBPDatabase<FlashcardsDB>> {
  if (dbInstance) return dbInstance;

  dbInstance = await openDB<FlashcardsDB>(DB_NAME, DB_VERSION, {
    upgrade(db: IDBPDatabase<FlashcardsDB>, _oldVersion: number, _newVersion: number | null) {
      // Collections store
      if (!db.objectStoreNames.contains('collections')) {
        const collectionStore = db.createObjectStore('collections', {
          keyPath: 'meta.collectionId',
        });
        collectionStore.createIndex('by-name', 'meta.name');
      }

      // Settings store
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings');
      }

      // Audio recordings store (new in v2)
      if (!db.objectStoreNames.contains('audioRecordings')) {
        db.createObjectStore('audioRecordings', {
          keyPath: 'id',
        });
      }
    },
  });

  return dbInstance;
}

// Settings Operations
export async function getSettings(): Promise<UserSettings | null> {
  const db = await getDB();
  const settings = await db.get('settings', 'user-settings');
  return settings ?? null;
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  const db = await getDB();
  await db.put('settings', settings, 'user-settings');
}

export async function updateSettings(partial: Partial<UserSettings>): Promise<UserSettings> {
  const current = await getSettings();
  const updated: UserSettings = {
    nativeLanguage: partial.nativeLanguage ?? current?.nativeLanguage ?? 'tr',
    targetLanguage: partial.targetLanguage ?? current?.targetLanguage ?? 'en',
    onboardingComplete: partial.onboardingComplete ?? current?.onboardingComplete ?? false,
    exportFormat: partial.exportFormat ?? current?.exportFormat ?? 'json',
    theme: partial.theme ?? current?.theme ?? 'dark',
    ttsSettings: partial.ttsSettings ?? current?.ttsSettings ?? DEFAULT_TTS_SETTINGS,
  };
  await saveSettings(updated);
  return updated;
}

// Collection Operations
export async function getAllCollections(): Promise<Collection[]> {
  const db = await getDB();
  return db.getAll('collections');
}

export async function getCollection(collectionId: string): Promise<Collection | undefined> {
  const db = await getDB();
  return db.get('collections', collectionId);
}

export async function createCollection(name: string, definition: string): Promise<Collection> {
  const db = await getDB();
  const settings = await getSettings();
  
  const collection: Collection = {
    meta: {
      collectionId: uuidv4(),
      name,
      definition,
      nativeLanguage: settings?.nativeLanguage || 'tr',
      targetLanguage: settings?.targetLanguage || 'en',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      exportFormat: settings?.exportFormat || 'json',
    },
    words: [],
  };

  await db.put('collections', collection);
  return collection;
}

export async function updateCollection(collectionId: string, updates: Partial<Collection['meta']>): Promise<Collection | null> {
  const db = await getDB();
  const collection = await db.get('collections', collectionId);
  
  if (!collection) return null;

  collection.meta = {
    ...collection.meta,
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  await db.put('collections', collection);
  return collection;
}

export async function deleteCollection(collectionId: string): Promise<void> {
  const db = await getDB();
  await db.delete('collections', collectionId);
}

// Word Operations
export function createWordAudio(): WordAudio {
  return {
    hasRecording: false,
    recordingId: null,
    recordedAt: null,
  };
}

export function createWordStats(): WordStats {
  return {
    createdAt: new Date().toISOString(),
    lastSeenAt: null,
    exposures: 0,
    // New 3-level rating counts
    hardCount: 0,
    goodCount: 0,
    easyCount: 0,
    // Legacy fields
    correctCount: 0,
    wrongCount: 0,
    currentStreak: 0,
    bestStreak: 0,
    firstMasteredAt: null,
    mastered: false,
    learnedAtAttempt: null,
    reviewHistory: [],
    schedule: {
      stage: 0,
      nextDueAt: new Date().toISOString(),
      lastRating: null,
    },
  };
}

// Migrate old word format to new format
function migrateWord(word: any): Word {
  return {
    id: word.id,
    name: word.name,
    baseForm: word.baseForm ?? word.simpleWord ?? '',
    baseFormMeaning: word.baseFormMeaning ?? '',
    definition: word.definition,
    examples: word.examples,
    audio: word.audio ?? createWordAudio(),
    stats: {
      ...word.stats,
      hardCount: word.stats.hardCount ?? word.stats.wrongCount ?? 0,
      goodCount: word.stats.goodCount ?? 0,
      easyCount: word.stats.easyCount ?? word.stats.correctCount ?? 0,
      schedule: {
        ...word.stats.schedule,
        lastRating: word.stats.schedule.lastRating ?? 
          (word.stats.schedule.lastResult === 'correct' ? 'good' : 
           word.stats.schedule.lastResult === 'wrong' ? 'hard' : null),
      },
    },
  };
}

export async function addWord(
  collectionId: string,
  wordData: Omit<Word, 'id' | 'stats' | 'audio'>
): Promise<Word | null> {
  const db = await getDB();
  const collection = await db.get('collections', collectionId);
  
  if (!collection) return null;

  const word: Word = {
    id: uuidv4(),
    ...wordData,
    audio: createWordAudio(),
    stats: createWordStats(),
  };

  collection.words.push(word);
  collection.meta.updatedAt = new Date().toISOString();
  
  await db.put('collections', collection);
  return word;
}

export async function updateWord(
  collectionId: string,
  wordId: string,
  updates: Partial<Omit<Word, 'id' | 'stats'>>
): Promise<Word | null> {
  const db = await getDB();
  const collection = await db.get('collections', collectionId);
  
  if (!collection) return null;

  const wordIndex = collection.words.findIndex((w: Word) => w.id === wordId);
  if (wordIndex === -1) return null;

  collection.words[wordIndex] = {
    ...collection.words[wordIndex],
    ...updates,
  };
  collection.meta.updatedAt = new Date().toISOString();

  await db.put('collections', collection);
  return collection.words[wordIndex];
}

export async function updateWordStats(
  collectionId: string,
  wordId: string,
  stats: WordStats
): Promise<Word | null> {
  const db = await getDB();
  const collection = await db.get('collections', collectionId);
  
  if (!collection) return null;

  const wordIndex = collection.words.findIndex((w: Word) => w.id === wordId);
  if (wordIndex === -1) return null;

  collection.words[wordIndex].stats = stats;
  collection.meta.updatedAt = new Date().toISOString();

  await db.put('collections', collection);
  return collection.words[wordIndex];
}

export async function deleteWord(collectionId: string, wordId: string): Promise<boolean> {
  const db = await getDB();
  const collection = await db.get('collections', collectionId);
  
  if (!collection) return false;

  const wordIndex = collection.words.findIndex((w: Word) => w.id === wordId);
  if (wordIndex === -1) return false;

  collection.words.splice(wordIndex, 1);
  collection.meta.updatedAt = new Date().toISOString();

  await db.put('collections', collection);
  return true;
}

// Import/Export Operations
export async function exportCollection(collectionId: string, format: 'json' | 'csv'): Promise<string> {
  const collection = await getCollection(collectionId);
  if (!collection) throw new Error('Collection not found');

  if (format === 'json') {
    return JSON.stringify(collection, null, 2);
  }

  // CSV export - updated headers for new fields
  const headers = [
    'collectionId', 'collectionName', 'wordId', 'name', 'baseForm', 'baseFormMeaning', 'definition',
    'example1', 'example2', 'example3', 'example4', 'example5',
    'exposures', 'hardCount', 'goodCount', 'easyCount', 'mastered', 'lastSeenAt',
    'stage', 'nextDueAt', 'learnedAtAttempt', 'hasRecording'
  ];

  const rows = collection.words.map(word => [
    collection.meta.collectionId,
    collection.meta.name,
    word.id,
    word.name,
    word.baseForm || '',
    word.baseFormMeaning || '',
    word.definition,
    ...word.examples,
    word.stats.exposures,
    word.stats.hardCount,
    word.stats.goodCount,
    word.stats.easyCount,
    word.stats.mastered,
    word.stats.lastSeenAt || '',
    word.stats.schedule.stage,
    word.stats.schedule.nextDueAt,
    word.stats.learnedAtAttempt || '',
    word.audio?.hasRecording || false
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
  ].join('\n');

  return csvContent;
}

export async function importCollection(data: string, format: 'json' | 'csv'): Promise<Collection> {
  const db = await getDB();
  
  if (format === 'json') {
    const collection: Collection = JSON.parse(data);
    // Generate new ID to avoid conflicts
    collection.meta.collectionId = uuidv4();
    collection.meta.createdAt = new Date().toISOString();
    collection.meta.updatedAt = new Date().toISOString();
    
    // Generate new word IDs and migrate to new format
    collection.words = collection.words.map(word => ({
      ...migrateWord(word),
      id: uuidv4(),
    }));

    await db.put('collections', collection);
    return collection;
  }

  // CSV import - updated for new fields
  const lines = data.split('\n');
  const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());
  
  const words: Word[] = [];
  let collectionName = 'Imported Collection';
  
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    
    const values = lines[i].match(/(".*?"|[^,]+)/g)?.map(v => v.replace(/^"|"$/g, '').replace(/""/g, '"')) || [];
    
    if (i === 1) {
      collectionName = values[headers.indexOf('collectionName')] || collectionName;
    }

    const word: Word = {
      id: uuidv4(),
      name: values[headers.indexOf('name')] || '',
      baseForm: values[headers.indexOf('baseForm')] || values[headers.indexOf('simpleWord')] || '',
      baseFormMeaning: values[headers.indexOf('baseFormMeaning')] || '',
      definition: values[headers.indexOf('definition')] || '',
      examples: [
        values[headers.indexOf('example1')] || '',
        values[headers.indexOf('example2')] || '',
        values[headers.indexOf('example3')] || '',
        values[headers.indexOf('example4')] || '',
        values[headers.indexOf('example5')] || '',
      ],
      audio: createWordAudio(),
      stats: createWordStats(),
    };

    words.push(word);
  }

  const settings = await getSettings();
  const collection: Collection = {
    meta: {
      collectionId: uuidv4(),
      name: collectionName,
      definition: 'Imported collection',
      nativeLanguage: settings?.nativeLanguage || 'tr',
      targetLanguage: settings?.targetLanguage || 'en',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      exportFormat: 'json',
    },
    words,
  };

  await db.put('collections', collection);
  return collection;
}

export async function exportAllCollections(): Promise<string> {
  const collections = await getAllCollections();
  return JSON.stringify(collections, null, 2);
}

export async function importAllCollections(data: string): Promise<number> {
  const db = await getDB();
  const collections: Collection[] = JSON.parse(data);
  
  let count = 0;
  for (const collection of collections) {
    collection.meta.collectionId = uuidv4();
    collection.meta.createdAt = new Date().toISOString();
    collection.meta.updatedAt = new Date().toISOString();
    collection.words = collection.words.map(word => ({
      ...migrateWord(word),
      id: uuidv4(),
    }));
    await db.put('collections', collection);
    count++;
  }
  
  return count;
}

// Reset all progress
export async function resetAllProgress(): Promise<void> {
  const db = await getDB();
  const collections = await getAllCollections();
  
  for (const collection of collections) {
    collection.words = collection.words.map(word => ({
      ...word,
      stats: createWordStats(),
    }));
    collection.meta.updatedAt = new Date().toISOString();
    await db.put('collections', collection);
  }
}

// Audio Recording Operations
export async function saveAudioRecording(wordId: string, blob: Blob): Promise<string> {
  const db = await getDB();
  const recordingId = uuidv4();
  
  await db.put('audioRecordings', {
    id: recordingId,
    wordId,
    blob,
    createdAt: new Date().toISOString(),
  });
  
  return recordingId;
}

export async function getAudioRecording(recordingId: string): Promise<Blob | null> {
  const db = await getDB();
  const recording = await db.get('audioRecordings', recordingId);
  return recording?.blob || null;
}

export async function deleteAudioRecording(recordingId: string): Promise<void> {
  const db = await getDB();
  await db.delete('audioRecordings', recordingId);
}

export async function updateWordAudio(
  collectionId: string,
  wordId: string,
  recordingId: string | null
): Promise<Word | null> {
  const db = await getDB();
  const collection = await db.get('collections', collectionId);
  
  if (!collection) return null;

  const wordIndex = collection.words.findIndex((w: Word) => w.id === wordId);
  if (wordIndex === -1) return null;

  collection.words[wordIndex].audio = {
    hasRecording: recordingId !== null,
    recordingId,
    recordedAt: recordingId ? new Date().toISOString() : null,
  };
  collection.meta.updatedAt = new Date().toISOString();

  await db.put('collections', collection);
  return collection.words[wordIndex];
}

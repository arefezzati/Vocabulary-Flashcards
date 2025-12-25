// Types for the Vocabulary Flashcards Application

// Rating types for 3-level system
export type Rating = 'hard' | 'good' | 'easy';

export interface ReviewHistoryEntry {
  ts: string;
  result: 'correct' | 'wrong'; // Legacy field for backward compatibility
  rating?: Rating; // New 3-level rating (optional for migration)
  sessionId: string;
}

export interface WordSchedule {
  stage: number; // 0-6
  nextDueAt: string;
  lastRating?: Rating | null; // New field
  lastResult?: 'correct' | 'wrong' | null; // Legacy field for backward compatibility
}

// Audio recording metadata
export interface WordAudio {
  hasRecording: boolean;
  recordingId: string | null; // IndexedDB blob key
  recordedAt: string | null;
}

export interface WordStats {
  createdAt: string;
  lastSeenAt: string | null;
  exposures: number;
  // New 3-level rating counts
  hardCount: number;
  goodCount: number;
  easyCount: number;
  // Legacy fields kept for backward compatibility
  correctCount: number;
  wrongCount: number;
  currentStreak: number;
  bestStreak: number;
  firstMasteredAt: string | null;
  mastered: boolean;
  learnedAtAttempt: number | null;
  reviewHistory: ReviewHistoryEntry[];
  schedule: WordSchedule;
}

export interface Word {
  id: string;
  name: string;
  // Renamed from simpleWord for clarity
  baseForm: string;
  baseFormMeaning: string;
  definition: string;
  examples: [string, string, string, string, string];
  audio: WordAudio;
  stats: WordStats;
  // Legacy field kept for backward compatibility
  simpleWord?: string;
}

export interface CollectionMeta {
  collectionId: string;
  name: string;
  definition: string;
  nativeLanguage: string;
  targetLanguage: string;
  createdAt: string;
  updatedAt: string;
  exportFormat: 'json' | 'csv';
}

export interface Collection {
  meta: CollectionMeta;
  words: Word[];
}

// TTS Settings
export interface TTSSettings {
  enabled: boolean;
  voiceURI: string | null;
  voiceName: string | null;
  rate: number; // 0.5 - 2.0
  pitch: number; // 0 - 2
}

export interface UserSettings {
  nativeLanguage: string;
  targetLanguage: string;
  onboardingComplete: boolean;
  exportFormat: 'json' | 'csv';
  theme: 'light' | 'dark';
  ttsSettings: TTSSettings;
}

export interface SessionState {
  sessionId: string;
  collectionId: string;
  currentCardIndex: number;
  deck: SessionCard[];
  completed: boolean;
  startedAt: string;
  endedAt: string | null;
  // Updated for 3-level rating
  hardCount: number;
  goodCount: number;
  easyCount: number;
  // Legacy fields for backward compatibility
  correctCount: number;
  wrongCount: number;
}

export interface SessionCard {
  wordId: string;
  weight: number;
  sessionHard: number;
  sessionGood: number;
  sessionEasy: number;
  // Legacy fields
  sessionCorrect: number;
  sessionWrong: number;
}

// Language options
export interface Language {
  code: string;
  name: string;
  nativeName: string;
}

export const LANGUAGES: Language[] = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский' },
  { code: 'zh', name: 'Chinese', nativeName: '中文' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  { code: 'ko', name: 'Korean', nativeName: '한국어' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski' },
  { code: 'sv', name: 'Swedish', nativeName: 'Svenska' },
  { code: 'da', name: 'Danish', nativeName: 'Dansk' },
  { code: 'no', name: 'Norwegian', nativeName: 'Norsk' },
  { code: 'fi', name: 'Finnish', nativeName: 'Suomi' },
  { code: 'el', name: 'Greek', nativeName: 'Ελληνικά' },
  { code: 'cs', name: 'Czech', nativeName: 'Čeština' },
  { code: 'hu', name: 'Hungarian', nativeName: 'Magyar' },
  { code: 'ro', name: 'Romanian', nativeName: 'Română' },
  { code: 'uk', name: 'Ukrainian', nativeName: 'Українська' },
  { code: 'he', name: 'Hebrew', nativeName: 'עברית' },
  { code: 'th', name: 'Thai', nativeName: 'ไทย' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia' },
];

// Collection metrics for Results page
export interface CollectionMetrics {
  totalWords: number;
  masteredWords: number;
  learningWords: number;
  strugglingWords: number;
  totalReviews: number;
  accuracy: number;
  // New 3-level metrics
  hardRate: number;
  goodRate: number;
  easyRate: number;
  totalHard: number;
  totalGood: number;
  totalEasy: number;
}

export interface WordMetrics extends Word {
  accuracy: number;
  daysUntilDue: number;
  masteryScore: number; // Calculated from ratings
}

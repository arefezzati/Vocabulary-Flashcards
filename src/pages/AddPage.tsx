import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { MainLayout } from '../components/MainLayout';
import { createCollection, addWord, saveAudioRecording, updateWordAudio } from '../services/database';
import { ChevronDown, Save, FolderPlus, X, Check, Mic, Square, Play, Trash2 } from 'lucide-react';
import { audioService, isRecordingSupported } from '../services/audioService';

export function AddPage() {
  const { collections, refreshCollections, selectedCollectionId, setSelectedCollectionId } = useApp();
  const [showNewCollection, setShowNewCollection] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [newCollectionDefinition, setNewCollectionDefinition] = useState('');
  const [isCreatingCollection, setIsCreatingCollection] = useState(false);

  // Word form state
  const [wordName, setWordName] = useState('');
  const [baseForm, setBaseForm] = useState('');
  const [baseFormMeaning, setBaseFormMeaning] = useState('');
  const [definition, setDefinition] = useState('');
  const [examples, setExamples] = useState<[string, string, string, string, string]>(['', '', '', '', '']);
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // Audio recording state
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const selectedCollection = collections.find(c => c.meta.collectionId === selectedCollectionId);
  const isWordFormDisabled = !selectedCollectionId;

  // Audio recording handlers
  const handleStartRecording = async () => {
    try {
      await audioService.startRecording();
      setIsRecording(true);
    } catch (error) {
      console.error('Failed to start recording:', error);
      alert('Mikrofon erişimi reddedildi veya desteklenmiyor.');
    }
  };

  const handleStopRecording = async () => {
    try {
      const blob = await audioService.stopRecording();
      setAudioBlob(blob);
      setIsRecording(false);
    } catch (error) {
      console.error('Failed to stop recording:', error);
      setIsRecording(false);
    }
  };

  const handlePlayRecording = async () => {
    if (!audioBlob) return;
    setIsPlaying(true);
    try {
      await audioService.playAudioBlob(audioBlob);
    } catch (error) {
      console.error('Failed to play recording:', error);
    }
    setIsPlaying(false);
  };

  const handleDeleteRecording = () => {
    setAudioBlob(null);
  };

  const handleCreateCollection = async () => {
    if (!newCollectionName.trim()) return;

    setIsCreatingCollection(true);
    try {
      const collection = await createCollection(newCollectionName.trim(), newCollectionDefinition.trim());
      await refreshCollections();
      setSelectedCollectionId(collection.meta.collectionId);
      setShowNewCollection(false);
      setNewCollectionName('');
      setNewCollectionDefinition('');
    } catch (error) {
      console.error('Failed to create collection:', error);
    } finally {
      setIsCreatingCollection(false);
    }
  };

  const handleExampleChange = (index: number, value: string) => {
    const newExamples = [...examples] as [string, string, string, string, string];
    newExamples[index] = value;
    setExamples(newExamples);
  };

  const handleSaveWord = async () => {
    if (!selectedCollectionId || !wordName.trim() || !definition.trim()) return;

    setIsSaving(true);
    try {
      const newWord = await addWord(selectedCollectionId, {
        name: wordName.trim(),
        baseForm: baseForm.trim(),
        baseFormMeaning: baseFormMeaning.trim(),
        definition: definition.trim(),
        examples,
      });

      if (audioBlob && newWord) {
        const recordingId = await saveAudioRecording(newWord.id, audioBlob);
        await updateWordAudio(selectedCollectionId, newWord.id, recordingId);
      }

      await refreshCollections();

      setWordName('');
      setBaseForm('');
      setBaseFormMeaning('');
      setDefinition('');
      setExamples(['', '', '', '', '']);
      setAudioBlob(null);

      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 2000);
    } catch (error) {
      console.error('Failed to save word:', error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <MainLayout title="Kelime Ekle">
      <div className="p-4 space-y-6">
        {/* Collection Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-gray-500 dark:text-dark-400 uppercase tracking-wide">
              Koleksiyon
            </h2>
            <button
              onClick={() => setShowNewCollection(true)}
              className="flex items-center gap-1.5 text-primary-500 dark:text-primary-400 text-sm font-medium hover:text-primary-600 dark:hover:text-primary-300 transition-colors"
            >
              <FolderPlus className="w-4 h-4" />
              Yeni
            </button>
          </div>

          {/* Collection Dropdown */}
          <div className="relative">
            <select
              value={selectedCollectionId || ''}
              onChange={(e) => setSelectedCollectionId(e.target.value || null)}
              className="w-full appearance-none bg-white dark:bg-dark-800/50 border border-gray-200 dark:border-dark-700 rounded-xl px-4 py-3.5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
            >
              <option value="">Koleksiyon seçin...</option>
              {collections.map((col) => (
                <option key={col.meta.collectionId} value={col.meta.collectionId}>
                  {col.meta.name} ({col.words.length} kelime)
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-dark-400 pointer-events-none" />
          </div>

          {selectedCollection && (
            <div className="bg-gray-100 dark:bg-dark-800/30 rounded-xl p-3 border border-gray-200 dark:border-dark-700/50">
              <p className="text-gray-600 dark:text-dark-400 text-sm">
                {selectedCollection.meta.definition || 'Açıklama yok'}
              </p>
              <p className="text-gray-500 dark:text-dark-500 text-xs mt-1">
                {selectedCollection.words.length} kelime
              </p>
            </div>
          )}
        </div>

        {/* New Collection Modal */}
        {showNewCollection && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4">
            <div className="bg-white dark:bg-dark-900 rounded-2xl w-full max-w-md border border-gray-200 dark:border-dark-700 animate-slide-up">
              <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-800">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Yeni Koleksiyon</h3>
                <button onClick={() => setShowNewCollection(false)} className="p-2 text-gray-400 dark:text-dark-400 hover:text-gray-900 dark:hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-4 space-y-4">
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-dark-300">Koleksiyon Adı *</label>
                  <input
                    type="text"
                    value={newCollectionName}
                    onChange={(e) => setNewCollectionName(e.target.value)}
                    placeholder="örn: İş İngilizcesi"
                    className="w-full bg-gray-50 dark:bg-dark-800/50 border border-gray-200 dark:border-dark-700 rounded-xl px-4 py-3 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-dark-300">Açıklama</label>
                  <textarea
                    value={newCollectionDefinition}
                    onChange={(e) => setNewCollectionDefinition(e.target.value)}
                    placeholder="Koleksiyon hakkında kısa bir açıklama..."
                    rows={3}
                    className="w-full bg-gray-50 dark:bg-dark-800/50 border border-gray-200 dark:border-dark-700 rounded-xl px-4 py-3 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
                  />
                </div>
              </div>
              <div className="flex gap-3 p-4 border-t border-gray-200 dark:border-dark-800">
                <button onClick={() => setShowNewCollection(false)} className="flex-1 py-3 rounded-xl border border-gray-300 dark:border-dark-700 text-gray-600 dark:text-dark-300 font-medium hover:bg-gray-50 dark:hover:bg-dark-800 transition-colors">
                  İptal
                </button>
                <button
                  onClick={handleCreateCollection}
                  disabled={!newCollectionName.trim() || isCreatingCollection}
                  className="flex-1 py-3 rounded-xl bg-primary-500 text-white font-medium hover:bg-primary-600 transition-colors disabled:opacity-50"
                >
                  {isCreatingCollection ? 'Oluşturuluyor...' : 'Oluştur'}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="border-t border-gray-200 dark:border-dark-800" />

        {/* Word Form */}
        <div className={`space-y-4 transition-opacity ${isWordFormDisabled ? 'opacity-50 pointer-events-none' : ''}`}>
          <h2 className="text-sm font-medium text-gray-500 dark:text-dark-400 uppercase tracking-wide">Yeni Kelime</h2>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-dark-300">Kelime *</label>
            <input
              type="text"
              value={wordName}
              onChange={(e) => setWordName(e.target.value)}
              placeholder="örn: inventory"
              disabled={isWordFormDisabled}
              className="w-full bg-white dark:bg-dark-800/50 border border-gray-200 dark:border-dark-700 rounded-xl px-4 py-3 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-50"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-dark-300">Kök Form / Base Form</label>
            <input
              type="text"
              value={baseForm}
              onChange={(e) => setBaseForm(e.target.value)}
              placeholder="örn: stock"
              disabled={isWordFormDisabled}
              className="w-full bg-white dark:bg-dark-800/50 border border-gray-200 dark:border-dark-700 rounded-xl px-4 py-3 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-50"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-dark-300">Kök Form Anlamı</label>
            <input
              type="text"
              value={baseFormMeaning}
              onChange={(e) => setBaseFormMeaning(e.target.value)}
              placeholder="örn: stok, depo"
              disabled={isWordFormDisabled}
              className="w-full bg-white dark:bg-dark-800/50 border border-gray-200 dark:border-dark-700 rounded-xl px-4 py-3 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-50"
            />
          </div>

          {isRecordingSupported() && (
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-dark-300">Ses Kaydı</label>
              <div className="flex items-center gap-3">
                {!audioBlob ? (
                  <button
                    onClick={isRecording ? handleStopRecording : handleStartRecording}
                    disabled={isWordFormDisabled}
                    className={`flex items-center gap-2 px-4 py-3 rounded-xl font-medium transition-all disabled:opacity-50 ${
                      isRecording ? 'bg-red-500 text-white animate-pulse' : 'bg-primary-500/10 text-primary-500 dark:text-primary-400 hover:bg-primary-500/20'
                    }`}
                  >
                    {isRecording ? (<><Square className="w-5 h-5" />Kaydı Durdur</>) : (<><Mic className="w-5 h-5" />Kaydet</>)}
                  </button>
                ) : (
                  <>
                    <button
                      onClick={handlePlayRecording}
                      disabled={isPlaying}
                      className="flex items-center gap-2 px-4 py-3 rounded-xl bg-green-500/10 text-green-600 dark:text-green-400 font-medium hover:bg-green-500/20 disabled:opacity-50"
                    >
                      <Play className="w-5 h-5" />{isPlaying ? 'Oynatılıyor...' : 'Oynat'}
                    </button>
                    <button onClick={handleDeleteRecording} className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 font-medium hover:bg-red-500/20">
                      <Trash2 className="w-5 h-5" />Sil
                    </button>
                  </>
                )}
              </div>
              {isRecording && <p className="text-sm text-red-500 dark:text-red-400 animate-pulse">🔴 Kayıt yapılıyor...</p>}
              {audioBlob && !isRecording && <p className="text-sm text-green-600 dark:text-green-400">✓ Ses kaydı hazır</p>}
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-dark-300">Anlam *</label>
            <textarea
              value={definition}
              onChange={(e) => setDefinition(e.target.value)}
              placeholder="Kelimenin anlamını yazın..."
              rows={2}
              disabled={isWordFormDisabled}
              className="w-full bg-white dark:bg-dark-800/50 border border-gray-200 dark:border-dark-700 rounded-xl px-4 py-3 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none disabled:opacity-50"
            />
          </div>

          <div className="space-y-3">
            <label className="block text-sm font-medium text-gray-700 dark:text-dark-300">Örnek Cümleler</label>
            {examples.map((example, index) => (
              <textarea
                key={index}
                value={example}
                onChange={(e) => handleExampleChange(index, e.target.value)}
                placeholder={`Örnek ${index + 1}`}
                rows={2}
                disabled={isWordFormDisabled}
                className="w-full bg-white dark:bg-dark-800/50 border border-gray-200 dark:border-dark-700 rounded-xl px-4 py-3 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none disabled:opacity-50 text-sm"
              />
            ))}
          </div>

          <button
            onClick={handleSaveWord}
            disabled={isWordFormDisabled || !wordName.trim() || !definition.trim() || isSaving}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-xl bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold shadow-lg shadow-primary-500/30 hover:shadow-primary-500/50 transition-all disabled:opacity-50 disabled:shadow-none active:scale-[0.98]"
          >
            {isSaving ? 'Kaydediliyor...' : showSuccess ? (<><Check className="w-5 h-5" />Kaydedildi!</>) : (<><Save className="w-5 h-5" />Kelimeyi Kaydet</>)}
          </button>
        </div>

        {isWordFormDisabled && (
          <p className="text-center text-gray-500 dark:text-dark-500 text-sm">Kelime eklemek için önce bir koleksiyon seçin veya oluşturun</p>
        )}
      </div>
    </MainLayout>
  );
}

import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { MainLayout } from '../components/MainLayout';
import { LANGUAGES } from '../types';
import { 
  exportCollection, 
  exportAllCollections, 
  importCollection, 
  importAllCollections,
  resetAllProgress,
  deleteCollection
} from '../services/database';
import { ttsService, isTTSSupported, getAvailableVoices } from '../services/ttsService';
import { 
  ChevronDown, 
  Download, 
  Upload, 
  Languages, 
  FileJson, 
  FileSpreadsheet,
  Trash2,
  AlertTriangle,
  Check,
  X,
  RefreshCw,
  Info,
  Moon,
  Sun,
  Volume2,
  Play
} from 'lucide-react';

export function SettingsPage() {
  const { settings, updateUserSettings, collections, refreshCollections } = useApp();
  const { toggleTheme, isDark } = useTheme();
  const [exportFormat, setExportFormat] = useState<'json' | 'csv'>(settings?.exportFormat || 'json');
  const [selectedExportCollection, setSelectedExportCollection] = useState<string>('all');
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [message, setMessage] = useState<{type: 'success' | 'error', text: string} | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // TTS settings
  const [ttsEnabled, setTtsEnabled] = useState(settings?.ttsSettings?.enabled ?? true);
  const [ttsVoice, setTtsVoice] = useState(settings?.ttsSettings?.voiceName || '');
  const [ttsRate, setTtsRate] = useState(settings?.ttsSettings?.rate ?? 1.0);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [isTestingVoice, setIsTestingVoice] = useState(false);

  // Load available voices
  useEffect(() => {
    const loadVoices = async () => {
      if (isTTSSupported()) {
        const voices = await getAvailableVoices();
        setAvailableVoices(voices as SpeechSynthesisVoice[]);
        // Set default voice if not set
        if (!ttsVoice && voices.length > 0) {
          const englishVoice = voices.find(v => v.lang.startsWith('en'));
          if (englishVoice) {
            setTtsVoice(englishVoice.name);
          }
        }
      }
    };
    loadVoices();
  }, []);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      let data: string;
      let filename: string;

      if (selectedExportCollection === 'all') {
        data = await exportAllCollections();
        filename = `all-collections-${new Date().toISOString().split('T')[0]}.json`;
      } else {
        data = await exportCollection(selectedExportCollection, exportFormat);
        const collection = collections.find(c => c.meta.collectionId === selectedExportCollection);
        const ext = exportFormat === 'json' ? 'json' : 'csv';
        filename = `${collection?.meta.name || 'collection'}-${new Date().toISOString().split('T')[0]}.${ext}`;
      }

      // Download file
      const blob = new Blob([data], { type: exportFormat === 'json' ? 'application/json' : 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      showMessage('success', 'Dışa aktarma başarılı!');
    } catch (error) {
      console.error('Export failed:', error);
      showMessage('error', 'Dışa aktarma başarısız');
    } finally {
      setIsExporting(false);
    }
  };

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const text = await file.text();
      const isJson = file.name.endsWith('.json');
      
      // Check if it's an array (multiple collections) or single collection
      if (isJson) {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          const count = await importAllCollections(text);
          showMessage('success', `${count} koleksiyon içe aktarıldı!`);
        } else {
          await importCollection(text, 'json');
          showMessage('success', 'Koleksiyon içe aktarıldı!');
        }
      } else {
        await importCollection(text, 'csv');
        showMessage('success', 'Koleksiyon içe aktarıldı!');
      }

      await refreshCollections();
    } catch (error) {
      console.error('Import failed:', error);
      showMessage('error', 'İçe aktarma başarısız. Dosya formatını kontrol edin.');
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleResetProgress = async () => {
    try {
      await resetAllProgress();
      await refreshCollections();
      setShowResetConfirm(false);
      showMessage('success', 'Tüm ilerleme sıfırlandı!');
    } catch (error) {
      console.error('Reset failed:', error);
      showMessage('error', 'Sıfırlama başarısız');
    }
  };

  const handleDeleteCollection = async (collectionId: string) => {
    try {
      await deleteCollection(collectionId);
      await refreshCollections();
      setShowDeleteConfirm(null);
      showMessage('success', 'Koleksiyon silindi!');
    } catch (error) {
      console.error('Delete failed:', error);
      showMessage('error', 'Silme başarısız');
    }
  };

  const handleLanguageChange = async (type: 'native' | 'target', code: string) => {
    if (type === 'native') {
      await updateUserSettings({ nativeLanguage: code });
    } else {
      await updateUserSettings({ targetLanguage: code });
    }
    showMessage('success', 'Dil tercihi güncellendi!');
  };

  const handleFormatChange = async (format: 'json' | 'csv') => {
    setExportFormat(format);
    await updateUserSettings({ exportFormat: format });
  };

  // TTS Handlers
  const handleTtsToggle = async () => {
    const newValue = !ttsEnabled;
    setTtsEnabled(newValue);
    await updateUserSettings({
      ttsSettings: {
        enabled: newValue,
        voiceURI: null,
        voiceName: ttsVoice,
        rate: ttsRate,
        pitch: 1.0,
      }
    });
    showMessage('success', newValue ? 'TTS etkinleştirildi' : 'TTS devre dışı');
  };

  const handleTtsVoiceChange = async (voiceName: string) => {
    setTtsVoice(voiceName);
    await updateUserSettings({
      ttsSettings: {
        enabled: ttsEnabled,
        voiceURI: null,
        voiceName: voiceName,
        rate: ttsRate,
        pitch: 1.0,
      }
    });
  };

  const handleTtsRateChange = async (rate: number) => {
    setTtsRate(rate);
    await updateUserSettings({
      ttsSettings: {
        enabled: ttsEnabled,
        voiceURI: null,
        voiceName: ttsVoice,
        rate: rate,
        pitch: 1.0,
      }
    });
  };

  const testVoice = async () => {
    if (!isTTSSupported()) return;
    setIsTestingVoice(true);
    try {
      ttsService.speak('Hello, this is a test of the text to speech system.', 'en', {
        enabled: true,
        voiceURI: null,
        voiceName: ttsVoice,
        rate: ttsRate,
        pitch: 1.0,
      });
    } catch (error) {
      console.error('TTS test failed:', error);
    }
    setIsTestingVoice(false);
  };

  return (
    <MainLayout title="Ayarlar">
      <div className="p-4 space-y-6">
        {/* Message Toast */}
        {message && (
          <div className={`fixed top-4 left-4 right-4 z-50 p-4 rounded-xl flex items-center gap-3 animate-slide-up ${
            message.type === 'success' 
              ? 'bg-green-500/20 border border-green-500/30' 
              : 'bg-red-500/20 border border-red-500/30'
          }`}>
            {message.type === 'success' ? (
              <Check className="w-5 h-5 text-green-400" />
            ) : (
              <X className="w-5 h-5 text-red-400" />
            )}
            <span className={message.type === 'success' ? 'text-green-400' : 'text-red-400'}>
              {message.text}
            </span>
          </div>
        )}

        {/* Theme Settings */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              isDark ? 'bg-primary-500/20' : 'bg-amber-500/20'
            }`}>
              {isDark ? (
                <Moon className="w-5 h-5 text-primary-400" />
              ) : (
                <Sun className="w-5 h-5 text-amber-400" />
              )}
            </div>
            <h2 className="text-gray-900 dark:text-white font-semibold">Tema</h2>
          </div>

          <div className="flex items-center justify-between bg-gray-100 dark:bg-dark-800/50 rounded-xl p-4 border border-gray-200 dark:border-dark-700">
            <div>
              <p className="text-gray-900 dark:text-white font-medium">
                {isDark ? 'Karanlık Mod' : 'Aydınlık Mod'}
              </p>
              <p className="text-gray-500 dark:text-dark-400 text-sm">
                {isDark ? 'Gözlerinizi koruyun' : 'Klasik görünüm'}
              </p>
            </div>
            <button
              onClick={toggleTheme}
              className={`w-14 h-8 rounded-full p-1 transition-colors ${
                isDark ? 'bg-primary-500' : 'bg-gray-300'
              }`}
            >
              <div className={`w-6 h-6 rounded-full bg-white shadow-md transform transition-transform ${
                isDark ? 'translate-x-6' : 'translate-x-0'
              }`} />
            </button>
          </div>
        </div>

        <div className="border-t border-gray-200 dark:border-dark-800" />

        {/* TTS Settings */}
        {isTTSSupported() && (
          <>
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-purple-500/20 rounded-xl flex items-center justify-center">
                  <Volume2 className="w-5 h-5 text-purple-400" />
                </div>
                <h2 className="text-gray-900 dark:text-white font-semibold">Sesli Okuma (TTS)</h2>
              </div>

              {/* TTS Toggle */}
              <div className="flex items-center justify-between bg-gray-100 dark:bg-dark-800/50 rounded-xl p-4 border border-gray-200 dark:border-dark-700">
                <div>
                  <p className="text-gray-900 dark:text-white font-medium">TTS Etkin</p>
                  <p className="text-gray-500 dark:text-dark-400 text-sm">Kelimeleri sesli dinle</p>
                </div>
                <button
                  onClick={handleTtsToggle}
                  className={`w-14 h-8 rounded-full p-1 transition-colors ${
                    ttsEnabled ? 'bg-purple-500' : 'bg-gray-300 dark:bg-dark-700'
                  }`}
                >
                  <div className={`w-6 h-6 rounded-full bg-white shadow-md transform transition-transform ${
                    ttsEnabled ? 'translate-x-6' : 'translate-x-0'
                  }`} />
                </button>
              </div>

              {ttsEnabled && (
                <div className="space-y-3">
                  {/* Voice Selection */}
                  <div className="space-y-2">
                    <label className="block text-sm text-gray-500 dark:text-dark-400">Ses</label>
                    <div className="relative">
                      <select
                        value={ttsVoice}
                        onChange={(e) => handleTtsVoiceChange(e.target.value)}
                        className="w-full appearance-none bg-white dark:bg-dark-800/50 border border-gray-200 dark:border-dark-700 rounded-xl px-4 py-3 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                      >
                        {availableVoices.map((voice) => (
                          <option key={voice.name} value={voice.name}>
                            {voice.name} ({voice.lang})
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-dark-400 pointer-events-none" />
                    </div>
                  </div>

                  {/* Speed */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm text-gray-500 dark:text-dark-400">Hız</label>
                      <span className="text-sm text-gray-900 dark:text-white">{ttsRate.toFixed(1)}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.5"
                      max="2"
                      step="0.1"
                      value={ttsRate}
                      onChange={(e) => handleTtsRateChange(parseFloat(e.target.value))}
                      className="w-full h-2 bg-gray-200 dark:bg-dark-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                    />
                  </div>

                  {/* Test Button */}
                  <button
                    onClick={testVoice}
                    disabled={isTestingVoice}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-500/20 text-purple-400 font-medium hover:bg-purple-500/30 transition-all disabled:opacity-50"
                  >
                    <Play className="w-4 h-4" />
                    {isTestingVoice ? 'Çalıyor...' : 'Test Et'}
                  </button>
                </div>
              )}
            </div>

            <div className="border-t border-gray-200 dark:border-dark-800" />
          </>
        )}

        {/* Language Settings */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-500/20 rounded-xl flex items-center justify-center">
              <Languages className="w-5 h-5 text-primary-400" />
            </div>
            <h2 className="text-white font-semibold">Dil Tercihleri</h2>
          </div>

          <div className="space-y-3">
            <div className="space-y-2">
              <label className="block text-sm text-dark-400">Ana Dil</label>
              <div className="relative">
                <select
                  value={settings?.nativeLanguage || 'tr'}
                  onChange={(e) => handleLanguageChange('native', e.target.value)}
                  className="w-full appearance-none bg-dark-800/50 border border-dark-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.nativeName} ({lang.name})
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-400 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm text-dark-400">Öğrenilen Dil</label>
              <div className="relative">
                <select
                  value={settings?.targetLanguage || 'en'}
                  onChange={(e) => handleLanguageChange('target', e.target.value)}
                  className="w-full appearance-none bg-dark-800/50 border border-dark-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.nativeName} ({lang.name})
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-400 pointer-events-none" />
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-dark-800" />

        {/* Export Settings */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-500/20 rounded-xl flex items-center justify-center">
              <Download className="w-5 h-5 text-green-400" />
            </div>
            <h2 className="text-white font-semibold">Dışa Aktar</h2>
          </div>

          <div className="space-y-3">
            <div className="space-y-2">
              <label className="block text-sm text-dark-400">Koleksiyon</label>
              <div className="relative">
                <select
                  value={selectedExportCollection}
                  onChange={(e) => setSelectedExportCollection(e.target.value)}
                  className="w-full appearance-none bg-dark-800/50 border border-dark-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
                >
                  <option value="all">Tüm Koleksiyonlar</option>
                  {collections.map((col) => (
                    <option key={col.meta.collectionId} value={col.meta.collectionId}>
                      {col.meta.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-400 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm text-dark-400">Format</label>
              <div className="flex gap-3">
                <button
                  onClick={() => handleFormatChange('json')}
                  disabled={selectedExportCollection === 'all'}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border transition-all ${
                    exportFormat === 'json' || selectedExportCollection === 'all'
                      ? 'bg-primary-500/20 border-primary-500/50 text-primary-400'
                      : 'border-dark-700 text-dark-400 hover:border-dark-600'
                  } ${selectedExportCollection === 'all' ? 'opacity-70' : ''}`}
                >
                  <FileJson className="w-4 h-4" />
                  JSON
                </button>
                <button
                  onClick={() => handleFormatChange('csv')}
                  disabled={selectedExportCollection === 'all'}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border transition-all ${
                    exportFormat === 'csv' && selectedExportCollection !== 'all'
                      ? 'bg-primary-500/20 border-primary-500/50 text-primary-400'
                      : 'border-dark-700 text-dark-400 hover:border-dark-600'
                  } ${selectedExportCollection === 'all' ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  CSV
                </button>
              </div>
              {selectedExportCollection === 'all' && (
                <p className="text-dark-500 text-xs flex items-center gap-1">
                  <Info className="w-3 h-3" />
                  Tüm koleksiyonlar sadece JSON olarak aktarılır
                </p>
              )}
            </div>

            <button
              onClick={handleExport}
              disabled={isExporting || collections.length === 0}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-green-500/20 border border-green-500/30 text-green-400 font-medium hover:bg-green-500/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4" />
              {isExporting ? 'Aktarılıyor...' : 'Dışa Aktar'}
            </button>
          </div>
        </div>

        <div className="border-t border-dark-800" />

        {/* Import Settings */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500/20 rounded-xl flex items-center justify-center">
              <Upload className="w-5 h-5 text-blue-400" />
            </div>
            <h2 className="text-white font-semibold">İçe Aktar</h2>
          </div>

          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.csv"
              onChange={handleImport}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-blue-500/20 border border-blue-500/30 text-blue-400 font-medium hover:bg-blue-500/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Upload className="w-4 h-4" />
              {isImporting ? 'Aktarılıyor...' : 'Dosya Seç (JSON/CSV)'}
            </button>
            <p className="text-dark-500 text-xs">
              JSON veya CSV formatında dosya yükleyebilirsiniz. Yeni koleksiyon olarak eklenir.
            </p>
          </div>
        </div>

        <div className="border-t border-dark-800" />

        {/* Collection Management */}
        {collections.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-white font-semibold">Koleksiyonlar</h2>
            <div className="space-y-2">
              {collections.map(col => (
                <div 
                  key={col.meta.collectionId}
                  className="flex items-center justify-between bg-dark-800/30 rounded-xl p-3 border border-dark-700/50"
                >
                  <div>
                    <p className="text-white font-medium">{col.meta.name}</p>
                    <p className="text-dark-500 text-sm">{col.words.length} kelime</p>
                  </div>
                  <button
                    onClick={() => setShowDeleteConfirm(col.meta.collectionId)}
                    className="p-2 text-dark-400 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="border-t border-dark-800" />

        {/* Danger Zone */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-red-500/20 rounded-xl flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-red-400" />
            </div>
            <h2 className="text-white font-semibold">Tehlikeli İşlemler</h2>
          </div>

          <button
            onClick={() => setShowResetConfirm(true)}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-red-500/30 text-red-400 font-medium hover:bg-red-500/10 transition-all"
          >
            <RefreshCw className="w-4 h-4" />
            Tüm İlerlemeyi Sıfırla
          </button>
          <p className="text-dark-500 text-xs">
            Bu işlem tüm kelimelerin öğrenme durumunu sıfırlar. Kelimeler silinmez.
          </p>
        </div>

        {/* Reset Confirmation Modal */}
        {showResetConfirm && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-dark-900 rounded-2xl w-full max-w-sm border border-dark-700 animate-slide-up">
              <div className="p-6 text-center">
                <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <AlertTriangle className="w-8 h-8 text-red-400" />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">
                  İlerlemeyi Sıfırla
                </h3>
                <p className="text-dark-400 text-sm">
                  Tüm kelimelerin öğrenme istatistikleri sıfırlanacak. Bu işlem geri alınamaz.
                </p>
              </div>
              <div className="flex gap-3 p-4 border-t border-dark-800">
                <button
                  onClick={() => setShowResetConfirm(false)}
                  className="flex-1 py-3 rounded-xl border border-dark-700 text-dark-300 font-medium hover:bg-dark-800 transition-colors"
                >
                  İptal
                </button>
                <button
                  onClick={handleResetProgress}
                  className="flex-1 py-3 rounded-xl bg-red-500 text-white font-medium hover:bg-red-600 transition-colors"
                >
                  Sıfırla
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Collection Confirmation Modal */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-dark-900 rounded-2xl w-full max-w-sm border border-dark-700 animate-slide-up">
              <div className="p-6 text-center">
                <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Trash2 className="w-8 h-8 text-red-400" />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">
                  Koleksiyonu Sil
                </h3>
                <p className="text-dark-400 text-sm">
                  Bu koleksiyon ve içindeki tüm kelimeler kalıcı olarak silinecek.
                </p>
              </div>
              <div className="flex gap-3 p-4 border-t border-dark-800">
                <button
                  onClick={() => setShowDeleteConfirm(null)}
                  className="flex-1 py-3 rounded-xl border border-dark-700 text-dark-300 font-medium hover:bg-dark-800 transition-colors"
                >
                  İptal
                </button>
                <button
                  onClick={() => handleDeleteCollection(showDeleteConfirm)}
                  className="flex-1 py-3 rounded-xl bg-red-500 text-white font-medium hover:bg-red-600 transition-colors"
                >
                  Sil
                </button>
              </div>
            </div>
          </div>
        )}

        {/* App Info */}
        <div className="text-center py-4">
          <p className="text-dark-600 text-sm">Vocabulary Flashcards v1.0.0</p>
          <p className="text-dark-700 text-xs mt-1">7 günlük spaced repetition sistemi ile kelime öğrenin</p>
        </div>
      </div>
    </MainLayout>
  );
}

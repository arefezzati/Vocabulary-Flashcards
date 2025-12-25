import { useState } from 'react';
import { LANGUAGES } from '../types';
import { useApp } from '../context/AppContext';
import { Languages, ChevronDown, Sparkles, BookOpen, Brain } from 'lucide-react';

export function Onboarding() {
  const { updateUserSettings } = useApp();
  const [nativeLanguage, setNativeLanguage] = useState('tr');
  const [targetLanguage, setTargetLanguage] = useState('en');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleContinue = async () => {
    if (nativeLanguage === targetLanguage) {
      alert('Ana dil ve öğrenilecek dil farklı olmalıdır.');
      return;
    }

    setIsSubmitting(true);
    try {
      await updateUserSettings({
        nativeLanguage,
        targetLanguage,
        onboardingComplete: true,
      });
    } catch (error) {
      console.error('Failed to save settings:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-dark-950 via-dark-900 to-primary-950 flex flex-col">
      {/* Header */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        {/* Logo & Title */}
        <div className="text-center mb-12 animate-fade-in">
          <div className="w-20 h-20 bg-gradient-to-br from-primary-500 to-primary-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-primary-500/30">
            <BookOpen className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">
            Vocabulary Flashcards
          </h1>
          <p className="text-dark-400 text-lg">
            7 günde kelime öğrenmenin en etkili yolu
          </p>
        </div>

        {/* Features */}
        <div className="flex gap-6 mb-12 animate-slide-up">
          <div className="flex flex-col items-center gap-2">
            <div className="w-12 h-12 bg-dark-800/50 rounded-xl flex items-center justify-center">
              <Brain className="w-6 h-6 text-primary-400" />
            </div>
            <span className="text-xs text-dark-400">Spaced Repetition</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="w-12 h-12 bg-dark-800/50 rounded-xl flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-primary-400" />
            </div>
            <span className="text-xs text-dark-400">Akıllı Algoritma</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="w-12 h-12 bg-dark-800/50 rounded-xl flex items-center justify-center">
              <Languages className="w-6 h-6 text-primary-400" />
            </div>
            <span className="text-xs text-dark-400">Çoklu Dil</span>
          </div>
        </div>

        {/* Language Selection */}
        <div className="w-full max-w-sm space-y-6 animate-slide-up" style={{ animationDelay: '0.1s' }}>
          {/* Native Language */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-dark-300">
              Ana Diliniz
            </label>
            <div className="relative">
              <select
                value={nativeLanguage}
                onChange={(e) => setNativeLanguage(e.target.value)}
                className="w-full appearance-none bg-dark-800/50 border border-dark-700 rounded-xl px-4 py-3.5 text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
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

          {/* Target Language */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-dark-300">
              Öğrenmek İstediğiniz Dil
            </label>
            <div className="relative">
              <select
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value)}
                className="w-full appearance-none bg-dark-800/50 border border-dark-700 rounded-xl px-4 py-3.5 text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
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

          {/* Warning if same language */}
          {nativeLanguage === targetLanguage && (
            <p className="text-amber-400 text-sm text-center">
              Ana dil ve öğrenilecek dil farklı olmalıdır
            </p>
          )}
        </div>
      </div>

      {/* Continue Button */}
      <div className="px-6 pb-8 animate-slide-up" style={{ animationDelay: '0.2s' }}>
        <button
          onClick={handleContinue}
          disabled={isSubmitting || nativeLanguage === targetLanguage}
          className="w-full bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold py-4 rounded-xl shadow-lg shadow-primary-500/30 hover:shadow-primary-500/50 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]"
        >
          {isSubmitting ? 'Kaydediliyor...' : 'Başla'}
        </button>
        <p className="text-center text-dark-500 text-sm mt-4">
          Dil tercihlerinizi daha sonra ayarlardan değiştirebilirsiniz
        </p>
      </div>
    </div>
  );
}

import { useState, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { MainLayout } from '../components/MainLayout';
import { Word, SessionCard, Rating } from '../types';
import { 
  createSessionState, 
  selectNextCard, 
  processAnswer, 
  shouldEndSession,
  getSessionProgress,
  getDueWords,
  getStrugglingWords
} from '../services/spacedRepetition';
import { getAudioRecording } from '../services/database';
import { ttsService, isTTSSupported } from '../services/ttsService';
import { audioService } from '../services/audioService';
import { 
  Play, 
  RotateCcw, 
  Check, 
  X, 
  Target,
  Flame,
  Clock,
  Brain,
  Zap,
  Volume2,
  Mic
} from 'lucide-react';

export function LearnPage() {
  const { collections, refreshCollections } = useApp();
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [session, setSession] = useState<ReturnType<typeof createSessionState> | null>(null);
  const [currentWord, setCurrentWord] = useState<Word | null>(null);
  const [currentCard, setCurrentCard] = useState<SessionCard | null>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [sessionWords, setSessionWords] = useState<{word: Word; collectionId: string}[]>([]);
  const [sessionComplete, setSessionComplete] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [dailyStats, setDailyStats] = useState({
    dueCount: 0,
    strugglingCount: 0,
    totalWords: 0,
  });

  // Play word audio (TTS or recorded)
  const playWordAudio = useCallback(async (word: Word) => {
    if (isPlayingAudio) return;
    
    setIsPlayingAudio(true);
    try {
      // Check if word has a recording
      if (word.audio?.hasRecording && word.audio.recordingId) {
        const audioBlob = await getAudioRecording(word.audio.recordingId);
        if (audioBlob) {
          await audioService.playAudioBlob(audioBlob);
          setIsPlayingAudio(false);
          return;
        }
      }
      
      // Fallback to TTS
      if (isTTSSupported()) {
        ttsService.speak(word.name, 'en');
      }
    } catch (error) {
      console.error('Failed to play audio:', error);
    } finally {
      setIsPlayingAudio(false);
    }
  }, [isPlayingAudio]);

  // Calculate daily stats
  useEffect(() => {
    let dueCount = 0;
    let strugglingCount = 0;
    let totalWords = 0;

    collections.forEach(col => {
      totalWords += col.words.length;
      dueCount += getDueWords(col.words).length;
      strugglingCount += getStrugglingWords(col.words).length;
    });

    setDailyStats({ dueCount, strugglingCount, totalWords });
  }, [collections]);

  const handleStartDailySession = async () => {
    // Gather due and struggling words from all collections
    const wordsToStudy: {word: Word; collectionId: string}[] = [];
    
    for (const col of collections) {
      const dueWords = getDueWords(col.words);
      const strugglingWords = getStrugglingWords(col.words);
      
      // Combine and deduplicate
      const allWords = [...dueWords];
      strugglingWords.forEach(sw => {
        if (!allWords.find(w => w.id === sw.id)) {
          allWords.push(sw);
        }
      });

      allWords.forEach(word => {
        wordsToStudy.push({ word, collectionId: col.meta.collectionId });
      });
    }

    if (wordsToStudy.length === 0) return;

    // Limit to 20 words per session
    const limitedWords = wordsToStudy.slice(0, 20);
    setSessionWords(limitedWords);

    // Create session with first collection's ID (will be updated per word)
    const words = limitedWords.map(w => w.word);
    const newSession = createSessionState('daily-session', words);
    setSession(newSession);
    setIsSessionActive(true);
    setSessionComplete(false);

    // Select first card
    const nextCard = selectNextCard(newSession);
    if (nextCard) {
      setCurrentCard(nextCard);
      const wordData = limitedWords.find(w => w.word.id === nextCard.wordId);
      setCurrentWord(wordData?.word || null);
    }
  };

  const handleFlip = () => {
    setIsFlipped(!isFlipped);
  };

  // Handle answer with 3-level rating system
  const handleRatedAnswer = async (rating: Rating) => {
    if (!session || !currentWord || !currentCard || isProcessing) return;

    setIsProcessing(true);

    try {
      // Find the collection for this word
      const wordData = sessionWords.find(w => w.word.id === currentWord.id);
      if (!wordData) return;

      // Process the answer with rating
      const updatedWord = await processAnswer(
        wordData.collectionId,
        currentWord,
        currentCard,
        session.sessionId,
        rating !== 'hard', // isCorrect for backward compatibility
        rating
      );

      // Update session words
      const updatedSessionWords = sessionWords.map(sw => 
        sw.word.id === updatedWord.id ? { ...sw, word: updatedWord } : sw
      );
      setSessionWords(updatedSessionWords);

      // Update session
      const isCorrect = rating !== 'hard';
      const updatedSession = {
        ...session,
        correctCount: isCorrect ? session.correctCount + 1 : session.correctCount,
        wrongCount: !isCorrect ? session.wrongCount + 1 : session.wrongCount,
        deck: session.deck.map(card => 
          card.wordId === currentCard.wordId ? currentCard : card
        ),
      };
      setSession(updatedSession);

      // Check if session should end
      if (shouldEndSession(updatedSession)) {
        setSessionComplete(true);
        await refreshCollections();
        return;
      }

      // Select next card
      const nextCard = selectNextCard(updatedSession);
      if (nextCard) {
        setCurrentCard(nextCard);
        const nextWordData = updatedSessionWords.find(w => w.word.id === nextCard.wordId);
        setCurrentWord(nextWordData?.word || null);
        setIsFlipped(false);
      } else {
        setSessionComplete(true);
        await refreshCollections();
      }
    } catch (error) {
      console.error('Failed to process answer:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEndSession = () => {
    setIsSessionActive(false);
    setSession(null);
    setCurrentWord(null);
    setCurrentCard(null);
    setIsFlipped(false);
    setSessionComplete(false);
    setSessionWords([]);
    refreshCollections();
  };

  const progress = session ? getSessionProgress(session) : null;

  // Session Complete Screen
  if (sessionComplete && progress) {
    return (
      <MainLayout title="Günlük Çalışma Tamamlandı">
        <div className="p-4 flex flex-col items-center justify-center min-h-[70vh]">
          <div className="text-center space-y-6 animate-fade-in">
            <div className="w-24 h-24 bg-gradient-to-br from-amber-500 to-orange-600 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-amber-500/30">
              <Flame className="w-12 h-12 text-white" />
            </div>
            
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Harika!</h2>
              <p className="text-gray-500 dark:text-dark-400">Günlük çalışmanızı tamamladınız</p>
            </div>

            <div className="grid grid-cols-2 gap-4 w-full max-w-xs">
              <div className="bg-gray-100 dark:bg-dark-800/50 rounded-xl p-4 text-center">
                <p className="text-3xl font-bold text-green-500 dark:text-green-400">{progress.correctCount}</p>
                <p className="text-gray-500 dark:text-dark-400 text-sm">Doğru</p>
              </div>
              <div className="bg-gray-100 dark:bg-dark-800/50 rounded-xl p-4 text-center">
                <p className="text-3xl font-bold text-red-500 dark:text-red-400">{progress.wrongCount}</p>
                <p className="text-gray-500 dark:text-dark-400 text-sm">Yanlış</p>
              </div>
            </div>

            <div className="bg-gray-100 dark:bg-dark-800/50 rounded-xl p-4 w-full max-w-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-gray-500 dark:text-dark-400">Doğruluk</span>
                <span className="text-gray-900 dark:text-white font-semibold">{progress.accuracy}%</span>
              </div>
              <div className="h-2 bg-gray-200 dark:bg-dark-700 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-amber-500 to-orange-400 rounded-full transition-all duration-500"
                  style={{ width: `${progress.accuracy}%` }}
                />
              </div>
            </div>

            <button
              onClick={handleEndSession}
              className="w-full max-w-xs py-4 rounded-xl bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold shadow-lg shadow-primary-500/30 hover:shadow-primary-500/50 transition-all active:scale-[0.98]"
            >
              Kapat
            </button>
          </div>
        </div>
      </MainLayout>
    );
  }

  // Active Session Screen
  if (isSessionActive && session && currentWord) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-dark-950 flex flex-col transition-colors">
        {/* Header */}
        <header className="sticky top-0 z-40 bg-white/95 dark:bg-dark-950/95 backdrop-blur-lg border-b border-gray-200 dark:border-dark-800 transition-colors">
          <div className="flex items-center justify-between h-14 px-4 max-w-lg mx-auto">
            <button
              onClick={handleEndSession}
              className="text-gray-400 dark:text-dark-400 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-primary-500 dark:text-primary-400" />
              <span className="text-gray-900 dark:text-white font-medium">
                {progress?.current || 0} / {progress?.total || 0}
              </span>
            </div>
            <div className="text-sm">
              <span className="text-green-500 dark:text-green-400">{progress?.correctCount || 0}</span>
              <span className="text-gray-400 dark:text-dark-600 mx-1">/</span>
              <span className="text-red-500 dark:text-red-400">{progress?.wrongCount || 0}</span>
            </div>
          </div>
          {/* Progress bar */}
          <div className="h-1 bg-gray-200 dark:bg-dark-800">
            <div 
              className="h-full bg-gradient-to-r from-primary-500 to-primary-400 transition-all duration-300"
              style={{ width: `${((progress?.current || 0) / (progress?.total || 1)) * 100}%` }}
            />
          </div>
        </header>

        {/* Card */}
        <div className="flex-1 flex items-center justify-center p-6">
          <div
            onClick={handleFlip}
            className="relative w-full max-w-sm aspect-[3/4] cursor-pointer perspective-1000"
          >
            <div
              className={`absolute inset-0 transition-transform duration-500 transform-style-3d ${
                isFlipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front */}
              <div className="absolute inset-0 backface-hidden">
                <div className="w-full h-full bg-white dark:bg-gradient-to-br dark:from-dark-800 dark:to-dark-900 rounded-3xl border border-gray-200 dark:border-dark-700 shadow-2xl flex flex-col items-center justify-center p-8">
                  <p className="text-gray-400 dark:text-dark-500 text-sm mb-4 uppercase tracking-wide">Kelime</p>
                  <h2 className="text-3xl font-bold text-gray-900 dark:text-white text-center mb-2">
                    {currentWord.name}
                  </h2>
                  
                  {/* Base Form (if exists) */}
                  {(currentWord.baseForm || currentWord.simpleWord) && (
                    <p className="text-primary-500 dark:text-primary-400 text-lg mb-2">
                      ({currentWord.baseForm || currentWord.simpleWord})
                    </p>
                  )}
                  
                  {/* Base Form Meaning (if exists) */}
                  {currentWord.baseFormMeaning && (
                    <p className="text-gray-500 dark:text-dark-400 text-sm">
                      {currentWord.baseFormMeaning}
                    </p>
                  )}
                  
                  {/* Audio Play Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      playWordAudio(currentWord);
                    }}
                    disabled={isPlayingAudio}
                    className="mt-4 flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-500/20 text-primary-500 dark:text-primary-400 hover:bg-primary-500/30 transition-all disabled:opacity-50"
                  >
                    {currentWord.audio?.hasRecording ? (
                      <Mic className="w-5 h-5" />
                    ) : (
                      <Volume2 className="w-5 h-5" />
                    )}
                    {isPlayingAudio ? 'Oynatılıyor...' : 'Dinle'}
                  </button>
                  
                  <div className="absolute bottom-8 flex items-center gap-2 text-gray-400 dark:text-dark-500">
                    <RotateCcw className="w-4 h-4" />
                    <span className="text-sm">Çevirmek için dokun</span>
                  </div>
                </div>
              </div>

              {/* Back */}
              <div className="absolute inset-0 backface-hidden rotate-y-180">
                <div className="w-full h-full bg-gradient-to-br from-primary-50 dark:from-primary-900/50 to-white dark:to-dark-900 rounded-3xl border border-primary-200 dark:border-primary-700/50 shadow-2xl flex flex-col p-8 overflow-y-auto">
                  <p className="text-primary-500 dark:text-primary-400 text-sm mb-2 uppercase tracking-wide">Anlam</p>
                  <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-6">
                    {currentWord.definition}
                  </h3>
                  
                  {currentWord.examples.some(e => e.trim()) && (
                    <div>
                      <p className="text-primary-500 dark:text-primary-400 text-sm mb-3 uppercase tracking-wide">Örnekler</p>
                      <div className="space-y-3">
                        {currentWord.examples.filter(e => e.trim()).map((example, idx) => (
                          <p key={idx} className="text-gray-600 dark:text-dark-300 text-sm italic border-l-2 border-primary-300 dark:border-primary-500/30 pl-3">
                            "{example}"
                          </p>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-6 pb-8 flex gap-4 max-w-lg mx-auto w-full">
          <button onClick={() => handleRatedAnswer('hard')} disabled={isProcessing || !isFlipped} className="flex-1 flex items-center justify-center gap-2 py-4 rounded-xl bg-red-500/20 border border-red-500/30 text-red-500 dark:text-red-400 font-semibold hover:bg-red-500/30 transition-all disabled:opacity-30 active:scale-[0.98]">
            <X className="w-5 h-5" />Bilmiyorum
          </button>
          <button onClick={() => handleRatedAnswer('easy')} disabled={isProcessing || !isFlipped} className="flex-1 flex items-center justify-center gap-2 py-4 rounded-xl bg-green-500/20 border border-green-500/30 text-green-500 dark:text-green-400 font-semibold hover:bg-green-500/30 transition-all disabled:opacity-30 active:scale-[0.98]">
            <Check className="w-5 h-5" />Biliyorum
          </button>
        </div>
      </div>
    );
  }

  // Main Learn Screen
  return (
    <MainLayout title="Öğren">
      <div className="p-4 space-y-6">
        {/* Daily Summary */}
        <div className="bg-gradient-to-br from-amber-500/20 to-orange-500/10 rounded-2xl p-6 border border-amber-500/20">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-amber-500/20 rounded-xl flex items-center justify-center">
              <Flame className="w-6 h-6 text-amber-500 dark:text-amber-400" />
            </div>
            <div>
              <h2 className="text-gray-900 dark:text-white font-semibold text-lg">Günlük Çalışma</h2>
              <p className="text-gray-500 dark:text-dark-400 text-sm">Bugün tekrar etmen gereken kelimeler</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="bg-white dark:bg-dark-800/50 rounded-xl p-3 text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Clock className="w-4 h-4 text-primary-500 dark:text-primary-400" />
              </div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{dailyStats.dueCount}</p>
              <p className="text-gray-500 dark:text-dark-500 text-xs">Bekleyen</p>
            </div>
            <div className="bg-white dark:bg-dark-800/50 rounded-xl p-3 text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Zap className="w-4 h-4 text-red-500 dark:text-red-400" />
              </div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{dailyStats.strugglingCount}</p>
              <p className="text-gray-500 dark:text-dark-500 text-xs">Zor Kelimeler</p>
            </div>
            <div className="bg-white dark:bg-dark-800/50 rounded-xl p-3 text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Brain className="w-4 h-4 text-green-500 dark:text-green-400" />
              </div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{dailyStats.totalWords}</p>
              <p className="text-gray-500 dark:text-dark-500 text-xs">Toplam</p>
            </div>
          </div>

          <button
            onClick={handleStartDailySession}
            disabled={dailyStats.dueCount === 0 && dailyStats.strugglingCount === 0}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-semibold shadow-lg shadow-amber-500/30 hover:shadow-amber-500/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]"
          >
            <Play className="w-5 h-5" />
            Günlük Çalışmaya Başla
          </button>

          {dailyStats.dueCount === 0 && dailyStats.strugglingCount === 0 && dailyStats.totalWords > 0 && (
            <p className="text-center text-amber-500 dark:text-amber-400/80 text-sm mt-3">
              🎉 Tüm kelimeler tekrar edildi! Yarın tekrar gel.
            </p>
          )}
        </div>

        {/* Tips */}
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-gray-500 dark:text-dark-400 uppercase tracking-wide">
            İpuçları
          </h3>
          <div className="space-y-2">
            <div className="bg-gray-100 dark:bg-dark-800/30 rounded-xl p-4 border border-gray-200 dark:border-dark-700/50">
              <p className="text-gray-600 dark:text-dark-300 text-sm">
                💡 <span className="text-gray-900 dark:text-white">Spaced Repetition:</span> Kelimeler öğrenme durumuna göre farklı aralıklarla tekrar edilir.
              </p>
            </div>
            <div className="bg-gray-100 dark:bg-dark-800/30 rounded-xl p-4 border border-gray-200 dark:border-dark-700/50">
              <p className="text-gray-600 dark:text-dark-300 text-sm">
                🎯 <span className="text-gray-900 dark:text-white">7 Gün Hedef:</span> Bir kelimeyi 7 gün boyunca doğru bilirsen "öğrenildi" sayılır.
              </p>
            </div>
            <div className="bg-gray-100 dark:bg-dark-800/30 rounded-xl p-4 border border-gray-200 dark:border-dark-700/50">
              <p className="text-gray-600 dark:text-dark-300 text-sm">
                🔴 <span className="text-gray-900 dark:text-white">Zor Kelimeler:</span> Yanlış cevapladığın kelimeler daha sık karşına çıkar.
              </p>
            </div>
          </div>
        </div>

        {/* Empty State */}
        {collections.length === 0 && (
          <div className="text-center py-8">
            <div className="w-16 h-16 bg-gray-100 dark:bg-dark-800/50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Brain className="w-8 h-8 text-gray-400 dark:text-dark-500" />
            </div>
            <p className="text-gray-600 dark:text-dark-400 mb-2">Henüz kelime yok</p>
            <p className="text-gray-500 dark:text-dark-500 text-sm">
              "Ekle" sayfasından kelime ekleyin
            </p>
          </div>
        )}
      </div>
    </MainLayout>
  );
}

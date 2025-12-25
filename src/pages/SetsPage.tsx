import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { MainLayout } from '../components/MainLayout';
import { Word, SessionCard } from '../types';
import { 
  createSessionState, 
  selectNextCard, 
  processAnswer, 
  shouldEndSession,
  getSessionProgress 
} from '../services/spacedRepetition';
import { getCollection } from '../services/database';
import { 
  ChevronDown, 
  Play, 
  RotateCcw, 
  Check, 
  X, 
  Trophy, 
  Target,
  Layers
} from 'lucide-react';

export function SetsPage() {
  const { collections, refreshCollections } = useApp();
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [session, setSession] = useState<ReturnType<typeof createSessionState> | null>(null);
  const [currentWord, setCurrentWord] = useState<Word | null>(null);
  const [currentCard, setCurrentCard] = useState<SessionCard | null>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [collectionWords, setCollectionWords] = useState<Word[]>([]);
  const [sessionComplete, setSessionComplete] = useState(false);

  const selectedCollection = collections.find(c => c.meta.collectionId === selectedCollectionId);

  const handleStartSession = async () => {
    if (!selectedCollectionId) return;
    const collection = await getCollection(selectedCollectionId);
    if (!collection || collection.words.length === 0) return;
    setCollectionWords(collection.words);
    const newSession = createSessionState(selectedCollectionId, collection.words);
    setSession(newSession);
    setIsSessionActive(true);
    setSessionComplete(false);
    const nextCard = selectNextCard(newSession);
    if (nextCard) {
      setCurrentCard(nextCard);
      const word = collection.words.find(w => w.id === nextCard.wordId);
      setCurrentWord(word || null);
    }
  };

  const handleFlip = () => setIsFlipped(!isFlipped);

  const handleAnswer = async (isCorrect: boolean) => {
    if (!session || !currentWord || !currentCard || !selectedCollectionId || isProcessing) return;
    setIsProcessing(true);
    try {
      const updatedWord = await processAnswer(selectedCollectionId, currentWord, currentCard, session.sessionId, isCorrect);
      const updatedWords = collectionWords.map(w => w.id === updatedWord.id ? updatedWord : w);
      setCollectionWords(updatedWords);
      const updatedSession = {
        ...session,
        correctCount: isCorrect ? session.correctCount + 1 : session.correctCount,
        wrongCount: !isCorrect ? session.wrongCount + 1 : session.wrongCount,
        deck: session.deck.map(card => card.wordId === currentCard.wordId ? currentCard : card),
      };
      setSession(updatedSession);
      if (shouldEndSession(updatedSession)) {
        setSessionComplete(true);
        await refreshCollections();
        return;
      }
      const nextCard = selectNextCard(updatedSession);
      if (nextCard) {
        setCurrentCard(nextCard);
        const word = updatedWords.find(w => w.id === nextCard.wordId);
        setCurrentWord(word || null);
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
    refreshCollections();
  };

  const progress = session ? getSessionProgress(session) : null;

  if (sessionComplete && progress) {
    return (
      <MainLayout title="Oturum Tamamlandı">
        <div className="p-4 flex flex-col items-center justify-center min-h-[70vh]">
          <div className="text-center space-y-6 animate-fade-in">
            <div className="w-24 h-24 bg-gradient-to-br from-green-500 to-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-green-500/30">
              <Trophy className="w-12 h-12 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Tebrikler!</h2>
              <p className="text-gray-500 dark:text-dark-400">Oturumu başarıyla tamamladınız</p>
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
                <div className="h-full bg-gradient-to-r from-primary-500 to-primary-400 rounded-full transition-all duration-500" style={{ width: `${progress.accuracy}%` }} />
              </div>
            </div>
            <button onClick={handleEndSession} className="w-full max-w-xs py-4 rounded-xl bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold shadow-lg shadow-primary-500/30 hover:shadow-primary-500/50 transition-all active:scale-[0.98]">
              Kapat
            </button>
          </div>
        </div>
      </MainLayout>
    );
  }

  if (isSessionActive && session && currentWord) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-dark-950 flex flex-col transition-colors">
        <header className="sticky top-0 z-40 bg-white/95 dark:bg-dark-950/95 backdrop-blur-lg border-b border-gray-200 dark:border-dark-800 transition-colors">
          <div className="flex items-center justify-between h-14 px-4 max-w-lg mx-auto">
            <button onClick={handleEndSession} className="text-gray-400 dark:text-dark-400 hover:text-gray-900 dark:hover:text-white transition-colors">
              <X className="w-6 h-6" />
            </button>
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-primary-500 dark:text-primary-400" />
              <span className="text-gray-900 dark:text-white font-medium">{progress?.current || 0} / {progress?.total || 0}</span>
            </div>
            <div className="text-sm">
              <span className="text-green-500 dark:text-green-400">{progress?.correctCount || 0}</span>
              <span className="text-gray-400 dark:text-dark-600 mx-1">/</span>
              <span className="text-red-500 dark:text-red-400">{progress?.wrongCount || 0}</span>
            </div>
          </div>
          <div className="h-1 bg-gray-200 dark:bg-dark-800">
            <div className="h-full bg-gradient-to-r from-primary-500 to-primary-400 transition-all duration-300" style={{ width: `${((progress?.current || 0) / (progress?.total || 1)) * 100}%` }} />
          </div>
        </header>
        <div className="flex-1 flex items-center justify-center p-6">
          <div onClick={handleFlip} className="relative w-full max-w-sm aspect-[3/4] cursor-pointer perspective-1000">
            <div className={`absolute inset-0 transition-transform duration-500 transform-style-3d ${isFlipped ? 'rotate-y-180' : ''}`}>
              <div className="absolute inset-0 backface-hidden">
                <div className="w-full h-full bg-white dark:bg-gradient-to-br dark:from-dark-800 dark:to-dark-900 rounded-3xl border border-gray-200 dark:border-dark-700 shadow-2xl flex flex-col items-center justify-center p-8">
                  <p className="text-gray-400 dark:text-dark-500 text-sm mb-4 uppercase tracking-wide">Kelime</p>
                  <h2 className="text-3xl font-bold text-gray-900 dark:text-white text-center mb-2">{currentWord.name}</h2>
                  {currentWord.baseForm && <p className="text-primary-500 dark:text-primary-400 text-lg">({currentWord.baseForm})</p>}
                  <div className="absolute bottom-8 flex items-center gap-2 text-gray-400 dark:text-dark-500">
                    <RotateCcw className="w-4 h-4" />
                    <span className="text-sm">Çevirmek için dokun</span>
                  </div>
                </div>
              </div>
              <div className="absolute inset-0 backface-hidden rotate-y-180">
                <div className="w-full h-full bg-gradient-to-br from-primary-50 dark:from-primary-900/50 to-white dark:to-dark-900 rounded-3xl border border-primary-200 dark:border-primary-700/50 shadow-2xl flex flex-col p-8 overflow-y-auto">
                  <p className="text-primary-500 dark:text-primary-400 text-sm mb-2 uppercase tracking-wide">Anlam</p>
                  <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-6">{currentWord.definition}</h3>
                  {currentWord.examples.some(e => e.trim()) && (
                    <div>
                      <p className="text-primary-500 dark:text-primary-400 text-sm mb-3 uppercase tracking-wide">Örnekler</p>
                      <div className="space-y-3">
                        {currentWord.examples.filter(e => e.trim()).map((example, idx) => (
                          <p key={idx} className="text-gray-600 dark:text-dark-300 text-sm italic border-l-2 border-primary-300 dark:border-primary-500/30 pl-3">"{example}"</p>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="p-6 pb-8 flex gap-4 max-w-lg mx-auto w-full">
          <button onClick={() => handleAnswer(false)} disabled={isProcessing || !isFlipped} className="flex-1 flex items-center justify-center gap-2 py-4 rounded-xl bg-red-500/20 border border-red-500/30 text-red-500 dark:text-red-400 font-semibold hover:bg-red-500/30 transition-all disabled:opacity-30 active:scale-[0.98]">
            <X className="w-5 h-5" />Bilmiyorum
          </button>
          <button onClick={() => handleAnswer(true)} disabled={isProcessing || !isFlipped} className="flex-1 flex items-center justify-center gap-2 py-4 rounded-xl bg-green-500/20 border border-green-500/30 text-green-500 dark:text-green-400 font-semibold hover:bg-green-500/30 transition-all disabled:opacity-30 active:scale-[0.98]">
            <Check className="w-5 h-5" />Biliyorum
          </button>
        </div>
      </div>
    );
  }

  return (
    <MainLayout title="Setler">
      <div className="p-4 space-y-6">
        <div className="space-y-3">
          <h2 className="text-sm font-medium text-gray-500 dark:text-dark-400 uppercase tracking-wide">Koleksiyon Seçin</h2>
          <div className="relative">
            <select value={selectedCollectionId || ''} onChange={(e) => setSelectedCollectionId(e.target.value || null)} className="w-full appearance-none bg-white dark:bg-dark-800/50 border border-gray-200 dark:border-dark-700 rounded-xl px-4 py-3.5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all">
              <option value="">Koleksiyon seçin...</option>
              {collections.map((col) => (<option key={col.meta.collectionId} value={col.meta.collectionId}>{col.meta.name} ({col.words.length} kelime)</option>))}
            </select>
            <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-dark-400 pointer-events-none" />
          </div>
        </div>
        {selectedCollection && (
          <div className="bg-gray-100 dark:bg-dark-800/30 rounded-2xl p-5 border border-gray-200 dark:border-dark-700/50 space-y-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-primary-500/20 rounded-xl flex items-center justify-center flex-shrink-0">
                <Layers className="w-6 h-6 text-primary-500 dark:text-primary-400" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-gray-900 dark:text-white font-semibold text-lg truncate">{selectedCollection.meta.name}</h3>
                <p className="text-gray-500 dark:text-dark-400 text-sm mt-1">{selectedCollection.meta.definition || 'Açıklama yok'}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white dark:bg-dark-800/50 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{selectedCollection.words.length}</p>
                <p className="text-gray-500 dark:text-dark-500 text-xs">Toplam</p>
              </div>
              <div className="bg-white dark:bg-dark-800/50 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-green-500 dark:text-green-400">{selectedCollection.words.filter(w => w.stats.mastered).length}</p>
                <p className="text-gray-500 dark:text-dark-500 text-xs">Öğrenildi</p>
              </div>
              <div className="bg-white dark:bg-dark-800/50 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-amber-500 dark:text-amber-400">{selectedCollection.words.filter(w => !w.stats.mastered).length}</p>
                <p className="text-gray-500 dark:text-dark-500 text-xs">Kalan</p>
              </div>
            </div>
            <button onClick={handleStartSession} disabled={selectedCollection.words.length === 0} className="w-full flex items-center justify-center gap-2 py-4 rounded-xl bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold shadow-lg shadow-primary-500/30 hover:shadow-primary-500/50 transition-all disabled:opacity-50 active:scale-[0.98]">
              <Play className="w-5 h-5" />Çalışmaya Başla
            </button>
            {selectedCollection.words.length === 0 && <p className="text-center text-gray-500 dark:text-dark-500 text-sm">Bu koleksiyonda henüz kelime yok</p>}
          </div>
        )}
        {collections.length === 0 && (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-gray-100 dark:bg-dark-800/50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Layers className="w-8 h-8 text-gray-400 dark:text-dark-500" />
            </div>
            <p className="text-gray-600 dark:text-dark-400 mb-2">Henüz koleksiyon yok</p>
            <p className="text-gray-500 dark:text-dark-500 text-sm">"Ekle" sayfasından yeni koleksiyon oluşturun</p>
          </div>
        )}
      </div>
    </MainLayout>
  );
}

import { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { MainLayout } from '../components/MainLayout';
import { Word } from '../types';
import { calculateCollectionMetrics } from '../services/spacedRepetition';
import { 
  ChevronDown, 
  ChevronUp,
  Trophy, 
  Target, 
  TrendingUp,
  AlertCircle,
  BookOpen,
  BarChart3,
  Flame
} from 'lucide-react';

export function ResultsPage() {
  const { collections } = useApp();
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [expandedWordId, setExpandedWordId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'name' | 'exposures' | 'accuracy' | 'stage'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const selectedCollection = collections.find(c => c.meta.collectionId === selectedCollectionId);

  const metrics = useMemo(() => {
    if (!selectedCollection) return null;
    return calculateCollectionMetrics(selectedCollection.words);
  }, [selectedCollection]);

  const sortedWords = useMemo(() => {
    if (!selectedCollection) return [];

    const words = [...selectedCollection.words];

    words.sort((a, b) => {
      let comparison = 0;

      switch (sortBy) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'exposures':
          comparison = a.stats.exposures - b.stats.exposures;
          break;
        case 'accuracy':
          const accA = a.stats.correctCount + a.stats.wrongCount > 0
            ? a.stats.correctCount / (a.stats.correctCount + a.stats.wrongCount)
            : 0;
          const accB = b.stats.correctCount + b.stats.wrongCount > 0
            ? b.stats.correctCount / (b.stats.correctCount + b.stats.wrongCount)
            : 0;
          comparison = accA - accB;
          break;
        case 'stage':
          comparison = a.stats.schedule.stage - b.stats.schedule.stage;
          break;
      }

      return sortOrder === 'asc' ? comparison : -comparison;
    });

    return words;
  }, [selectedCollection, sortBy, sortOrder]);

  const getWordAccuracy = (word: Word) => {
    const total = word.stats.correctCount + word.stats.wrongCount;
    if (total === 0) return 0;
    return Math.round((word.stats.correctCount / total) * 100);
  };

  const getStageLabel = (stage: number) => {
    const labels = ['Yeni', 'Başlangıç', 'Gelişen', 'Orta', 'İyi', 'Çok İyi', 'Öğrenildi'];
    return labels[stage] || 'Bilinmiyor';
  };

  const getStageColor = (stage: number) => {
    const colors = [
      'text-red-400 bg-red-500/20',
      'text-orange-400 bg-orange-500/20',
      'text-amber-400 bg-amber-500/20',
      'text-yellow-400 bg-yellow-500/20',
      'text-lime-400 bg-lime-500/20',
      'text-green-400 bg-green-500/20',
      'text-emerald-400 bg-emerald-500/20',
    ];
    return colors[stage] || 'text-dark-400 bg-dark-500/20';
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
  };

  const getDaysUntilDue = (nextDueAt: string) => {
    const now = new Date();
    const due = new Date(nextDueAt);
    const diff = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diff;
  };

  const handleSort = (field: typeof sortBy) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  // Global stats
  const globalStats = useMemo(() => {
    let totalWords = 0;
    let masteredWords = 0;
    let totalReviews = 0;
    let totalCorrect = 0;
    let totalWrong = 0;
    let totalHard = 0;
    let totalGood = 0;
    let totalEasy = 0;

    collections.forEach(col => {
      totalWords += col.words.length;
      masteredWords += col.words.filter(w => w.stats.mastered).length;
      col.words.forEach(w => {
        totalReviews += w.stats.exposures;
        totalCorrect += w.stats.correctCount;
        totalWrong += w.stats.wrongCount;
        totalHard += w.stats.hardCount || 0;
        totalGood += w.stats.goodCount || 0;
        totalEasy += w.stats.easyCount || 0;
      });
    });

    const accuracy = totalCorrect + totalWrong > 0
      ? Math.round((totalCorrect / (totalCorrect + totalWrong)) * 100)
      : 0;

    const totalRated = totalHard + totalGood + totalEasy;

    return { 
      totalWords, 
      masteredWords, 
      totalReviews, 
      accuracy,
      hardCount: totalHard,
      goodCount: totalGood,
      easyCount: totalEasy,
      hardRate: totalRated > 0 ? Math.round((totalHard / totalRated) * 100) : 0,
      goodRate: totalRated > 0 ? Math.round((totalGood / totalRated) * 100) : 0,
      easyRate: totalRated > 0 ? Math.round((totalEasy / totalRated) * 100) : 0,
    };
  }, [collections]);

  return (
    <MainLayout title="Sonuçlar">
      <div className="p-4 space-y-6">
        {/* Global Overview */}
        <div className="bg-gradient-to-br from-primary-500/20 to-primary-600/10 rounded-2xl p-5 border border-primary-500/20">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-primary-500/20 rounded-xl flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-primary-400" />
            </div>
            <h2 className="text-white font-semibold">Genel Bakış</h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-dark-800/50 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-white">{globalStats.totalWords}</p>
              <p className="text-dark-500 text-xs">Toplam Kelime</p>
            </div>
            <div className="bg-dark-800/50 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-green-400">{globalStats.masteredWords}</p>
              <p className="text-dark-500 text-xs">Öğrenilen</p>
            </div>
            <div className="bg-dark-800/50 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-primary-400">{globalStats.totalReviews}</p>
              <p className="text-dark-500 text-xs">Toplam Tekrar</p>
            </div>
            <div className="bg-dark-800/50 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-amber-400">{globalStats.accuracy}%</p>
              <p className="text-dark-500 text-xs">Doğruluk</p>
            </div>
          </div>

          {/* Rating Distribution */}
          {globalStats.totalReviews > 0 && (globalStats.hardCount > 0 || globalStats.goodCount > 0 || globalStats.easyCount > 0) && (
            <div className="mt-4 pt-4 border-t border-primary-500/20">
              <p className="text-dark-400 text-sm mb-3">Zorluk Dağılımı</p>
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-red-500/10 rounded-lg p-2 text-center">
                  <p className="text-lg font-bold text-red-400">{globalStats.hardRate}%</p>
                  <p className="text-dark-500 text-xs">Zor</p>
                </div>
                <div className="bg-amber-500/10 rounded-lg p-2 text-center">
                  <p className="text-lg font-bold text-amber-400">{globalStats.goodRate}%</p>
                  <p className="text-dark-500 text-xs">İyi</p>
                </div>
                <div className="bg-green-500/10 rounded-lg p-2 text-center">
                  <p className="text-lg font-bold text-green-400">{globalStats.easyRate}%</p>
                  <p className="text-dark-500 text-xs">Kolay</p>
                </div>
              </div>
              <div className="h-2 bg-dark-700 rounded-full overflow-hidden flex mt-3">
                <div 
                  className="h-full bg-red-500"
                  style={{ width: `${globalStats.hardRate}%` }}
                />
                <div 
                  className="h-full bg-amber-500"
                  style={{ width: `${globalStats.goodRate}%` }}
                />
                <div 
                  className="h-full bg-green-500"
                  style={{ width: `${globalStats.easyRate}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Collection Selector */}
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-dark-400 uppercase tracking-wide">
            Koleksiyon Detayları
          </h3>
          <div className="relative">
            <select
              value={selectedCollectionId || ''}
              onChange={(e) => setSelectedCollectionId(e.target.value || null)}
              className="w-full appearance-none bg-dark-800/50 border border-dark-700 rounded-xl px-4 py-3.5 text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
            >
              <option value="">Koleksiyon seçin...</option>
              {collections.map((col) => (
                <option key={col.meta.collectionId} value={col.meta.collectionId}>
                  {col.meta.name} ({col.words.length} kelime)
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-dark-400 pointer-events-none" />
          </div>
        </div>

        {/* Collection Metrics */}
        {selectedCollection && metrics && (
          <div className="space-y-4 animate-fade-in">
            {/* Metrics Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-dark-800/30 rounded-xl p-4 border border-dark-700/50">
                <div className="flex items-center gap-2 mb-2">
                  <BookOpen className="w-4 h-4 text-primary-400" />
                  <span className="text-dark-400 text-sm">Toplam</span>
                </div>
                <p className="text-2xl font-bold text-white">{metrics.totalWords}</p>
              </div>
              <div className="bg-dark-800/30 rounded-xl p-4 border border-dark-700/50">
                <div className="flex items-center gap-2 mb-2">
                  <Trophy className="w-4 h-4 text-green-400" />
                  <span className="text-dark-400 text-sm">Öğrenilen</span>
                </div>
                <p className="text-2xl font-bold text-green-400">{metrics.masteredWords}</p>
              </div>
              <div className="bg-dark-800/30 rounded-xl p-4 border border-dark-700/50">
                <div className="flex items-center gap-2 mb-2">
                  <TrendingUp className="w-4 h-4 text-amber-400" />
                  <span className="text-dark-400 text-sm">Öğreniliyor</span>
                </div>
                <p className="text-2xl font-bold text-amber-400">{metrics.learningWords}</p>
              </div>
              <div className="bg-dark-800/30 rounded-xl p-4 border border-dark-700/50">
                <div className="flex items-center gap-2 mb-2">
                  <AlertCircle className="w-4 h-4 text-red-400" />
                  <span className="text-dark-400 text-sm">Zor Kelimeler</span>
                </div>
                <p className="text-2xl font-bold text-red-400">{metrics.strugglingWords}</p>
              </div>
            </div>

            {/* Accuracy Bar */}
            <div className="bg-dark-800/30 rounded-xl p-4 border border-dark-700/50">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-primary-400" />
                  <span className="text-dark-400 text-sm">Genel Doğruluk</span>
                </div>
                <span className="text-white font-semibold">{metrics.accuracy}%</span>
              </div>
              <div className="h-3 bg-dark-700 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-primary-500 to-primary-400 rounded-full transition-all duration-500"
                  style={{ width: `${metrics.accuracy}%` }}
                />
              </div>
              <p className="text-dark-500 text-xs mt-2">
                {metrics.totalReviews} tekrar yapıldı
              </p>
            </div>

            {/* Progress Distribution */}
            <div className="bg-dark-800/30 rounded-xl p-4 border border-dark-700/50">
              <h4 className="text-dark-400 text-sm mb-3">İlerleme Dağılımı</h4>
              <div className="h-4 bg-dark-700 rounded-full overflow-hidden flex">
                {metrics.masteredWords > 0 && (
                  <div 
                    className="h-full bg-green-500"
                    style={{ width: `${(metrics.masteredWords / metrics.totalWords) * 100}%` }}
                    title={`Öğrenildi: ${metrics.masteredWords}`}
                  />
                )}
                {metrics.learningWords > 0 && (
                  <div 
                    className="h-full bg-amber-500"
                    style={{ width: `${(metrics.learningWords / metrics.totalWords) * 100}%` }}
                    title={`Öğreniliyor: ${metrics.learningWords}`}
                  />
                )}
                {metrics.strugglingWords > 0 && (
                  <div 
                    className="h-full bg-red-500"
                    style={{ width: `${(metrics.strugglingWords / metrics.totalWords) * 100}%` }}
                    title={`Zor: ${metrics.strugglingWords}`}
                  />
                )}
              </div>
              <div className="flex justify-between mt-2 text-xs">
                <span className="text-green-400">Öğrenildi</span>
                <span className="text-amber-400">Öğreniliyor</span>
                <span className="text-red-400">Zor</span>
              </div>
            </div>

            {/* Word List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium text-dark-400 uppercase tracking-wide">
                  Kelime Listesi
                </h4>
                <div className="flex gap-2">
                  {(['name', 'exposures', 'accuracy', 'stage'] as const).map(field => (
                    <button
                      key={field}
                      onClick={() => handleSort(field)}
                      className={`px-2 py-1 rounded text-xs transition-colors ${
                        sortBy === field 
                          ? 'bg-primary-500/20 text-primary-400' 
                          : 'text-dark-500 hover:text-dark-300'
                      }`}
                    >
                      {field === 'name' && 'Ad'}
                      {field === 'exposures' && 'Tekrar'}
                      {field === 'accuracy' && 'Doğruluk'}
                      {field === 'stage' && 'Seviye'}
                      {sortBy === field && (
                        sortOrder === 'asc' ? ' ↑' : ' ↓'
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {sortedWords.map(word => {
                  const accuracy = getWordAccuracy(word);
                  const daysUntilDue = getDaysUntilDue(word.stats.schedule.nextDueAt);
                  const isExpanded = expandedWordId === word.id;

                  return (
                    <div
                      key={word.id}
                      className="bg-dark-800/30 rounded-xl border border-dark-700/50 overflow-hidden"
                    >
                      <button
                        onClick={() => setExpandedWordId(isExpanded ? null : word.id)}
                        className="w-full p-4 flex items-center justify-between text-left"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h5 className="text-white font-medium truncate">{word.name}</h5>
                            <span className={`px-2 py-0.5 rounded-full text-xs ${getStageColor(word.stats.schedule.stage)}`}>
                              {getStageLabel(word.stats.schedule.stage)}
                            </span>
                          </div>
                          <p className="text-dark-500 text-sm truncate">{word.definition}</p>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="w-5 h-5 text-dark-400 flex-shrink-0" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-dark-400 flex-shrink-0" />
                        )}
                      </button>

                      {isExpanded && (
                        <div className="px-4 pb-4 pt-0 space-y-3 border-t border-dark-700/50 animate-fade-in">
                          <div className="grid grid-cols-2 gap-3 pt-3">
                            <div>
                              <p className="text-dark-500 text-xs mb-1">Tekrar Sayısı</p>
                              <p className="text-white font-medium">{word.stats.exposures}</p>
                            </div>
                            <div>
                              <p className="text-dark-500 text-xs mb-1">Doğruluk</p>
                              <p className="text-white font-medium">{accuracy}%</p>
                            </div>
                            <div>
                              <p className="text-dark-500 text-xs mb-1">Doğru / Yanlış</p>
                              <p className="text-white font-medium">
                                <span className="text-green-400">{word.stats.correctCount}</span>
                                {' / '}
                                <span className="text-red-400">{word.stats.wrongCount}</span>
                              </p>
                            </div>
                            <div>
                              <p className="text-dark-500 text-xs mb-1">Seri</p>
                              <p className="text-white font-medium flex items-center gap-1">
                                <Flame className="w-4 h-4 text-amber-400" />
                                {word.stats.currentStreak} (en iyi: {word.stats.bestStreak})
                              </p>
                            </div>
                            <div>
                              <p className="text-dark-500 text-xs mb-1">Son Görüldü</p>
                              <p className="text-white font-medium">{formatDate(word.stats.lastSeenAt)}</p>
                            </div>
                            <div>
                              <p className="text-dark-500 text-xs mb-1">Sonraki Tekrar</p>
                              <p className="text-white font-medium">
                                {daysUntilDue <= 0 ? (
                                  <span className="text-amber-400">Bugün</span>
                                ) : (
                                  `${daysUntilDue} gün`
                                )}
                              </p>
                            </div>
                          </div>

                          {word.stats.learnedAtAttempt && (
                            <div className="bg-green-500/10 rounded-lg p-3 border border-green-500/20">
                              <p className="text-green-400 text-sm">
                                ✓ {word.stats.learnedAtAttempt}. denemede öğrenildi
                              </p>
                            </div>
                          )}

                          {/* Accuracy bar */}
                          <div>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-dark-500">Doğruluk</span>
                              <span className="text-dark-400">{accuracy}%</span>
                            </div>
                            <div className="h-2 bg-dark-700 rounded-full overflow-hidden">
                              <div 
                                className={`h-full rounded-full ${
                                  accuracy >= 80 ? 'bg-green-500' : 
                                  accuracy >= 50 ? 'bg-amber-500' : 'bg-red-500'
                                }`}
                                style={{ width: `${accuracy}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {sortedWords.length === 0 && (
                <p className="text-center text-dark-500 py-4">
                  Bu koleksiyonda henüz kelime yok
                </p>
              )}
            </div>
          </div>
        )}

        {/* Empty State */}
        {collections.length === 0 && (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-dark-800/50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <BarChart3 className="w-8 h-8 text-dark-500" />
            </div>
            <p className="text-dark-400 mb-2">Henüz veri yok</p>
            <p className="text-dark-500 text-sm">
              Kelime ekleyip çalışmaya başladıktan sonra sonuçlarınızı burada göreceksiniz
            </p>
          </div>
        )}
      </div>
    </MainLayout>
  );
}

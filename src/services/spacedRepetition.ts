import { Word, SessionCard, SessionState, ReviewHistoryEntry, Rating } from '../types';
import { v4 as uuidv4 } from 'uuid';
import { updateWordStats } from './database';

// Stage intervals in days: [0, 1, 2, 3, 5, 7, 7]
// 7-day target spaced repetition
const STAGE_INTERVALS = [0, 1, 2, 3, 5, 7, 7];

// Rating-based interval multipliers
const RATING_MULTIPLIERS: Record<Rating, number> = {
  hard: 0.5,   // Half the normal interval
  good: 1.0,   // Normal interval
  easy: 1.5,   // 1.5x the normal interval
};

// Rating-based stage changes
const RATING_STAGE_CHANGES: Record<Rating, number> = {
  hard: -1,    // Go back 1 stage
  good: 1,     // Advance 1 stage
  easy: 2,     // Advance 2 stages
};

// Weight for each stage (lower stage = higher weight = more frequent)
const STAGE_WEIGHTS: Record<number, number> = {
  0: 10,
  1: 7,
  2: 5,
  3: 3,
  4: 2,
  5: 1,
  6: 1,
};

// Session adjustments
const HARD_WEIGHT_BONUS = 5;
const GOOD_WEIGHT_REDUCTION = 2;
const EASY_WEIGHT_REDUCTION = 4;
const MIN_WEIGHT = 1;

export function createSessionState(collectionId: string, words: Word[]): SessionState {
  const sessionId = uuidv4();
  const now = new Date();

  // Create deck with initial weights
  const deck: SessionCard[] = words.map(word => ({
    wordId: word.id,
    weight: calculateWeight(word, now),
    sessionHard: 0,
    sessionGood: 0,
    sessionEasy: 0,
    sessionCorrect: 0,
    sessionWrong: 0,
  }));

  // Sort by weight (higher weight first) with some randomization
  const shuffledDeck = weightedShuffle(deck);

  return {
    sessionId,
    collectionId,
    currentCardIndex: 0,
    deck: shuffledDeck,
    completed: false,
    startedAt: now.toISOString(),
    endedAt: null,
    hardCount: 0,
    goodCount: 0,
    easyCount: 0,
    correctCount: 0,
    wrongCount: 0,
  };
}

function calculateWeight(word: Word, now: Date): number {
  const { schedule } = word.stats;
  const baseWeight = STAGE_WEIGHTS[schedule.stage] || 1;
  
  // Check if word is due
  const nextDue = new Date(schedule.nextDueAt);
  const isDue = now >= nextDue;
  
  // Due words get priority bonus
  const dueBonus = isDue ? 5 : 0;
  
  // Recent hard/wrong answers get bonus
  const lastRating = schedule.lastRating || schedule.lastResult;
  const recentDifficulty = lastRating === 'hard' || lastRating === 'wrong' ? 3 : 0;
  
  return baseWeight + dueBonus + recentDifficulty;
}

function weightedShuffle(deck: SessionCard[]): SessionCard[] {
  // Fisher-Yates shuffle with weight consideration
  const result = [...deck];
  
  for (let i = result.length - 1; i > 0; i--) {
    // Calculate weighted random index
    const weights = result.slice(0, i + 1).map(c => c.weight);
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    
    let random = Math.random() * totalWeight;
    let j = 0;
    
    for (let k = 0; k <= i; k++) {
      random -= weights[k];
      if (random <= 0) {
        j = k;
        break;
      }
    }
    
    // Swap
    [result[i], result[j]] = [result[j], result[i]];
  }
  
  return result;
}

export function selectNextCard(session: SessionState): SessionCard | null {
  const availableCards = session.deck.filter(card => {
    // Prioritize cards that have been answered wrong in session
    // and haven't been answered correctly too many times
    return card.sessionCorrect < 2 || card.sessionWrong > 0;
  });

  if (availableCards.length === 0) {
    return null;
  }

  // Weighted random selection
  const totalWeight = availableCards.reduce((sum, card) => sum + card.weight, 0);
  let random = Math.random() * totalWeight;

  for (const card of availableCards) {
    random -= card.weight;
    if (random <= 0) {
      return card;
    }
  }

  return availableCards[0];
}

export async function processAnswer(
  collectionId: string,
  word: Word,
  sessionCard: SessionCard,
  sessionId: string,
  isCorrect: boolean,
  rating?: Rating
): Promise<Word> {
  const now = new Date();
  const stats = { ...word.stats };

  // Update basic stats
  stats.exposures++;
  stats.lastSeenAt = now.toISOString();

  // If rating is provided, use the new 3-level system
  if (rating) {
    return processRatedAnswer(collectionId, word, sessionCard, sessionId, rating, now);
  }

  // Legacy binary system (backward compatibility)
  if (isCorrect) {
    stats.correctCount++;
    stats.currentStreak++;
    stats.bestStreak = Math.max(stats.bestStreak, stats.currentStreak);

    // Update schedule - move to next stage
    stats.schedule.stage = Math.min(stats.schedule.stage + 1, 6);
    stats.schedule.lastResult = 'correct';

    // Calculate next due date based on new stage
    const interval = STAGE_INTERVALS[stats.schedule.stage];
    const nextDue = new Date(now);
    nextDue.setDate(nextDue.getDate() + interval);
    stats.schedule.nextDueAt = nextDue.toISOString();

    // Update session card weight
    sessionCard.sessionCorrect++;
    sessionCard.weight = Math.max(sessionCard.weight - GOOD_WEIGHT_REDUCTION, MIN_WEIGHT);

    // Check for mastery
    if (stats.schedule.stage >= 6 && !stats.mastered) {
      stats.mastered = true;
      stats.firstMasteredAt = now.toISOString();
    }

    // Track when word was "learned" (first reached stage 4+)
    if (stats.schedule.stage >= 4 && stats.learnedAtAttempt === null) {
      stats.learnedAtAttempt = stats.exposures;
    }
  } else {
    stats.wrongCount++;
    stats.currentStreak = 0;

    // Update schedule - go back to stage 0 or reduce by 1
    stats.schedule.stage = Math.max(stats.schedule.stage - 2, 0);
    stats.schedule.lastResult = 'wrong';

    // Set next due to now (immediate review needed)
    stats.schedule.nextDueAt = now.toISOString();

    // Update session card weight (higher = more frequent)
    sessionCard.sessionWrong++;
    sessionCard.weight += HARD_WEIGHT_BONUS;

    // Reset mastery if applicable
    if (stats.mastered && stats.schedule.stage < 4) {
      stats.mastered = false;
    }
  }

  // Add to review history
  const historyEntry: ReviewHistoryEntry = {
    ts: now.toISOString(),
    result: isCorrect ? 'correct' : 'wrong',
    sessionId,
  };
  stats.reviewHistory.push(historyEntry);

  // Keep only last 100 history entries
  if (stats.reviewHistory.length > 100) {
    stats.reviewHistory = stats.reviewHistory.slice(-100);
  }

  // Save to database
  await updateWordStats(collectionId, word.id, stats);

  return {
    ...word,
    stats,
  };
}

export function shouldEndSession(session: SessionState): boolean {
  // End session if all cards have been answered correctly at least once
  // or if we've gone through enough reviews
  const totalReviews = session.correctCount + session.wrongCount;
  const allCorrectOnce = session.deck.every(card => card.sessionCorrect >= 1);
  
  return allCorrectOnce || totalReviews >= session.deck.length * 3;
}

export function getSessionProgress(session: SessionState): {
  current: number;
  total: number;
  correctCount: number;
  wrongCount: number;
  accuracy: number;
} {
  const total = session.deck.length;
  const masteredInSession = session.deck.filter(c => c.sessionCorrect >= 1 && c.sessionWrong === 0).length;
  const totalAnswers = session.correctCount + session.wrongCount;
  
  return {
    current: masteredInSession,
    total,
    correctCount: session.correctCount,
    wrongCount: session.wrongCount,
    accuracy: totalAnswers > 0 ? Math.round((session.correctCount / totalAnswers) * 100) : 0,
  };
}

// Get words that are due for review today
export function getDueWords(words: Word[]): Word[] {
  const now = new Date();
  return words.filter(word => {
    const nextDue = new Date(word.stats.schedule.nextDueAt);
    return now >= nextDue;
  });
}

// Get struggling words (stage 0-1 or recent wrong answers)
export function getStrugglingWords(words: Word[]): Word[] {
  return words.filter(word => {
    const { schedule, wrongCount, correctCount } = word.stats;
    const accuracy = correctCount + wrongCount > 0 
      ? correctCount / (correctCount + wrongCount) 
      : 0;
    return schedule.stage <= 1 || accuracy < 0.5;
  });
}

// Get learning words (stage 2-5)
export function getLearningWords(words: Word[]): Word[] {
  return words.filter(word => {
    const { stage } = word.stats.schedule;
    return stage >= 2 && stage <= 5;
  });
}

// Get mastered words (stage 6)
export function getMasteredWords(words: Word[]): Word[] {
  return words.filter(word => word.stats.mastered);
}

// Calculate collection metrics
export function calculateCollectionMetrics(words: Word[]) {
  const totalWords = words.length;
  const masteredWords = getMasteredWords(words).length;
  const learningWords = getLearningWords(words).length;
  const strugglingWords = getStrugglingWords(words).length;
  
  const totalReviews = words.reduce((sum, w) => sum + w.stats.exposures, 0);
  const totalCorrect = words.reduce((sum, w) => sum + w.stats.correctCount, 0);
  const totalWrong = words.reduce((sum, w) => sum + w.stats.wrongCount, 0);
  const accuracy = totalCorrect + totalWrong > 0 
    ? Math.round((totalCorrect / (totalCorrect + totalWrong)) * 100) 
    : 0;

  // Calculate rating-based metrics
  const totalHard = words.reduce((sum, w) => sum + (w.stats.hardCount || 0), 0);
  const totalGood = words.reduce((sum, w) => sum + (w.stats.goodCount || 0), 0);
  const totalEasy = words.reduce((sum, w) => sum + (w.stats.easyCount || 0), 0);
  const totalRated = totalHard + totalGood + totalEasy;

  return {
    totalWords,
    masteredWords,
    learningWords,
    strugglingWords,
    totalReviews,
    accuracy,
    // New rating-based metrics
    hardCount: totalHard,
    goodCount: totalGood,
    easyCount: totalEasy,
    hardRate: totalRated > 0 ? Math.round((totalHard / totalRated) * 100) : 0,
    goodRate: totalRated > 0 ? Math.round((totalGood / totalRated) * 100) : 0,
    easyRate: totalRated > 0 ? Math.round((totalEasy / totalRated) * 100) : 0,
  };
}

// Process answer with 3-level rating system (Hard/Good/Easy)
async function processRatedAnswer(
  collectionId: string,
  word: Word,
  sessionCard: SessionCard,
  sessionId: string,
  rating: Rating,
  now: Date
): Promise<Word> {
  const stats = { ...word.stats };

  // Update basic stats
  stats.exposures++;
  stats.lastSeenAt = now.toISOString();

  // Update rating-based counts
  if (rating === 'hard') {
    stats.hardCount = (stats.hardCount || 0) + 1;
    stats.wrongCount++; // Also update legacy counter
    stats.currentStreak = 0;
    
    // Update session card weight (higher = more frequent)
    sessionCard.sessionWrong++;
    sessionCard.weight += HARD_WEIGHT_BONUS;
  } else if (rating === 'good') {
    stats.goodCount = (stats.goodCount || 0) + 1;
    stats.correctCount++; // Also update legacy counter
    stats.currentStreak++;
    stats.bestStreak = Math.max(stats.bestStreak, stats.currentStreak);
    
    // Update session card weight
    sessionCard.sessionCorrect++;
    sessionCard.weight = Math.max(sessionCard.weight - GOOD_WEIGHT_REDUCTION, MIN_WEIGHT);
  } else if (rating === 'easy') {
    stats.easyCount = (stats.easyCount || 0) + 1;
    stats.correctCount++; // Also update legacy counter
    stats.currentStreak++;
    stats.bestStreak = Math.max(stats.bestStreak, stats.currentStreak);
    
    // Update session card weight (reduce more for easy)
    sessionCard.sessionCorrect++;
    sessionCard.weight = Math.max(sessionCard.weight - EASY_WEIGHT_REDUCTION, MIN_WEIGHT);
  }

  // Calculate stage change based on rating
  const stageChange = RATING_STAGE_CHANGES[rating];
  const newStage = Math.max(0, Math.min(6, stats.schedule.stage + stageChange));
  stats.schedule.stage = newStage;

  // Calculate next due date based on rating and stage
  const baseInterval = STAGE_INTERVALS[newStage];
  const multiplier = RATING_MULTIPLIERS[rating];
  const adjustedInterval = Math.max(0, Math.round(baseInterval * multiplier));
  
  const nextDue = new Date(now);
  nextDue.setDate(nextDue.getDate() + adjustedInterval);
  stats.schedule.nextDueAt = nextDue.toISOString();

  // Update last rating (and legacy lastResult for backward compatibility)
  stats.schedule.lastRating = rating;
  stats.schedule.lastResult = rating === 'hard' ? 'wrong' : 'correct';

  // Check for mastery
  if (stats.schedule.stage >= 6 && !stats.mastered) {
    stats.mastered = true;
    stats.firstMasteredAt = now.toISOString();
  }

  // Reset mastery if stage dropped too low
  if (stats.mastered && stats.schedule.stage < 4) {
    stats.mastered = false;
  }

  // Track when word was "learned" (first reached stage 4+)
  if (stats.schedule.stage >= 4 && stats.learnedAtAttempt === null) {
    stats.learnedAtAttempt = stats.exposures;
  }

  // Add to review history
  const historyEntry: ReviewHistoryEntry = {
    ts: now.toISOString(),
    result: rating === 'hard' ? 'wrong' : 'correct',
    sessionId,
    rating, // Include rating in history
  };
  stats.reviewHistory.push(historyEntry);

  // Keep only last 100 history entries
  if (stats.reviewHistory.length > 100) {
    stats.reviewHistory = stats.reviewHistory.slice(-100);
  }

  // Save to database
  await updateWordStats(collectionId, word.id, stats);

  return {
    ...word,
    stats,
  };
}

// Calculate session metrics with rating breakdown
export function calculateSessionMetrics(session: SessionState, words: Word[]) {
  const totalCards = session.deck.length;
  const answered = session.correctCount + session.wrongCount;
  
  // Count ratings from session (based on card states)
  let hardCount = 0;
  let goodCount = 0;
  let easyCount = 0;
  
  // Calculate from the words that were updated in this session
  for (const card of session.deck) {
    const word = words.find(w => w.id === card.wordId);
    if (word) {
      // Get the most recent history entry for this session
      const sessionEntries = word.stats.reviewHistory.filter(
        entry => entry.sessionId === session.sessionId
      );
      
      for (const entry of sessionEntries) {
        if (entry.rating === 'hard') hardCount++;
        else if (entry.rating === 'good') goodCount++;
        else if (entry.rating === 'easy') easyCount++;
      }
    }
  }

  const totalRated = hardCount + goodCount + easyCount;

  return {
    totalCards,
    answered,
    correctCount: session.correctCount,
    wrongCount: session.wrongCount,
    accuracy: answered > 0 ? Math.round((session.correctCount / answered) * 100) : 0,
    hardCount,
    goodCount,
    easyCount,
    hardRate: totalRated > 0 ? Math.round((hardCount / totalRated) * 100) : 0,
    goodRate: totalRated > 0 ? Math.round((goodCount / totalRated) * 100) : 0,
    easyRate: totalRated > 0 ? Math.round((easyCount / totalRated) * 100) : 0,
  };
}

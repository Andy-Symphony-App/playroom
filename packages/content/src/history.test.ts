import { openDatabase } from '@playroom/storage';
import { describe, expect, it } from 'vitest';
import {
  getQuestionHistory,
  listContentFeedback,
  recordContentFeedback,
  recordQuestionOutcome,
  recordQuestionPlayed,
  recordReservationLog,
  latestReservationLog,
} from './history.js';
import { seedStarterPack } from './library.js';

describe('question history and feedback', () => {
  it('records durable play counts, outcomes, reservations and flags without personal data', () => {
    const database = openDatabase(':memory:');
    seedStarterPack(database.db);
    recordQuestionPlayed(database.db, 'pq-001', 'family-quiz', 1000);
    recordQuestionPlayed(database.db, 'pq-001', 'family-quiz', 2000);
    recordQuestionOutcome(database.db, 'pq-001', true);
    recordQuestionOutcome(database.db, 'pq-001', false);
    const history = getQuestionHistory(database.db, 'pq-001');
    expect(history?.playCount).toBe(2);
    expect(history?.correctCount).toBe(1);
    expect(history?.incorrectCount).toBe(1);
    expect(history?.lastPack).toBe('family-quiz');

    recordReservationLog(database.db, {
      id: 'res-1',
      packId: 'family-quiz',
      requested: { easy: 3, medium: 5, hard: 2 },
      actual: { easy: 3, medium: 5, hard: 2 },
    });
    expect(latestReservationLog(database.db)?.packId).toBe('family-quiz');

    recordContentFeedback(database.db, {
      id: 'fb-1',
      contentId: 'pq-001',
      reason: 'wrong-difficulty',
      note: 'Too easy for hard',
    });
    expect(listContentFeedback(database.db, true)).toHaveLength(1);
    database.close();
  });
});

import { playroomQuizItems } from '@playroom/content';
import { describe, expect, it } from 'vitest';
import { describeReservation, filterEligibleQuestions, reserveQuestions } from './select.js';

function asSelectable() {
  return playroomQuizItems.map((item) => ({
    id: item.id,
    category: item.category,
    difficulty: item.difficulty,
    prompt: String(item.payload.prompt ?? ''),
    format: item.payload.format === 'boolean' ? ('boolean' as const) : ('multiple' as const),
    choices: Array.isArray(item.payload.choices) ? item.payload.choices.map(String) : [],
    correctAnswer: String(item.payload.correctAnswer ?? ''),
    quizTags: item.quizTags,
    ...(typeof item.payload.explanation === 'string' ? { explanation: item.payload.explanation } : {}),
  }));
}

describe('Shake It question reservation', () => {
  it('keeps children and expert questions out of the family mix', () => {
    const eligible = filterEligibleQuestions(asSelectable(), {
      quantity: 10,
      seed: 'family',
      packId: 'family-quiz',
      difficulty: 'mixed',
    });
    expect(eligible.length).toBeGreaterThan(400);
    expect(eligible.every((item) => item.difficulty === 'easy' || item.difficulty === 'medium' || item.difficulty === 'hard')).toBe(
      true,
    );
  });

  it('reserves a balanced family mix and records the actual distribution', () => {
    const reserved = reserveQuestions(asSelectable(), 10, 'family-mix', {
      quantity: 10,
      seed: 'family-mix',
      packId: 'family-quiz',
      difficulty: 'mixed',
      questionFormat: 'mixed',
    });
    const summary = describeReservation(reserved);
    expect(reserved).toHaveLength(10);
    expect(summary.byDifficulty).toMatchObject({ easy: 3, medium: 5, hard: 2 });
    expect(Object.keys(summary.byCategory as object)).toHaveLength(10);
    expect(reserved.filter((question) => question.format === 'boolean').length).toBeLessThanOrEqual(3);
  });

  it.each(['children', 'easy', 'medium', 'hard', 'expert'])('starts a %s-only quiz with the default pack', (difficulty) => {
    const reserved = reserveQuestions(asSelectable(), 5, 'specific', {
      quantity: 5, seed: 'specific', difficulty, packId: 'family-quiz',
    });
    expect(reserved.map((question) => question.difficulty)).toEqual(Array(5).fill(difficulty));
  });

  it('does not silently substitute another difficulty when a pack cannot fill the mix', () => {
    const tiny = asSelectable()
      .filter((item) => item.difficulty === 'easy')
      .slice(0, 4);
    expect(() =>
      reserveQuestions(tiny, 5, 'short', {
        quantity: 5,
        seed: 'short',
        difficulty: 'mixed',
        packId: 'family-quiz',
      }),
    ).toThrow(/INSUFFICIENT/);
  });

  it('prefers unused questions when history is present', () => {
    const items = asSelectable()
      .filter((item) => item.difficulty === 'easy')
      .slice(0, 6)
      .map((item, index) => ({ ...item, playCount: index < 3 ? 4 : 0, lastPlayedAt: index < 3 ? 10 : null }));
    const reserved = reserveQuestions(items, 3, 'history', {
      quantity: 3,
      seed: 'history',
      difficulty: 'easy',
    });
    expect(reserved.every((question) => items.find((item) => item.id === question.id)?.playCount === 0)).toBe(true);
  });

  it('uses the least recently played question after unseen questions run out', () => {
    const items = asSelectable().filter((item) => item.difficulty === 'easy').slice(0, 3)
      .map((item, index) => ({ ...item, playCount: 3 - index, lastPlayedAt: 100 + index }));
    expect(reserveQuestions(items, 1, 'lru', { quantity: 1, seed: 'lru', difficulty: 'easy' })[0]?.id)
      .toBe(items[0]?.id);
  });
});

import { describe, expect, it } from 'vitest';
import { getGame, listGames, listPublicGames, parseGameConfig } from './registry.js';
import { arbitrateBuzz, omitSecrets } from './utilities.js';

describe('game registry', () => {
  it('exposes the catalogue from a single registry', () => {
    const games = listPublicGames();
    expect(games.map((game) => game.id)).toEqual([
      'shake-it',
      'word-mischief',
      'lost-in-doodle',
      'beyond-belief',
      'name-that-tune',
      'closest-wins',
      'the-eliminator',
      'lost-for-words',
      'dont-move',
      'hot-potato',
      'copycat',
      'whos-most-likely-to',
      'strange-but-true',
      'believe-me',
      'absolute-nonsense',
      'think-sideways',
      'reactor-meltdown',
      'operation-save-christmas',
      'the-dinner-party',
    ]);
    expect(games.some((game) => game.category === 'panel')).toBe(true);
  });

  it('marks unimplemented games as coming soon', () => {
    const unimplemented = listGames().filter((game) => !['shake-it', 'word-mischief', 'lost-in-doodle', 'beyond-belief'].includes(game.id));
    expect(unimplemented.every((game) => game.availability === 'coming-soon')).toBe(true);
    expect(getGame('shake-it')?.availability).toBe('available');
    expect(getGame('word-mischief')?.availability).toBe('available');
    expect(getGame('lost-in-doodle')?.availability).toBe('available');
    expect(getGame('beyond-belief')?.availability).toBe('available');
  });

  it('validates Shake It configuration', () => {
    expect(
      parseGameConfig('shake-it', {
        questionQuantity: 10,
        category: 'any',
        difficulty: 'hard',
        questionFormat: 'boolean',
        contentProfile: 'family-unfiltered',
        introSeconds: 3,
        buzzerSeconds: 10,
        answerSeconds: 12,
        pointsCorrect: 100,
        incorrectPenalty: 0,
        stealOnIncorrect: 'yes',
        progression: 'automatic',
      }),
    ).toMatchObject({
      questionQuantity: 10,
      difficulty: 'hard',
      questionFormat: 'boolean',
    });
    expect(() => parseGameConfig('shake-it', { questionQuantity: 99 })).toThrow();
  });

  it('arbitrates the earliest buzz and strips secret answers', () => {
    expect(
      arbitrateBuzz([
        { playerId: 'b', receivedAt: 20 },
        { playerId: 'a', receivedAt: 10 },
      ])?.playerId,
    ).toBe('a');
    expect(omitSecrets({ prompt: 'Q', correctAnswer: 'A' }, ['correctAnswer'])).toEqual({ prompt: 'Q' });
  });
});

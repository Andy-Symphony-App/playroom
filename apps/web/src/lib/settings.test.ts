import { describe, expect, it } from 'vitest';
import type { PublicGame } from '@playroom/shared';
import { settingHighlights } from './settings';

const game = {
  id: 'shake-it',
  configFields: [{ key: 'difficulty', options: [{ value: 'mixed', label: 'Mixed' }] }],
} as unknown as PublicGame;

describe('setting highlights', () => {
  it('words the main settings for people', () => {
    const items = settingHighlights(game, { questionQuantity: 1, difficulty: 'mixed', contentProfile: 'all-ages' });
    expect(items.map((item) => `${item.value} ${item.label}`)).toEqual(['1 question', 'Mixed difficulty', 'all-ages content']);
  });

  it('includes the selected quiz pack when one is configured', () => {
    const packed = {
      id: 'shake-it',
      configFields: [
        { key: 'quizPack', options: [{ value: 'family-quiz', label: 'Family Quiz' }] },
        { key: 'difficulty', options: [{ value: 'mixed', label: 'Mixed' }] },
      ],
    } as unknown as PublicGame;
    const items = settingHighlights(packed, {
      questionQuantity: 10,
      quizPack: 'family-quiz',
      difficulty: 'mixed',
      contentProfile: 'all-ages',
    });
    expect(items.map((item) => `${item.value} ${item.label}`)).toEqual([
      '10 questions',
      'Family Quiz pack',
      'Mixed difficulty',
      'all-ages content',
    ]);
  });

  it('is empty before a game is configured', () => {
    expect(settingHighlights(game, null)).toEqual([]);
  });
});

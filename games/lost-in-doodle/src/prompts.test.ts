import { describe, expect, it } from 'vitest';
import { FAMILY_OPENING_COUNT, LOST_IN_DOODLE_PROMPTS } from './prompts.js';

describe('Lost in Doodle prompts', () => {
  it('ships original reviewed family openings and personalised templates', () => {
    expect(FAMILY_OPENING_COUNT).toBeGreaterThanOrEqual(200);
    expect(LOST_IN_DOODLE_PROMPTS.every((prompt) => prompt.reviewStatus === 'approved' && prompt.enabled)).toBe(true);
    expect(LOST_IN_DOODLE_PROMPTS.some((prompt) => prompt.personalised && prompt.text.includes('{household_member}'))).toBe(true);
    expect(LOST_IN_DOODLE_PROMPTS.some((prompt) => prompt.packId === 'pets')).toBe(true);
    expect(LOST_IN_DOODLE_PROMPTS.some((prompt) => prompt.packId === 'british')).toBe(true);
    expect(LOST_IN_DOODLE_PROMPTS.some((prompt) => prompt.packId === 'seasonal')).toBe(true);
    expect(LOST_IN_DOODLE_PROMPTS.filter((prompt) => prompt.packId === 'after-dark').length).toBeGreaterThanOrEqual(12);
  });
});

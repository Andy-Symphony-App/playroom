import type { HouseholdProfile } from '@playroom/household';
import { describe, expect, it } from 'vitest';
import { resolveTemplate } from './personalisation.js';

function profile(id: string, name: string, kind: 'person' | 'pet' = 'person'): HouseholdProfile {
  return {
    id,
    name,
    nicknames: [],
    avatar: '🦊',
    kind,
    petSpecies: kind === 'pet' ? 'golden retriever' : null,
    ageClassification: kind === 'pet' ? 'unspecified' : 'adult',
    hobbies: [],
    personality: [],
    habits: [],
    favouriteSayings: [],
    runningJokes: [],
    customVocabulary: [],
    personalisationConsent: true,
    excludedTopics: [],
    privateNotes: '',
    createdAt: 1,
    updatedAt: 1,
  };
}

const context = {
  players: [],
  profiles: [profile('ian', 'Ian'), profile('chris', 'Chris'), profile('andy', 'Andy'), profile('mum', 'Mum'), profile('tucker', 'Tucker', 'pet')],
  relationships: [],
  preferences: { profileId: 'all-ages' as const, customTags: [] },
  customVocabulary: [],
};
const template = { id: 'banned', template: 'Why {household_member} has been banned from the garden centre.', contentRating: 'all-ages' as const, tags: [] };

describe('template personalisation', () => {
  it('picks the same household member for a template when no seed is given', () => {
    expect(resolveTemplate(template, context)?.text).toBe(resolveTemplate(template, context)?.text);
  });

  it('rotates household members between games when a seed is given', () => {
    const names = new Set(
      Array.from({ length: 30 }, (_, index) => resolveTemplate(template, { ...context, seed: `game-${index}` })?.placeholders.household_member),
    );
    expect(names.size).toBeGreaterThan(2);
    expect(names.has('Tucker')).toBe(false);
  });

  it('resolves {mother} and {father} to profiles named Mum and Dad without relationship labels', () => {
    const family = { ...context, profiles: [...context.profiles, profile('dad', 'Dad')] };
    for (let index = 0; index < 10; index += 1) {
      const seeded = { ...family, seed: `parents-${index}` };
      expect(resolveTemplate({ id: 'mum', template: "{mother}'s guide to parking.", contentRating: 'all-ages', tags: [] }, seeded)?.text).toBe("Mum's guide to parking.");
      expect(resolveTemplate({ id: 'dad', template: 'A dating profile for {father}.', contentRating: 'all-ages', tags: [] }, seeded)?.text).toBe('A dating profile for Dad.');
    }
  });
});

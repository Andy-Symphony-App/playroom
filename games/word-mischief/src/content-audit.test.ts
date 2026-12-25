import { describe, expect, it } from 'vitest';
import { allocateWordBank } from './allocate.js';
import { defaultWordMischiefConfig } from './config.js';
import { WORD_MISCHIEF_GENERIC_PROMPTS, WORD_MISCHIEF_TEMPLATES } from './prompts.js';
import { createRng } from './rng.js';
import { listEligiblePrompts } from './select.js';
import { VOCABULARY_COUNT, WORD_MISCHIEF_VOCABULARY } from './vocabulary.js';

const preferences = { profileId: 'all-ages' as const, customTags: [] };

describe('word mischief content audit', () => {
  it('keeps original prompt and vocabulary libraries structurally valid', () => {
    expect(WORD_MISCHIEF_GENERIC_PROMPTS.length + WORD_MISCHIEF_TEMPLATES.length).toBeGreaterThanOrEqual(200);
    expect(WORD_MISCHIEF_GENERIC_PROMPTS.length).toBeGreaterThanOrEqual(100);
    expect(WORD_MISCHIEF_TEMPLATES.length).toBeGreaterThanOrEqual(50);
    expect(VOCABULARY_COUNT).toBeGreaterThanOrEqual(150);

    const promptTexts = [...WORD_MISCHIEF_GENERIC_PROMPTS, ...WORD_MISCHIEF_TEMPLATES].map((entry) => entry.prompt.trim().toLowerCase());
    expect(promptTexts.every((text) => text.length >= 12)).toBe(true);
    expect(new Set(promptTexts).size).toBe(promptTexts.length);
    expect(WORD_MISCHIEF_TEMPLATES.every((entry) => /\{[a-z0-9_]+\}/.test(entry.prompt))).toBe(true);

    const categories = new Set(WORD_MISCHIEF_VOCABULARY.map((word) => word.category));
    for (const category of ['connector', 'pronoun', 'article', 'noun', 'verb', 'adjective', 'adverb', 'phrase', 'unusual']) {
      expect(categories.has(category as (typeof WORD_MISCHIEF_VOCABULARY)[number]['category'])).toBe(true);
    }
  });

  it('builds representative banks and personalised prompts without private notes', () => {
    const banks = Array.from({ length: 100 }, (_, index) =>
      allocateWordBank(
        {
          playerId: `p${(index % 12) + 1}`,
          roundId: `audit-${index}`,
          seed: `audit-${index}`,
          allowance: 65,
          preferences: index % 3 === 0 ? preferences : { profileId: 'family-unfiltered', customTags: [] },
          householdNames: index % 2 === 0 ? ['Alex', 'Miso'] : [],
          customVocabulary: [],
          promptText: index % 2 === 0 ? "Write the dog's resignation letter." : 'Apologise for ruining Christmas dinner.',
        },
        createRng(`audit-${index}`),
      ),
    );
    expect(banks.every((bank) => bank.length === 65)).toBe(true);
    expect(banks.every((bank) => bank.filter((tile) => ['connector', 'article', 'pronoun'].includes(tile.category)).length >= 12)).toBe(
      true,
    );

    const eligible = listEligiblePrompts({
      config: defaultWordMischiefConfig,
      preferences,
      players: [{ displayName: 'Alex', householdProfileId: 'alex' }],
      profiles: [
        {
          id: 'alex',
          name: 'Alex',
          nicknames: [],
          avatar: '🦊',
          kind: 'person',
          petSpecies: null,
          ageClassification: 'adult',
          hobbies: ['baking'],
          personality: [],
          habits: [],
          favouriteSayings: [],
          runningJokes: [],
          customVocabulary: [],
          personalisationConsent: true,
          excludedTopics: [],
          privateNotes: 'secret household note',
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: 'miso',
          name: 'Miso',
          nicknames: [],
          avatar: '🐱',
          kind: 'pet',
          petSpecies: 'cat',
          ageClassification: 'adult',
          hobbies: [],
          personality: [],
          habits: [],
          favouriteSayings: [],
          runningJokes: [],
          customVocabulary: [],
          personalisationConsent: true,
          excludedTopics: [],
          privateNotes: 'secret household note',
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      relationships: [
        {
          id: 'rel-1',
          fromProfileId: 'miso',
          toProfileId: 'alex',
          type: 'owned-pet',
          label: null,
          createdAt: 1,
        },
      ],
      customPrompts: [],
      customVocabulary: [],
      usedIds: new Set(),
      skippedIds: [],
      random: createRng('audit-prompts'),
    });
    expect(eligible.some((prompt) => prompt.personalised)).toBe(true);
    expect(JSON.stringify(eligible)).not.toContain('secret household note');
  });
});

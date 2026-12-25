import { WORD_MISCHIEF_CATEGORIES } from '@playroom/shared';
import { describe, expect, it } from 'vitest';
import { allocateWordBank } from './allocate.js';
import { auditWordMischiefPrompt, isSexualPersonalised, KNOWN_PLACEHOLDERS } from './audit.js';
import { defaultWordMischiefConfig } from './config.js';
import { answerLengthFor, isShortAnswer, WORD_MISCHIEF_GENERIC_PROMPTS, WORD_MISCHIEF_TEMPLATES } from './prompts.js';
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

  it('holds every prompt to the editorial standard', () => {
    const all = [...WORD_MISCHIEF_GENERIC_PROMPTS, ...WORD_MISCHIEF_TEMPLATES];
    expect(new Set(all.map((entry) => entry.id)).size).toBe(all.length);
    for (const entry of all) {
      expect(entry.prompt.length, entry.prompt).toBeLessThanOrEqual(100);
      expect(entry.prompt, entry.id).not.toMatch(/\ba (?!one|uni|use|eu)[aeiou]/i);
      expect(entry.prompt, entry.id).not.toMatch(/\bphase\s*\d|\btest\b/i);
      expect(WORD_MISCHIEF_CATEGORIES as readonly string[], entry.id).toContain(entry.category);
      expect(entry.personalised).toBe(/\{[a-z0-9_]+\}/.test(entry.prompt));
      expect(entry.format, entry.id).toBeDefined();
      expect(entry.answerLength, entry.id).toBe(answerLengthFor(entry.format));
      // Generated or edited content is never presented as playtested until people have played it.
      expect(entry.playtested, entry.id).toBe(false);
      expect(entry.source, entry.id).toBe('editor-supplied');
      if (entry.tags.includes('explicit-sexual')) expect(entry.contentRating, entry.id).toBe('after-dark');
      expect(isSexualPersonalised({ text: entry.prompt, tags: entry.tags }), entry.id).toBe(false);
      for (const [, placeholder] of entry.prompt.matchAll(/\{([a-z0-9_]+)\}/g)) {
        expect(KNOWN_PLACEHOLDERS.has(placeholder!), entry.id).toBe(true);
      }
      expect(auditWordMischiefPrompt({ text: entry.prompt, contentRating: entry.contentRating, tags: entry.tags }).issues, entry.id).toEqual([]);
    }
    const explainWhy = all.filter((entry) => /^explain why/i.test(entry.prompt));
    expect(explainWhy.length).toBeLessThanOrEqual(Math.ceil(all.length * 0.05));
    const short = all.filter((entry) => isShortAnswer(entry.format));
    expect(short.length / all.length).toBeGreaterThanOrEqual(0.25);
  });

  it('deals comic words but never punctuation or duplicate words', () => {
    expect(WORD_MISCHIEF_VOCABULARY.every((word) => /[a-z]/i.test(word.value))).toBe(true);
    const values = WORD_MISCHIEF_VOCABULARY.map((word) => `${word.category}:${word.value.toLowerCase()}`);
    expect(new Set(values).size).toBe(values.length);
    const words = new Set(WORD_MISCHIEF_VOCABULARY.map((word) => word.value));
    for (const comic of ['codswallop', 'trousers', 'wheelie bin', 'blame the dog', 'not', 'Grandad']) {
      expect(words.has(comic), comic).toBe(true);
    }
    for (const rude of ['fart', 'bum', 'snogged']) {
      expect(WORD_MISCHIEF_VOCABULARY.find((word) => word.value === rude)?.rating, rude).toBe('family-unfiltered');
    }
    const bank = allocateWordBank(
      { playerId: 'p1', roundId: 'r', seed: 's', allowance: 65, preferences, householdNames: [], customVocabulary: [] },
      createRng('punctuation'),
    );
    expect(bank.some((tile) => !/[a-z]/i.test(tile.value))).toBe(false);
  });

  it('always deals the family name a prompt mentions and rotates the rest of the family', () => {
    const family = ['Andy', 'Chris', 'Dad', 'Eadie', 'Grandad', 'Ian', 'Kizzy', 'Mum', 'Tucker'];
    const seen = new Set<string>();
    for (let index = 0; index < 40; index += 1) {
      const bank = allocateWordBank(
        {
          playerId: 'p1',
          roundId: `r${index}`,
          seed: `s${index}`,
          allowance: 65,
          preferences,
          householdNames: family,
          customVocabulary: [],
          promptText: "Tucker's honest review of bath time.",
        },
        createRng(`family-${index}`),
      );
      const names = bank.filter((tile) => tile.category === 'household').map((tile) => tile.value);
      expect(names).toContain('Tucker');
      for (const name of names) seen.add(name);
    }
    expect([...seen].sort()).toEqual([...family].sort());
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
          pronouns: null,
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
          pronouns: null,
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

import type { ContentPreferences } from '@playroom/content';
import type { HouseholdProfile } from '@playroom/household';
import { describe, expect, it } from 'vitest';
import { allocateWordBank } from './allocate.js';
import { auditWordMischiefPrompt, customWordAllowed } from './audit.js';
import { defaultWordMischiefConfig, type WordMischiefConfig } from './config.js';
import { isShortAnswer, type ResponseFormat, type VocabularyTheme } from './prompts.js';
import { createRng } from './rng.js';
import { listEligiblePrompts, reservePrompts, type PromptSelectionContext } from './select.js';
import { AUXILIARY_VERBS, WORD_MISCHIEF_VOCABULARY } from './vocabulary.js';

const allAges: ContentPreferences = { profileId: 'all-ages', customTags: [] };
const unfiltered: ContentPreferences = { profileId: 'family-unfiltered', customTags: [] };
const afterDark: ContentPreferences = { profileId: 'after-dark', customTags: [] };

function person(id: string, name: string, extra: Partial<HouseholdProfile> = {}): HouseholdProfile {
  return {
    id, name, nicknames: [], avatar: '🦊', kind: 'person', petSpecies: null, ageClassification: 'adult', pronouns: null, hobbies: [],
    personality: [], habits: [], favouriteSayings: [], runningJokes: [], customVocabulary: [], personalisationConsent: true,
    excludedTopics: [], privateNotes: '', createdAt: 1, updatedAt: 1, ...extra,
  };
}

function context(overrides: Partial<PromptSelectionContext> & { config?: Partial<WordMischiefConfig> } = {}): PromptSelectionContext {
  const { config, ...rest } = overrides;
  return {
    config: { ...defaultWordMischiefConfig, ...config },
    preferences: allAges,
    players: [],
    profiles: [],
    relationships: [],
    customPrompts: [],
    customVocabulary: [],
    usedIds: new Set(),
    skippedIds: [],
    random: createRng('overhaul'),
    ...rest,
  };
}

function bank(format: ResponseFormat | undefined, preferences = allAges, themes: VocabularyTheme[] = [], seed = 'bank') {
  return allocateWordBank(
    { playerId: 'p1', roundId: 'r1', seed, allowance: 65, preferences, householdNames: [], customVocabulary: [], format, themes },
    createRng(seed),
  );
}

const ratingOf = new Map(WORD_MISCHIEF_VOCABULARY.map((word) => [word.value, word.rating]));
const themesOf = (value: string) => WORD_MISCHIEF_VOCABULARY.filter((word) => word.value === value).flatMap((word) => word.themes);

describe('format-aware word allocation', () => {
  it('gives short answers more nouns and descriptions and long answers more grammar', () => {
    const totals = (format: ResponseFormat) => {
      const counts = { descriptive: 0, grammar: 0, auxiliaries: 0 };
      for (let index = 0; index < 20; index += 1) {
        for (const tile of bank(format, allAges, [], `${format}-${index}`)) {
          if (['noun', 'adjective', 'unusual'].includes(tile.category)) counts.descriptive += 1;
          if (['connector', 'pronoun', 'article', 'verb'].includes(tile.category)) counts.grammar += 1;
          if (AUXILIARY_VERBS.includes(tile.value)) counts.auxiliaries += 1;
        }
      }
      return counts;
    };
    const short = totals('name');
    const long = totals('letter');
    expect(short.descriptive).toBeGreaterThan(long.descriptive * 1.5);
    expect(long.grammar).toBeGreaterThan(short.grammar * 1.5);
    expect(long.auxiliaries / 20).toBeGreaterThanOrEqual(5);
    expect(short.auxiliaries).toBe(0);
  });

  it('deals words that match the prompt themes', () => {
    const tiles = bank('sentence', allAges, ['pets']);
    expect(tiles.filter((tile) => themesOf(tile.value).includes('pets')).length).toBeGreaterThanOrEqual(5);
  });

  it('only deals rude words when the word bank rating allows them', () => {
    for (let index = 0; index < 20; index += 1) {
      expect(bank('sentence', allAges, [], `aa-${index}`).every((tile) => ratingOf.get(tile.value) === 'all-ages')).toBe(true);
      expect(bank('sentence', unfiltered, [], `fu-${index}`).some((tile) => ratingOf.get(tile.value) === 'after-dark')).toBe(false);
    }
    expect(bank('sentence', unfiltered).some((tile) => ratingOf.get(tile.value) === 'family-unfiltered')).toBe(true);
    const adult = Array.from({ length: 10 }, (_, index) => bank('sentence', afterDark, ['romance'], `ad-${index}`)).flat();
    expect(adult.some((tile) => ratingOf.get(tile.value) === 'after-dark')).toBe(true);
  });

  it('keeps unrated custom words inside the word bank rating', () => {
    expect(customWordAllowed('Biscuit Tin', allAges)).toBe(true);
    expect(customWordAllowed('bollocks', allAges)).toBe(false);
    expect(customWordAllowed('bollocks', unfiltered)).toBe(true);
    expect(customWordAllowed('threesome', unfiltered)).toBe(false);
  });
});

describe('editorial prompt selection', () => {
  it('reserves about thirty per cent short-answer prompts', () => {
    for (let index = 0; index < 10; index += 1) {
      const reserved = reservePrompts(context({ random: createRng(`quota-${index}`) }), 10);
      expect(reserved.filter((prompt) => isShortAnswer(prompt.format)).length).toBe(3);
      expect(reserved.every((prompt) => prompt.format && prompt.category)).toBe(true);
    }
  });

  it('never names household members in sexual prompts, even After Dark', () => {
    const eligible = listEligiblePrompts(context({
      preferences: afterDark,
      profiles: [person('dad', 'Dad'), person('mum', 'Mum')],
      customPrompts: [
        { id: 'c-sex', template: "Describe {person}'s sex life.", contentRating: 'after-dark', tags: ['explicit-sexual'], enabled: true },
        { id: 'c-ok', template: 'Write a dating profile for {person}.', contentRating: 'all-ages', tags: [], enabled: true },
      ],
    }));
    expect(eligible.some((prompt) => prompt.id.startsWith('c-sex'))).toBe(false);
    expect(eligible.some((prompt) => prompt.id.startsWith('c-ok'))).toBe(true);
    for (const prompt of eligible.filter((entry) => entry.personalised)) {
      expect(prompt.text).not.toMatch(/\bsex\b|shag|bedroom/i);
    }
  });

  it("drops prompts on topics a player's profile excludes", () => {
    const players = [{ displayName: 'Andy', householdProfileId: 'andy' }];
    const base = listEligiblePrompts(context({ preferences: unfiltered, players, profiles: [person('andy', 'Andy')] }));
    const excluded = listEligiblePrompts(context({
      preferences: unfiltered,
      players,
      profiles: [person('andy', 'Andy', { excludedTopics: ['drinking', 'Christmas'] })],
    }));
    expect(base.some((prompt) => /pub|hungover|drunk|wetherspoons/i.test(prompt.text))).toBe(true);
    expect(excluded.some((prompt) => /\bpub\b|hungover|drunk/i.test(prompt.text) && prompt.category === 'Drinking and Pubs')).toBe(false);
    expect(excluded.some((prompt) => /christmas/i.test(prompt.text))).toBe(false);
    expect(excluded.length).toBeLessThan(base.length);
  });

  it('treats detected rude words in custom prompts as a rating floor without editing them', () => {
    const custom = [{ id: 'c-rude', template: 'What a load of bollocks.', contentRating: 'all-ages' as const, tags: [], enabled: true }];
    expect(listEligiblePrompts(context({ customPrompts: custom })).some((prompt) => prompt.id === 'c-rude')).toBe(false);
    const fu = listEligiblePrompts(context({ preferences: unfiltered, customPrompts: custom }));
    expect(fu.find((prompt) => prompt.id === 'c-rude')?.text).toBe('What a load of bollocks.');
  });
});

describe('prompt audit', () => {
  it('flags questionable prompts instead of changing them', () => {
    expect(auditWordMischiefPrompt({ text: 'Why is the bin bollocks?', contentRating: 'all-ages', tags: [] }).issues).toEqual(['under-rated']);
    expect(auditWordMischiefPrompt({ text: "{person}'s threesome", contentRating: 'after-dark', tags: [] }).issues).toEqual(['sexual-personalised']);
    expect(auditWordMischiefPrompt({ text: 'Hello {wizard}', contentRating: 'all-ages', tags: [] }).issues).toEqual(['unknown-placeholder']);
    expect(auditWordMischiefPrompt({ text: 'A cheeky bottom pinch.', contentRating: 'all-ages', tags: [] }).issues).toEqual([]);
  });
});

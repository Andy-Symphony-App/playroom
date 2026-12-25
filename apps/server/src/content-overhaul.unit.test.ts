import { getContentItem, upsertCustomPrompt, upsertVocabulary } from '@playroom/content';
import type { HouseholdProfile } from '@playroom/household';
import { describe, expect, it } from 'vitest';
import { ageEligibilityProblem, ageRatingCeiling } from './age-eligibility.js';
import { householdWordTiles } from './household-words.js';
import { PlatformServices } from './platform.js';

function profile(id: string, extra: Partial<HouseholdProfile> = {}): HouseholdProfile {
  return {
    id, name: id, nicknames: [], avatar: '🦊', kind: 'person', petSpecies: null, ageClassification: 'adult', pronouns: null, hobbies: [],
    personality: [], habits: [], favouriteSayings: [], runningJokes: [], customVocabulary: [], personalisationConsent: true,
    excludedTopics: [], privateNotes: '', createdAt: 1, updatedAt: 1, ...extra,
  };
}

const afterDark = { profileId: 'after-dark' as const, customTags: [] };
const unfiltered = { profileId: 'family-unfiltered' as const, customTags: [] };
const allAges = { profileId: 'all-ages' as const, customTags: [] };

describe('participant age eligibility', () => {
  const profiles = [profile('kid', { ageClassification: 'child' }), profile('teen', { ageClassification: 'teen' }), profile('adult'), profile('unknown', { ageClassification: 'unspecified' })];

  it('never needs adult links: guests and unspecified profiles can play After Dark', () => {
    expect(ageEligibilityProblem([{ householdProfileId: null }, { householdProfileId: 'unknown' }, { householdProfileId: 'adult' }], profiles, [afterDark])).toBeNull();
  });

  it('keeps a linked child on All Ages and a linked teen out of After Dark', () => {
    expect(ageRatingCeiling([{ householdProfileId: 'kid' }], profiles).ceiling).toBe('all-ages');
    expect(ageEligibilityProblem([{ householdProfileId: 'kid' }], profiles, [unfiltered])).toMatch(/child profile/);
    expect(ageEligibilityProblem([{ householdProfileId: 'kid' }], profiles, [allAges])).toBeNull();
    expect(ageEligibilityProblem([{ householdProfileId: 'teen' }], profiles, [unfiltered])).toBeNull();
    expect(ageEligibilityProblem([{ householdProfileId: 'teen' }], profiles, [afterDark])).toMatch(/teen profile/);
  });

  it('checks word bank ratings and custom profiles as well as prompts', () => {
    expect(ageEligibilityProblem([{ householdProfileId: 'kid' }], profiles, [allAges, unfiltered])).toMatch(/Family Unfiltered/);
    expect(ageEligibilityProblem([{ householdProfileId: 'teen' }], profiles, [{ profileId: 'custom', customTags: ['explicit-sexual'] }])).toMatch(/After Dark/);
  });
});

describe('household word tiles', () => {
  it('uses names, hobbies, habits, and pet species from consenting profiles only', () => {
    const tiles = householdWordTiles([
      profile('Andy', { hobbies: ['darts'], habits: ['snoring', 'leaves every single cupboard door open'], privateNotes: 'secret' }),
      profile('Tucker', { kind: 'pet', petSpecies: 'Golden Retriever' }),
      profile('Hidden', { personalisationConsent: false, hobbies: ['karaoke'] }),
    ]);
    expect(tiles).toEqual(['Andy', 'darts', 'snoring', 'Tucker', 'Golden Retriever']);
  });
});

describe('Word Mischief library seeding and review', () => {
  it('refreshes library text and metadata but keeps operator review and usage', () => {
    const platform = new PlatformServices(':memory:', '');
    try {
      const id = 'wm3-terrible-excuses-1';
      platform.db.prepare("UPDATE content_items SET payload_json = '{\"prompt\":\"old\"}', usage_count = 4, review_status = 'disabled' WHERE id = ?").run(id);
      (platform as unknown as { seedWordMischiefContent(): void }).seedWordMischiefContent();
      const item = getContentItem(platform.db, id)!;
      expect(item.payload.prompt).not.toBe('old');
      expect(item.payload).toMatchObject({ responseFormat: expect.any(String), editorialSource: 'editor-supplied', playtested: false });
      expect(item).toMatchObject({ usageCount: 4, reviewStatus: 'disabled' });
    } finally {
      platform.close();
    }
  });

  it('flags questionable user content without editing or deleting it', () => {
    const platform = new PlatformServices(':memory:', '');
    try {
      upsertCustomPrompt(platform.db, { id: 'mine-rude', template: 'Rate the bollocks bin.', contentRating: 'all-ages', tags: [], enabled: true });
      upsertCustomPrompt(platform.db, { id: 'mine-fine', template: 'Rate the biscuit tin.', contentRating: 'all-ages', tags: [], enabled: true });
      upsertVocabulary(platform.db, { id: 'v-rude', term: 'shite', meaning: '', householdProfileId: null });
      upsertVocabulary(platform.db, { id: 'v-arse', term: 'arse', meaning: '', householdProfileId: null });
      const review = platform.wordMischiefReview();
      expect(review.flaggedPrompts.map((entry) => entry.id)).toEqual(['mine-rude']);
      expect(review.flaggedPrompts[0]).toMatchObject({ issues: ['under-rated'], detectedRating: 'family-unfiltered', enabled: true });
      expect(review.flaggedVocabulary.map((entry) => entry.term).sort()).toEqual(['arse', 'shite']);
      expect(review.checkedPrompts).toBe(2);
      const stored = platform.db.prepare("SELECT template, enabled FROM custom_prompts WHERE id = 'mine-rude'").get() as { template: string; enabled: number };
      expect(stored).toEqual({ template: 'Rate the bollocks bin.', enabled: 1 });
    } finally {
      platform.close();
    }
  });
});

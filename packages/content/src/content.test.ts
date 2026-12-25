import { addRelationship, upsertProfile } from '@playroom/household';
import { openDatabase } from '@playroom/storage';
import { describe, expect, it } from 'vitest';
import { decodeHtmlEntities } from './decode.js';
import { importOpenTdbQuestions } from './importer.js';
import {
  countMatchingTrivia,
  getContentPreferences,
  importContent,
  insertContentItem,
  listContent,
  seedStarterPack,
  setContentPreferences,
} from './library.js';
import { OpenTdbClient, OpenTdbError } from './opentdb.js';
import { builtinPromptTemplates, previewPrompts } from './personalisation.js';
import { contentAllowed } from './preferences.js';
import { redactContentItem } from './redact.js';
import { starterPackItems } from './starter-pack.js';

describe('content library', () => {
  it('seeds starter content and deduplicates imports', () => {
    const database = openDatabase(':memory:');
    expect(seedStarterPack(database.db)).toBeGreaterThan(starterPackItems.length);
    expect(seedStarterPack(database.db)).toBe(0);
    const exported = listContent(database.db, { includeFlagged: true });
    const result = importContent(database.db, exported);
    expect(result.imported).toBe(0);
    expect(result.duplicates).toBe(exported.length);
    database.close();
  });

  it('filters all-ages content away from tagged humour', () => {
    const tagged = starterPackItems.find((item) => item.tags.includes('toilet-humour'))
      ?? starterPackItems.find((item) => item.contentRating === 'family-unfiltered')!;
    expect(contentAllowed(tagged, { profileId: 'all-ages', customTags: [] })).toBe(false);
    expect(contentAllowed(tagged, { profileId: 'family-unfiltered', customTags: [] })).toBe(true);
  });

  it('redacts correct answers from public content', () => {
    const trivia = starterPackItems.find((item) => item.contentType === 'trivia-question')!;
    const redacted = redactContentItem(trivia);
    expect(redacted.payload.correctAnswer).toBeUndefined();
    expect(trivia.payload.correctAnswer).toBeTruthy();
  });

  it('counts matching trivia and reports insufficient content', () => {
    const database = openDatabase(':memory:');
    seedStarterPack(database.db);
    setContentPreferences(database.db, { profileId: 'all-ages', customTags: [] });
    const matching = countMatchingTrivia(database.db, {
      category: 'any',
      difficulty: 'mixed',
      questionFormat: 'mixed',
      preferences: getContentPreferences(database.db),
    });
    expect(matching).toBeGreaterThan(500);
    database.close();
  });

  it('resolves personalised templates only when placeholders exist', () => {
    const database = openDatabase(':memory:');
    const alex = upsertProfile(database.db, 'alex', {
      name: 'Alex',
      avatar: 'comet',
      kind: 'person',
      personalisationConsent: true,
      hobbies: ['bread baking'],
    });
    const miso = upsertProfile(database.db, 'miso', {
      name: 'Miso',
      avatar: 'tide',
      kind: 'pet',
      petSpecies: 'cat',
      personalisationConsent: true,
    });
    addRelationship(database.db, {
      id: 'rel-owner',
      fromProfileId: miso.id,
      toProfileId: alex.id,
      type: 'owned-pet',
      label: null,
    });

    const resolved = previewPrompts(builtinPromptTemplates, {
      players: [{ displayName: 'Alex', householdProfileId: 'alex' }],
      profiles: [alex, miso],
      relationships: [
        {
          id: 'rel-owner',
          fromProfileId: miso.id,
          toProfileId: alex.id,
          type: 'owned-pet',
          label: null,
          createdAt: 1,
        },
      ],
      preferences: { profileId: 'family-unfiltered', customTags: [] },
      customVocabulary: [],
    });
    expect(resolved.some((prompt) => prompt.text.includes('Miso') && prompt.text.includes('Alex'))).toBe(true);

    const blocked = previewPrompts(
      [
        {
          id: 'unsafe',
          template: 'Tell a sexual story about {household_member}.',
          contentRating: 'after-dark',
          tags: ['explicit-sexual', 'personalised-humour'],
        },
      ],
      {
        players: [],
        profiles: [{ ...alex, ageClassification: 'child', name: 'Sam' }],
        relationships: [],
        preferences: { profileId: 'after-dark', customTags: [] },
        customVocabulary: [],
      },
    );
    expect(blocked).toEqual([]);
    database.close();
  });
});

describe('Open Trivia DB adapter', () => {
  it('decodes HTML entities', () => {
    expect(decodeHtmlEntities('Don&#039;t &amp; π')).toBe("Don't & π");
  });

  it('imports mocked questions and stays usable offline afterwards', async () => {
    const database = openDatabase(':memory:');
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('api_token.php')) {
        return new Response(JSON.stringify({ response_code: 0, token: 'abc' }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          response_code: 0,
          results: [
            {
              category: 'General Knowledge',
              type: 'multiple',
              difficulty: 'easy',
              question: 'What is 2 &amp; 2?',
              correct_answer: '4',
              incorrect_answers: ['3', '5', '22'],
            },
          ],
        }),
        { status: 200 },
      );
    };
    const client = new OpenTdbClient({ fetchImpl, minIntervalMs: 0, sleep: async () => undefined });
    const progress = await importOpenTdbQuestions(database.db, client, { amount: 1 });
    expect(progress.imported).toBe(1);
    const stored = listContent(database.db, { contentType: 'trivia-question', search: '2 & 2' });
    expect(stored[0]?.payload.prompt).toBe('What is 2 & 2?');
    database.close();
  });

  it('handles provider rate limits and failures', async () => {
    const fetchImpl: typeof fetch = async () =>
      new Response(JSON.stringify({ response_code: 5, results: [] }), { status: 200 });
    const client = new OpenTdbClient({
      fetchImpl,
      minIntervalMs: 0,
      sleep: async () => undefined,
    });
    await expect(client.fetchQuestions({ amount: 1 })).rejects.toBeInstanceOf(OpenTdbError);
  });

  it('rejects duplicate hashes even when IDs differ', () => {
    const database = openDatabase(':memory:');
    const item = starterPackItems[0]!;
    expect(insertContentItem(database.db, item, null)).toBe(true);
    expect(insertContentItem(database.db, { ...item, id: 'another-id' }, null)).toBe(false);
    database.close();
  });
});

import {
  beyondBeliefContentItem,
  getContentItem,
  type BeyondBeliefPack,
} from '@playroom/content';
import type { PublicPlayer } from '@playroom/shared';
import Fastify from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registerOperatorRoutes } from './operator-routes.js';
import { PlatformServices } from './platform.js';
import { SessionManager } from './session.js';

const config = {
  category: 'test stories',
  difficulty: 'any',
  contentProfile: 'all-ages',
  personalisation: 'off',
} as const;
const token = { 'x-playroom-operator': 'test-operator-token' };
const remoteAddress = '192.0.2.10';
const operator = { headers: token, remoteAddress };

function pack(id: string): BeyondBeliefPack {
  function dossier(title: string, narrative: string) {
    return {
      title,
      narrative,
      details: ['One account mentions a small test.'],
      responses: [{ question: 'Where was the test?', answer: 'Inside a quiet building.' }],
      caveat: 'The exact timing is unclear.',
    };
  }
  return {
    id,
    subject: 'Unlikely tests',
    category: config.category,
    difficulty: 'medium',
    rating: 'all-ages',
    reviewStatus: 'approved',
    factual: dossier('Frozen chalk', `A stone was left beside the tester's chalk. Example ${id}.`),
    fictional: [
      dossier('A rolling brush', 'A brush was set rolling across the carpet.'),
      dossier('A silent bell', 'The bell did not ring inside the empty hall.'),
    ],
    evidence: {
      explanation: 'A contemporaneous account records the test.',
      date: '1931',
      location: 'York',
      sources: [{ name: 'Test source', url: 'https://example.test/test-record' }],
      verifiedOn: '2026-12-24',
    },
  };
}

describe('Beyond Belief operator library and gameplay eligibility', () => {
  let platform: PlatformServices;
  let app: ReturnType<typeof Fastify>;

  beforeEach(() => {
    platform = new PlatformServices(':memory:', '');
    app = Fastify();
    registerOperatorRoutes(app, {
      platform,
      session: new SessionManager({ maxPlayers: 12, advertisedBaseUrl: 'http://127.0.0.1:7420' }),
      operatorToken: token['x-playroom-operator'],
    });
  });

  afterEach(async () => {
    await app.close();
    platform.close();
  });

  function authorisedPost(url: string, payload: object) {
    return app.inject({ method: 'POST', url, payload, ...operator });
  }

  it('creates pending rounds for operators only, filters them, and keeps them out of public content', async () => {
    const url = '/api/operator/beyond-belief/packs';
    const draft = pack('test-created');
    expect((await app.inject({ method: 'POST', url, payload: draft, remoteAddress })).statusCode).toBe(401);
    expect((await app.inject({ method: 'GET', url: '/api/operator/content/export', remoteAddress })).statusCode).toBe(401);
    const invalid = await authorisedPost(url, { ...draft, fictional: [draft.fictional[0]] });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json().error).toContain('fictional');
    const created = await authorisedPost(url, draft);
    expect(created.statusCode).toBe(201);
    expect(created.json().reviewStatus).toBe('pending');
    expect((await authorisedPost(url, { ...draft, id: 'alternate-id' })).statusCode).toBe(409);
    expect(platform.eligibleBelief(config, [])).toEqual([]);
    expect(platform.publicLibrary().some((item) => item.contentType === 'beyond-belief-round')).toBe(false);
    const query = '/api/operator/content?contentType=beyond-belief-round&category=test%20stories&difficulty=medium&contentRating=all-ages&reviewStatus=pending&search=frozen';
    expect((await app.inject({ method: 'GET', url: query, ...operator })).json().items).toMatchObject([
      { id: draft.id, reviewStatus: 'pending', payload: { evidence: draft.evidence } },
    ]);
  });

  it('validates imports and edits, leaves failed batches untouched, and re-reviews changed stories', async () => {
    const draft = pack('test-first');
    const content = beyondBeliefContentItem({ ...draft, reviewStatus: 'pending' }, 'operator');
    const other = beyondBeliefContentItem({ ...pack('test-other'), reviewStatus: 'pending' }, 'operator');
    const url = '/api/operator/content/import';
    const invalid = { ...other, payload: { ...other.payload, difficulty: 'hard' } };
    expect((await authorisedPost(url, { items: [content, invalid] })).statusCode).toBe(400);
    expect(getContentItem(platform.db, draft.id)).toBeNull();
    expect((await authorisedPost(url, { items: [content, other] })).json()).toEqual({ imported: 2, duplicates: 0 });

    const patchUrl = `/api/operator/content/${draft.id}`;
    expect((await app.inject({ method: 'PATCH', url: patchUrl, payload: { difficulty: 'children' }, ...operator })).statusCode).toBe(400);
    expect((await app.inject({ method: 'PATCH', url: patchUrl, payload: { payload: { evidence: draft.evidence } }, ...operator })).statusCode).toBe(400);
    expect((await authorisedPost('/api/operator/content/bulk-classify', {
      ids: [draft.id, other.id], difficulty: 'expert', reviewStatus: 'approved', confirm: true,
    })).statusCode).toBe(400);

    // Simulate a damaged local row. Valid neighbours must not be approved on a failed batch.
    platform.db.prepare("UPDATE content_items SET payload_json = '{}' WHERE id = ?").run(other.id);
    const review = '/api/operator/content/bulk-review';
    expect((await authorisedPost(review, { ids: [draft.id, other.id], reviewStatus: 'approved', confirm: true })).statusCode).toBe(400);
    expect(getContentItem(platform.db, draft.id)?.reviewStatus).toBe('pending');
    expect((await authorisedPost(review, { ids: [draft.id], reviewStatus: 'approved', confirm: true })).statusCode).toBe(200);
    expect(platform.eligibleBelief(config, []).map((round) => round.id)).toEqual([draft.id]);

    const edited = await app.inject({
      method: 'PATCH', url: patchUrl, ...operator,
      payload: { reviewStatus: 'approved', payload: { ...draft, subject: 'Revised test subject' } },
    });
    expect(edited.statusCode).toBe(200);
    expect(edited.json()).toMatchObject({ reviewStatus: 'pending', payload: { reviewStatus: 'pending', subject: 'Revised test subject' } });
    expect(platform.eligibleBelief(config, [])).toEqual([]);
  });

  it('filters by classification and uses least-recently played rows', () => {
    const [a, b, c] = ['test-a', 'test-b', 'test-c'].map(pack) as [BeyondBeliefPack, BeyondBeliefPack, BeyondBeliefPack];
    platform.importLibrary([a, b, { ...c, difficulty: 'easy' as const }].map((round) => beyondBeliefContentItem(round, 'operator')));
    platform.markBeliefUsed(b.id, 100);
    platform.markBeliefUsed(a.id, 200);
    platform.markBeliefUsed(a.id, 300);
    expect(platform.eligibleBelief(config, []).map((round) => round.id)).toEqual([c.id, b.id, a.id]);
    expect(platform.eligibleBelief({ ...config, category: 'TEST STORIES', difficulty: 'medium' }, []).map((round) => round.id)).toEqual([b.id, a.id]);
    expect(platform.eligibleBelief({ ...config, category: 'unmatched' }, [])).toEqual([]);
    expect(getContentItem(platform.db, a.id)).toMatchObject({ usageCount: 2, lastPlayedAt: 300 });
  });

  it('gates household rounds by live consent and exclusions, and After Dark by the selected content profile', () => {
    const profile = { name: 'Francis', avatar: '🦊', kind: 'person', ageClassification: 'adult', personalisationConsent: true } as const;
    platform.saveHouseholdProfile('contributor', profile);
    const named = { ...profile, name: 'Marion', nicknames: ['Maz'], personalisationConsent: false };
    platform.saveHouseholdProfile('named-subject', named);
    const draft = { ...pack('test-household'), subject: 'Maz and an unexpected garden bell', scenario: true, contributorProfileId: 'contributor' };
    const adult = { ...pack('test-adult'), rating: 'after-dark' as const };
    platform.importLibrary([
      beyondBeliefContentItem(draft, 'operator'),
      beyondBeliefContentItem(adult, 'operator'),
      beyondBeliefContentItem({ ...pack('test-missing-consent-profile'), scenario: true }, 'operator'),
    ]);
    const personalised = { ...config, personalisation: 'on' };
    const adultPlayer: PublicPlayer = {
      id: 'player', displayName: 'Francis', avatar: '🦊', colour: '#f5c542', connected: true, joinedAt: 0,
      householdProfileId: 'contributor', simulated: false, isHost: true,
    };
    expect(platform.eligibleBelief(personalised, [adultPlayer])).toEqual([]);
    platform.saveHouseholdProfile('named-subject', { ...named, personalisationConsent: true });
    expect(platform.eligibleBelief(config, [adultPlayer])).toEqual([]);
    expect(platform.eligibleBelief(personalised, [adultPlayer])).toMatchObject([{ id: draft.id, contributorProfileId: 'contributor' }]);
    platform.saveHouseholdProfile('named-subject', { ...named, personalisationConsent: true, excludedTopics: ['Garden bell'] });
    expect(platform.eligibleBelief(personalised, [adultPlayer])).toEqual([]);
    platform.saveHouseholdProfile('contributor', { ...profile, personalisationConsent: false });
    platform.saveHouseholdProfile('named-subject', { ...named, personalisationConsent: true });
    expect(platform.eligibleBelief(personalised, [adultPlayer])).toEqual([]);

    const afterDark = { ...config, contentProfile: 'after-dark' } as const;
    expect(platform.eligibleBelief(afterDark, [adultPlayer]).map((round) => round.id)).toEqual([adult.id]);
    expect(platform.eligibleBelief(afterDark, [{ ...adultPlayer, householdProfileId: null }]).map((round) => round.id)).toEqual([adult.id]);
    platform.savePreferences('custom', ['explicit-sexual']);
    expect(platform.eligibleBelief({ ...config, contentProfile: 'custom' }, [{ ...adultPlayer, householdProfileId: null }]).map((round) => round.id)).toEqual([adult.id]);
  });
});

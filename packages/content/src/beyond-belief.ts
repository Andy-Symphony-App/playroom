import { REVIEW_STATUSES } from '@playroom/shared';
import { isProtectedProfile, promptInvolvesProtectedSubject, type HouseholdProfile } from '@playroom/household';
import { z } from 'zod';
import { createDedupeHash } from './hash.js';
import type { ContentItem } from './schemas.js';

export const BEYOND_BELIEF_CONTENT_TYPE = 'beyond-belief-round';
export const beyondBeliefDifficultySchema = z.enum(['easy', 'medium', 'hard']);
export const beyondBeliefRatingSchema = z.enum(['all-ages', 'family-unfiltered', 'after-dark']);

const text = (max: number) => z.string().trim().min(1).max(max);
const storyText = (max: number) => text(max).refine(
  (value) => !/(?:https?:\/\/|www\.)/iu.test(value),
  'Links belong in reveal evidence, not in the story.',
);

const dossierSchema = z.strictObject({
  title: storyText(160),
  narrative: storyText(4_000),
  details: z.array(storyText(700)).min(1).max(16),
  responses: z.array(z.strictObject({ question: storyText(400), answer: storyText(1_000) })).min(1).max(16),
  caveat: storyText(1_000),
});

const evidenceSchema = z.strictObject({
  explanation: text(4_000),
  date: text(160),
  location: text(240),
  sources: z.array(z.strictObject({
    name: text(240),
    url: text(2_048).refine((value) => {
      if (!/^https?:\/\//iu.test(value)) return false;
      try {
        const url = new URL(value);
        return Boolean(url.hostname) && !url.username && !url.password;
      } catch {
        return false;
      }
    }, 'Enter an HTTP or HTTPS source URL without credentials.'),
  })).max(16),
  verifiedOn: z.iso.date(),
});

const rawBeyondBeliefPackSchema = z.strictObject({
  id: text(120),
  subject: storyText(200),
  category: storyText(80),
  difficulty: beyondBeliefDifficultySchema,
  rating: beyondBeliefRatingSchema,
  reviewStatus: z.enum(REVIEW_STATUSES),
  factual: dossierSchema,
  fictional: z.tuple([dossierSchema, dossierSchema]),
  evidence: evidenceSchema,
  scenario: z.boolean().optional(),
  contributorProfileId: text(120).optional(),
}).superRefine((pack, context) => {
  const dossiers = [pack.factual, ...pack.fictional];
  for (const key of ['title', 'narrative'] as const) {
    if (new Set(dossiers.map((dossier) => normalise(dossier[key]))).size !== dossiers.length) {
      context.addIssue({ code: 'custom', path: ['fictional'], message: `Each dossier needs a distinct ${key}.` });
    }
  }
  if (!pack.contributorProfileId && pack.evidence.sources.length === 0) {
    context.addIssue({ code: 'custom', path: ['evidence', 'sources'], message: 'A non-household story needs a source.' });
  }
});

export type BeyondBeliefPack = Omit<z.infer<typeof rawBeyondBeliefPackSchema>, 'scenario' | 'contributorProfileId'> & {
  scenario?: boolean;
  contributorProfileId?: string;
};

export const beyondBeliefPackSchema = rawBeyondBeliefPackSchema.transform(
  ({ scenario, contributorProfileId, ...pack }): BeyondBeliefPack => ({
    ...pack,
    ...(scenario === undefined ? {} : { scenario }),
    ...(contributorProfileId === undefined ? {} : { contributorProfileId }),
  }),
);

export function beyondBeliefRowFields(item: ContentItem) {
  return {
    id: item.id,
    category: item.category,
    difficulty: item.difficulty,
    rating: item.contentRating,
    reviewStatus: item.reviewStatus,
  };
}

export function beyondBeliefStoryFields(pack: Record<string, unknown>) {
  const { id: _id, category: _category, difficulty: _difficulty, rating: _rating, reviewStatus: _reviewStatus, ...story } = pack;
  return story;
}

export function beyondBeliefDedupeHash(pack: BeyondBeliefPack): string {
  return createDedupeHash([BEYOND_BELIEF_CONTENT_TYPE, normalise(pack.factual.narrative)]);
}

export function beyondBeliefContentItem(pack: BeyondBeliefPack, provenance: 'playroom' | 'operator'): ContentItem {
  return {
    id: pack.id,
    contentType: BEYOND_BELIEF_CONTENT_TYPE,
    category: pack.category,
    difficulty: pack.difficulty,
    language: 'en',
    regionalRelevance: null,
    contentRating: pack.rating,
    tags: [],
    provider: provenance,
    attribution: provenance === 'playroom' ? 'Playroom Beyond Belief' : 'Operator-authored Beyond Belief',
    license: provenance === 'playroom' ? 'Playroom original' : 'Operator-provided',
    enabled: pack.reviewStatus !== 'disabled',
    flagged: pack.reviewStatus === 'flagged',
    usageCount: 0,
    lastPlayedAt: null,
    dedupeHash: beyondBeliefDedupeHash(pack),
    reviewStatus: pack.reviewStatus,
    quizTags: [],
    payload: pack,
  };
}

function normalise(value: string): string {
  return value.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu, ' ');
}

function mentions(text: string, value: string): boolean {
  const needle = normalise(value);
  if (!needle) return false;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, 'u').test(text);
}

export function beyondBeliefAllowedForHousehold(
  pack: BeyondBeliefPack,
  profiles: HouseholdProfile[],
  personalisation: string,
): boolean {
  const household = pack.scenario || pack.contributorProfileId !== undefined;
  if (household && (
    personalisation !== 'on' ||
    !profiles.some((profile) => profile.id === pack.contributorProfileId && profile.personalisationConsent)
  )) return false;

  const text = normalise([
    pack.subject,
    pack.category,
    ...[pack.factual, ...pack.fictional].flatMap((dossier) => [
      dossier.title, dossier.narrative, ...dossier.details, dossier.caveat,
      ...dossier.responses.flatMap(({ question, answer }) => [question, answer]),
    ]),
    pack.evidence.explanation,
    pack.evidence.date,
    pack.evidence.location,
    ...pack.evidence.sources.flatMap(({ name, url }) => [name, url]),
  ].join(' '));
  if (profiles.some((profile) => profile.excludedTopics.some((topic) => {
    const excluded = normalise(topic);
    return excluded !== '' && text.includes(excluded);
  }))) return false;

  if (!household) return promptInvolvesProtectedSubject(profiles, text) === false;

  // Household rounds can reference other people besides the declared contributor.
  // Use only profile identities and consent, never private notes or generated claims.
  const subjects = profiles.filter((profile) =>
    profile.id === pack.contributorProfileId || [profile.name, ...profile.nicknames].some((name) => mentions(text, name)),
  );
  if (subjects.some((profile) => !profile.personalisationConsent)) return false;
  if (subjects.some(isProtectedProfile) && pack.rating !== 'all-ages') return false;
  return !promptInvolvesProtectedSubject(
    subjects.flatMap((profile) => [...new Set([profile.name, ...profile.nicknames])]
      .filter((name) => name.trim())
      .map((name) => ({ ...profile, name: normalise(name) }))),
    text,
  ) && !(subjects.some(isProtectedProfile) && /\b(?:sex|sexual\w*|intimate|nud[ei]\w*|explicit)\b/u.test(text));
}

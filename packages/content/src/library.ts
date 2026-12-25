import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import type { ContentTag, ContentType, QuizDifficulty, ReviewStatus } from '@playroom/shared';
import {
  BEYOND_BELIEF_CONTENT_TYPE,
  beyondBeliefContentItem,
  beyondBeliefPackSchema,
  beyondBeliefRowFields,
  beyondBeliefStoryFields,
} from './beyond-belief.js';
import { BEYOND_BELIEF_SEED } from './beyond-belief-seed.js';
import { contentAllowed, type ContentPreferences } from './preferences.js';
import type { ContentItem } from './schemas.js';
import { starterPackItems } from './starter-pack.js';
import { playroomQuizItems } from './quiz-bank.js';
import { validateContentItem } from './validate.js';

export interface ContentQuery {
  contentType?: ContentType | undefined;
  category?: string | undefined;
  difficulty?: QuizDifficulty | undefined;
  reviewStatus?: ReviewStatus | undefined;
  contentRating?: ContentItem['contentRating'] | undefined;
  search?: string | undefined;
  enabledOnly?: boolean | undefined;
  includeFlagged?: boolean | undefined;
  approvedOnly?: boolean | undefined;
  preferences?: ContentPreferences | undefined;
}

export interface TriviaMatchQuery {
  category?: string | undefined;
  difficulty?: string | undefined;
  questionFormat?: string | undefined;
  packId?: string | undefined;
  preferences: ContentPreferences;
}

function parseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function mapItem(row: Record<string, unknown>): ContentItem {
  const reviewStatus = row.review_status ? (String(row.review_status) as ReviewStatus) : 'approved';
  const item: ContentItem = {
    id: String(row.id),
    contentType: row.content_type as ContentItem['contentType'],
    category: String(row.category),
    difficulty: row.difficulty ? (String(row.difficulty) as ContentItem['difficulty']) : null,
    language: String(row.language),
    regionalRelevance: row.regional_relevance ? String(row.regional_relevance) : null,
    contentRating: row.content_rating as ContentItem['contentRating'],
    tags: parseJson<ContentTag[]>(String(row.tags_json), []),
    provider: String(row.provider),
    attribution: String(row.attribution),
    license: String(row.license),
    enabled: Boolean(row.enabled),
    flagged: Boolean(row.flagged),
    usageCount: Number(row.usage_count),
    lastPlayedAt: row.last_played_at == null ? null : Number(row.last_played_at),
    dedupeHash: String(row.dedupe_hash),
    payload: parseJson<Record<string, unknown>>(String(row.payload_json), {}),
    reviewStatus,
    quizTags: parseJson<string[]>(String(row.quiz_tags_json ?? '[]'), []),
  };
  if (item.contentType === BEYOND_BELIEF_CONTENT_TYPE) {
    item.payload = { ...item.payload, ...beyondBeliefRowFields(item) };
  }
  return item;
}

function storedPayload(item: ContentItem): string {
  return JSON.stringify(item.contentType === BEYOND_BELIEF_CONTENT_TYPE ? beyondBeliefStoryFields(item.payload) : item.payload);
}

function ensurePack(db: DatabaseSync, id: string, name: string, description: string, now: number): void {
  const existing = db.prepare('SELECT id FROM content_packs WHERE id = ?').get(id);
  if (!existing) {
    db.prepare(
      `INSERT INTO content_packs (id, name, description, provider, license, attribution, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, name, description, 'playroom', 'Playroom original', name, now);
  }
}

export function seedStarterPack(db: DatabaseSync, now = Date.now()): number {
  ensurePack(db, 'starter-pack', 'Playroom original starter pack', 'Small offline pack for development and testing.', now);
  ensurePack(
    db,
    'playroom-quiz',
    'Playroom original quiz library',
    'Reviewed original Shake It! questions for offline family quizzes.',
    now,
  );

  let inserted = 0;
  for (const item of starterPackItems) {
    if (insertContentItem(db, item, 'starter-pack', now)) {
      inserted += 1;
    } else {
      upgradeLegacyStarterTrivia(db, item, now);
    }
  }
  for (const item of playroomQuizItems) {
    if (insertContentItem(db, item, 'playroom-quiz', now)) {
      inserted += 1;
    }
  }
  return inserted;
}

const BEYOND_BELIEF_SEED_PACK_ID = 'playroom-beyond-belief';

export function seedBeyondBelief(db: DatabaseSync, now = Date.now()): number {
  return withContentTransaction(db, () => {
    ensurePack(db, BEYOND_BELIEF_SEED_PACK_ID, 'Playroom Beyond Belief', 'Original dossiers and factual evidence for offline play.', now);
    let inserted = 0;
    for (const raw of BEYOND_BELIEF_SEED) {
      const pack = beyondBeliefPackSchema.parse(raw);
      if (insertContentItem(db, beyondBeliefContentItem(pack, 'playroom'), BEYOND_BELIEF_SEED_PACK_ID, now)) inserted++;
    }
    return inserted;
  });
}

function upgradeLegacyStarterTrivia(db: DatabaseSync, item: ContentItem, now: number): void {
  if (item.provider !== 'playroom' || item.contentType !== 'trivia-question') return;
  db.prepare(
    `UPDATE content_items SET
      category = ?, difficulty = ?, regional_relevance = ?, content_rating = ?, tags_json = ?,
      quiz_tags_json = ?, payload_json = ?,
      dedupe_hash = CASE WHEN EXISTS (SELECT 1 FROM content_items AS other WHERE other.dedupe_hash = ? AND other.id <> content_items.id) THEN dedupe_hash ELSE ? END,
      updated_at = ?
     WHERE id = ? AND provider = 'playroom' AND category = 'Playroom Originals'`,
  ).run(
    item.category,
    item.difficulty,
    item.regionalRelevance,
    item.contentRating,
    JSON.stringify(item.tags),
    JSON.stringify(item.quizTags),
    JSON.stringify(item.payload),
    item.dedupeHash,
    item.dedupeHash,
    now,
    item.id,
  );
}

export function insertContentItem(
  db: DatabaseSync,
  item: ContentItem,
  packId: string | null,
  now = Date.now(),
): boolean {
  const valid = validateContentItem(item);
  const duplicate = db.prepare('SELECT id FROM content_items WHERE dedupe_hash = ? OR id = ?').get(valid.dedupeHash, valid.id);
  if (duplicate) {
    return false;
  }
  db.prepare(
    `INSERT INTO content_items (
      id, pack_id, content_type, category, difficulty, language, regional_relevance, content_rating,
      tags_json, provider, attribution, license, enabled, flagged, usage_count, last_played_at,
      dedupe_hash, payload_json, created_at, updated_at, review_status, quiz_tags_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    valid.id,
    packId,
    valid.contentType,
    valid.category,
    valid.difficulty,
    valid.language,
    valid.regionalRelevance,
    valid.contentRating,
    JSON.stringify(valid.tags),
    valid.provider,
    valid.attribution,
    valid.license,
    valid.enabled ? 1 : 0,
    valid.flagged ? 1 : 0,
    valid.usageCount,
    valid.lastPlayedAt,
    valid.dedupeHash,
    storedPayload(valid),
    now,
    now,
    valid.reviewStatus,
    JSON.stringify(valid.quizTags),
  );
  return true;
}

export function listContent(db: DatabaseSync, query: ContentQuery = {}): ContentItem[] {
  const rows = query.contentType
    ? db.prepare('SELECT * FROM content_items WHERE content_type = ? ORDER BY category, id').all(query.contentType)
    : db.prepare('SELECT * FROM content_items ORDER BY category, id').all();
  return rows
    .map(mapItem)
    .filter((item) => {
      if (query.category && query.category !== 'any' && item.category !== query.category) {
        return false;
      }
      if (query.difficulty && item.difficulty !== query.difficulty) {
        return false;
      }
      if (query.reviewStatus && item.reviewStatus !== query.reviewStatus) {
        return false;
      }
      if (query.contentRating && item.contentRating !== query.contentRating) {
        return false;
      }
      if (query.enabledOnly && !item.enabled) {
        return false;
      }
      if (query.approvedOnly && item.reviewStatus !== 'approved') {
        return false;
      }
      if (!query.includeFlagged && item.flagged) {
        return false;
      }
      if (query.search) {
        const haystack = `${item.category} ${item.quizTags.join(' ')} ${JSON.stringify(item.payload)}`.toLowerCase();
        if (!haystack.includes(query.search.toLowerCase())) {
          return false;
        }
      }
      if (query.preferences && !contentAllowed(item, query.preferences)) {
        return false;
      }
      return true;
    });
}

export function getContentItem(db: DatabaseSync, id: string): ContentItem | null {
  const row = db.prepare('SELECT * FROM content_items WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? mapItem(row) : null;
}

export function updateContentFlags(
  db: DatabaseSync,
  id: string,
  flags: { enabled?: boolean; flagged?: boolean; reviewStatus?: ReviewStatus },
  now = Date.now(),
): ContentItem | null {
  const existing = getContentItem(db, id);
  if (!existing) {
    return null;
  }
  if (existing.contentType === BEYOND_BELIEF_CONTENT_TYPE) {
    return updateContentItem(db, id, flags, now);
  }
  const enabled = flags.enabled === undefined ? existing.enabled : flags.enabled;
  const flagged = flags.flagged === undefined ? existing.flagged : flags.flagged;
  const reviewStatus = flags.reviewStatus ?? (flagged ? 'flagged' : existing.reviewStatus);
  db.prepare(
    `UPDATE content_items SET enabled = ?, flagged = ?, review_status = ?, updated_at = ? WHERE id = ?`,
  ).run(enabled ? 1 : 0, flagged ? 1 : 0, reviewStatus, now, id);
  return getContentItem(db, id);
}

export type ContentPatch = Partial<Pick<ContentItem, 'category' | 'difficulty' | 'contentRating' | 'reviewStatus' | 'enabled' | 'flagged' | 'quizTags'>> & {
  payload?: Record<string, unknown>;
};

function applyBeyondBeliefPatch(existing: ContentItem, patch: ContentPatch): ContentItem {
  const requestedStatus = patch.reviewStatus ?? (patch.flagged === true ? 'flagged' : existing.reviewStatus);
  const next = {
    ...existing,
    ...(patch.reviewStatus ? { enabled: requestedStatus !== 'disabled', flagged: requestedStatus === 'flagged' } : {}),
    ...patch,
    reviewStatus: requestedStatus,
  };
  // Validate the full editor round and its row metadata before using its story fields.
  const story = beyondBeliefStoryFields(patch.payload ? validateContentItem(next).payload : existing.payload);
  const previous = beyondBeliefPackSchema.safeParse(existing.payload);
  const changedStory = !previous.success || JSON.stringify(story) !== JSON.stringify(beyondBeliefStoryFields(previous.data));
  if (requestedStatus === 'approved' && (changedStory || next.contentRating !== existing.contentRating)) {
    next.reviewStatus = 'pending';
  }
  return { ...next, payload: { ...story, ...beyondBeliefRowFields(next) } };
}

export function updateContentItem(
  db: DatabaseSync,
  id: string,
  patch: ContentPatch,
  now = Date.now(),
): ContentItem | null {
  const existing = getContentItem(db, id);
  if (!existing) {
    return null;
  }
  const next = validateContentItem(existing.contentType === BEYOND_BELIEF_CONTENT_TYPE
    ? applyBeyondBeliefPatch(existing, patch)
    : { ...existing, ...patch });
  if (db.prepare('SELECT id FROM content_items WHERE dedupe_hash = ? AND id <> ?').get(next.dedupeHash, id)) {
    throw new z.ZodError([{ code: 'custom', path: ['payload'], message: 'A story with the same factual narrative already exists.' }]);
  }
  db.prepare(
    `UPDATE content_items SET category = ?, difficulty = ?, content_rating = ?, review_status = ?, enabled = ?, flagged = ?,
      quiz_tags_json = ?, payload_json = ?, dedupe_hash = ?, updated_at = ? WHERE id = ?`,
  ).run(
    next.category,
    next.difficulty,
    next.contentRating,
    next.reviewStatus,
    next.enabled ? 1 : 0,
    next.flagged ? 1 : 0,
    JSON.stringify(next.quizTags),
    storedPayload(next),
    next.dedupeHash,
    now,
    id,
  );
  return getContentItem(db, id);
}

export function markContentUsed(db: DatabaseSync, id: string, now = Date.now(), contentType: ContentType | null = null): void {
  db.prepare(
    `UPDATE content_items SET usage_count = usage_count + 1, last_played_at = ?, updated_at = ?
     WHERE id = ? AND (? IS NULL OR content_type = ?)`,
  ).run(now, now, id, contentType, contentType);
}

export function listCategories(db: DatabaseSync): string[] {
  return (db.prepare('SELECT DISTINCT category FROM content_items ORDER BY category').all() as Array<{ category: string }>).map(
    (row) => row.category,
  );
}

export function countMatchingTrivia(db: DatabaseSync, query: TriviaMatchQuery): number {
  return listPlayableTrivia(db, query).length;
}

export function listPlayableTrivia(db: DatabaseSync, query: TriviaMatchQuery): ContentItem[] {
  const difficulty =
    query.difficulty === 'mixed' || query.difficulty === 'family' || !query.difficulty
      ? undefined
      : (query.difficulty as QuizDifficulty);
  return listContent(db, {
    contentType: 'trivia-question',
    category: query.category,
    difficulty,
    enabledOnly: true,
    approvedOnly: true,
    preferences: query.preferences,
  }).filter((item) => {
    if (!query.questionFormat || query.questionFormat === 'mixed') {
      return true;
    }
    return item.payload.format === query.questionFormat;
  });
}

export function exportContent(db: DatabaseSync): { exportedAt: number; items: ContentItem[] } {
  return {
    exportedAt: Date.now(),
    items: listContent(db, { includeFlagged: true }),
  };
}

export function withContentTransaction<T>(db: DatabaseSync, action: () => T): T {
  db.exec('SAVEPOINT playroom_content_write');
  try {
    const result = action();
    db.exec('RELEASE playroom_content_write');
    return result;
  } catch (error) {
    db.exec('ROLLBACK TO playroom_content_write; RELEASE playroom_content_write');
    throw error;
  }
}

export function importContent(db: DatabaseSync, items: unknown[], packId = 'imported-pack'): {
  imported: number;
  duplicates: number;
} {
  const valid = items.map(validateContentItem);
  return withContentTransaction(db, () => {
    const existingPack = db.prepare('SELECT id FROM content_packs WHERE id = ?').get(packId);
    if (!existingPack) {
      db.prepare(
        `INSERT INTO content_packs (id, name, description, provider, license, attribution, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(packId, 'Imported pack', 'Imported content pack', 'import', 'mixed', 'Imported by operator', Date.now());
    }

    let imported = 0;
    let duplicates = 0;
    for (const item of valid) {
      if (insertContentItem(db, item, packId)) {
        imported += 1;
      } else {
        duplicates += 1;
      }
    }
    return { imported, duplicates };
  });
}

export function getContentPreferences(db: DatabaseSync): ContentPreferences {
  const row = db.prepare('SELECT profile_id, custom_tags_json FROM content_preferences WHERE id = ?').get('default') as
    | { profile_id: ContentPreferences['profileId']; custom_tags_json: string }
    | undefined;
  if (!row) {
    db.prepare(
      `INSERT INTO content_preferences (id, profile_id, custom_tags_json, updated_at) VALUES (?, ?, ?, ?)`,
    ).run('default', 'all-ages', '[]', Date.now());
    return { profileId: 'all-ages', customTags: [] };
  }
  return {
    profileId: row.profile_id,
    customTags: parseJson(row.custom_tags_json, []),
  };
}

export function setContentPreferences(db: DatabaseSync, preferences: ContentPreferences): ContentPreferences {
  db.prepare(
    `INSERT INTO content_preferences (id, profile_id, custom_tags_json, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       profile_id = excluded.profile_id,
       custom_tags_json = excluded.custom_tags_json,
       updated_at = excluded.updated_at`,
  ).run('default', preferences.profileId, JSON.stringify(preferences.customTags), Date.now());
  return getContentPreferences(db);
}

import type { DatabaseSync } from 'node:sqlite';
import type { ContentTag } from '@playroom/shared';

export interface CustomVocabularyEntry {
  id: string;
  term: string;
  meaning: string;
  householdProfileId: string | null;
  createdAt: number;
}

export interface CustomPrompt {
  id: string;
  template: string;
  contentRating: 'all-ages' | 'family-unfiltered' | 'after-dark';
  tags: ContentTag[];
  enabled: boolean;
  createdAt: number;
}

export function listVocabulary(db: DatabaseSync): CustomVocabularyEntry[] {
  return (db.prepare('SELECT * FROM custom_vocabulary ORDER BY term').all() as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    term: String(row.term),
    meaning: String(row.meaning),
    householdProfileId: row.household_profile_id ? String(row.household_profile_id) : null,
    createdAt: Number(row.created_at),
  }));
}

export function upsertVocabulary(
  db: DatabaseSync,
  entry: Omit<CustomVocabularyEntry, 'createdAt'> & { createdAt?: number },
): CustomVocabularyEntry {
  db.prepare(
    `INSERT INTO custom_vocabulary (id, term, meaning, household_profile_id, created_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       term = excluded.term,
       meaning = excluded.meaning,
       household_profile_id = excluded.household_profile_id`,
  ).run(entry.id, entry.term, entry.meaning, entry.householdProfileId, entry.createdAt ?? Date.now());
  return listVocabulary(db).find((item) => item.id === entry.id)!;
}

export function deleteVocabulary(db: DatabaseSync, id: string): void {
  db.prepare('DELETE FROM custom_vocabulary WHERE id = ?').run(id);
}

export function listCustomPrompts(db: DatabaseSync): CustomPrompt[] {
  return (db.prepare('SELECT * FROM custom_prompts ORDER BY created_at').all() as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    template: String(row.template),
    contentRating: row.content_rating as CustomPrompt['contentRating'],
    tags: JSON.parse(String(row.tags_json)) as ContentTag[],
    enabled: Boolean(row.enabled),
    createdAt: Number(row.created_at),
  }));
}

export function upsertCustomPrompt(
  db: DatabaseSync,
  prompt: Omit<CustomPrompt, 'createdAt'> & { createdAt?: number },
): CustomPrompt {
  db.prepare(
    `INSERT INTO custom_prompts (id, template, content_rating, tags_json, enabled, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       template = excluded.template,
       content_rating = excluded.content_rating,
       tags_json = excluded.tags_json,
       enabled = excluded.enabled`,
  ).run(
    prompt.id,
    prompt.template,
    prompt.contentRating,
    JSON.stringify(prompt.tags),
    prompt.enabled ? 1 : 0,
    prompt.createdAt ?? Date.now(),
  );
  return listCustomPrompts(db).find((item) => item.id === prompt.id)!;
}

export function deleteCustomPrompt(db: DatabaseSync, id: string): void {
  db.prepare('DELETE FROM custom_prompts WHERE id = ?').run(id);
}

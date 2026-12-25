import type { DatabaseSync } from 'node:sqlite';
import { insertContentItem } from './library.js';
import { mapOpenTdbQuestion, OpenTdbClient, OpenTdbError, type OpenTdbQuestion } from './opentdb.js';

export interface ImportProgress {
  status: 'idle' | 'running' | 'completed' | 'failed';
  requested: number;
  imported: number;
  duplicates: number;
  message: string | null;
}

export interface OpenTdbImportRequest {
  amount: number;
  category?: number | undefined;
  difficulty?: 'easy' | 'medium' | 'hard' | undefined;
  type?: 'multiple' | 'boolean' | undefined;
}

function readProviderToken(db: DatabaseSync): string | null {
  const row = db.prepare('SELECT token FROM provider_state WHERE provider = ?').get('opentdb') as
    | { token: string | null }
    | undefined;
  return row?.token ?? null;
}

function writeProviderState(db: DatabaseSync, token: string | null): void {
  db.prepare(
    `INSERT INTO provider_state (provider, token, last_request_at, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(provider) DO UPDATE SET
       token = excluded.token,
       last_request_at = excluded.last_request_at,
       updated_at = excluded.updated_at`,
  ).run('opentdb', token, Date.now(), Date.now());
}

export async function importOpenTdbQuestions(
  db: DatabaseSync,
  client: OpenTdbClient,
  request: OpenTdbImportRequest,
  onProgress?: (progress: ImportProgress) => void,
): Promise<ImportProgress> {
  const progress: ImportProgress = {
    status: 'running',
    requested: request.amount,
    imported: 0,
    duplicates: 0,
    message: null,
  };
  onProgress?.(progress);

  try {
    let token = readProviderToken(db);
    if (!token) {
      token = await client.requestToken();
      writeProviderState(db, token);
    }

    const remaining = Math.min(Math.max(request.amount, 1), 50);
    const questions: OpenTdbQuestion[] = await client.fetchQuestions({
      amount: remaining,
      category: request.category,
      difficulty: request.difficulty,
      type: request.type,
      token,
    });

    const packId = 'opentdb-import';
    const existingPack = db.prepare('SELECT id FROM content_packs WHERE id = ?').get(packId);
    if (!existingPack) {
      db.prepare(
        `INSERT INTO content_packs (id, name, description, provider, license, attribution, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        packId,
        'Open Trivia DB import',
        'Questions imported from Open Trivia DB for offline play.',
        'opentdb',
        'CC BY-SA 4.0',
        'Open Trivia DB (https://opentdb.com)',
        Date.now(),
      );
    }

    for (const [index, question] of questions.entries()) {
      const item = mapOpenTdbQuestion(question, `opentdb-${Date.now()}-${index}`);
      if (insertContentItem(db, item, packId)) {
        progress.imported += 1;
      } else {
        progress.duplicates += 1;
      }
    }

    progress.status = 'completed';
    progress.message = `Imported ${progress.imported} questions. ${progress.duplicates} duplicates skipped.`;
    onProgress?.(progress);
    return progress;
  } catch (error) {
    progress.status = 'failed';
    progress.message = error instanceof OpenTdbError ? error.message : 'Open Trivia DB import failed.';
    onProgress?.(progress);
    throw error;
  }
}

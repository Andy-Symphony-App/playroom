import type { DatabaseSync } from 'node:sqlite';

export interface QuestionHistoryRecord {
  questionId: string;
  lastPlayedAt: number | null;
  playCount: number;
  lastPack: string | null;
  correctCount: number;
  incorrectCount: number;
  difficultyFeedback: string | null;
  flaggedIssues: string[];
}

export interface ContentFeedbackRecord {
  id: string;
  contentId: string;
  reason: string;
  note: string;
  createdAt: number;
  reviewed: boolean;
}

function parseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function getQuestionHistory(db: DatabaseSync, questionId: string): QuestionHistoryRecord | null {
  const row = db.prepare('SELECT * FROM question_history WHERE question_id = ?').get(questionId) as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    return null;
  }
  return {
    questionId: String(row.question_id),
    lastPlayedAt: row.last_played_at == null ? null : Number(row.last_played_at),
    playCount: Number(row.play_count),
    lastPack: row.last_pack ? String(row.last_pack) : null,
    correctCount: Number(row.correct_count),
    incorrectCount: Number(row.incorrect_count),
    difficultyFeedback: row.difficulty_feedback ? String(row.difficulty_feedback) : null,
    flaggedIssues: parseJson<string[]>(String(row.flagged_issues_json ?? '[]'), []),
  };
}

export function listQuestionHistory(db: DatabaseSync): QuestionHistoryRecord[] {
  return (db.prepare('SELECT question_id FROM question_history').all() as Array<{ question_id: string }>)
    .map((row) => getQuestionHistory(db, row.question_id))
    .filter((entry): entry is QuestionHistoryRecord => entry !== null);
}

export function recordQuestionPlayed(
  db: DatabaseSync,
  questionId: string,
  packId: string | null,
  now = Date.now(),
): void {
  db.prepare(
    `INSERT INTO question_history (
      question_id, last_played_at, play_count, last_pack, correct_count, incorrect_count, difficulty_feedback, flagged_issues_json
    ) VALUES (?, ?, 1, ?, 0, 0, NULL, '[]')
    ON CONFLICT(question_id) DO UPDATE SET
      last_played_at = excluded.last_played_at,
      play_count = question_history.play_count + 1,
      last_pack = excluded.last_pack`,
  ).run(questionId, now, packId);
}

export function recordQuestionOutcome(db: DatabaseSync, questionId: string, correct: boolean): void {
  db.prepare(
    `INSERT INTO question_history (
      question_id, last_played_at, play_count, last_pack, correct_count, incorrect_count, difficulty_feedback, flagged_issues_json
    ) VALUES (?, NULL, 0, NULL, ?, ?, NULL, '[]')
    ON CONFLICT(question_id) DO UPDATE SET
      correct_count = question_history.correct_count + excluded.correct_count,
      incorrect_count = question_history.incorrect_count + excluded.incorrect_count`,
  ).run(questionId, correct ? 1 : 0, correct ? 0 : 1);
}

export function recordContentFeedback(
  db: DatabaseSync,
  input: { id: string; contentId: string; reason: string; note?: string | undefined; now?: number },
): ContentFeedbackRecord {
  const now = input.now ?? Date.now();
  db.prepare(
    `INSERT INTO content_feedback (id, content_id, reason, note, created_at, reviewed)
     VALUES (?, ?, ?, ?, ?, 0)`,
  ).run(input.id, input.contentId, input.reason, input.note ?? '', now);
  db.prepare(`UPDATE content_items SET flagged = 1, review_status = 'flagged', updated_at = ? WHERE id = ?`).run(
    now,
    input.contentId,
  );
  return {
    id: input.id,
    contentId: input.contentId,
    reason: input.reason,
    note: input.note ?? '',
    createdAt: now,
    reviewed: false,
  };
}

export function listContentFeedback(db: DatabaseSync, pendingOnly = false): ContentFeedbackRecord[] {
  const sql = pendingOnly
    ? 'SELECT * FROM content_feedback WHERE reviewed = 0 ORDER BY created_at DESC'
    : 'SELECT * FROM content_feedback ORDER BY created_at DESC';
  return (db.prepare(sql).all() as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    contentId: String(row.content_id),
    reason: String(row.reason),
    note: String(row.note ?? ''),
    createdAt: Number(row.created_at),
    reviewed: Boolean(row.reviewed),
  }));
}

export function markFeedbackReviewed(db: DatabaseSync, id: string): void {
  db.prepare('UPDATE content_feedback SET reviewed = 1 WHERE id = ?').run(id);
}

export function recordReservationLog(
  db: DatabaseSync,
  input: { id: string; packId: string | null; requested: unknown; actual: unknown; now?: number },
): void {
  db.prepare(
    `INSERT INTO quiz_reservation_log (id, created_at, pack_id, requested_json, actual_json)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(input.id, input.now ?? Date.now(), input.packId, JSON.stringify(input.requested), JSON.stringify(input.actual));
}

export function latestReservationLog(db: DatabaseSync): { requested: unknown; actual: unknown; packId: string | null } | null {
  const row = db.prepare('SELECT * FROM quiz_reservation_log ORDER BY created_at DESC LIMIT 1').get() as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    return null;
  }
  return {
    packId: row.pack_id ? String(row.pack_id) : null,
    requested: parseJson(String(row.requested_json), {}),
    actual: parseJson(String(row.actual_json), {}),
  };
}

import type { DatabaseSync } from 'node:sqlite';

export interface PersonalBestRecord {
  identityKey: string;
  questionCount: number;
  scoringKey: string;
  score: number;
  accuracy: number;
  averageReactionMs: number | null;
  correctCount: number;
  playedAt: number;
}

export function readPersonalBest(
  db: DatabaseSync,
  identityKey: string,
  questionCount: number,
  scoringKey: string,
): PersonalBestRecord | null {
  const row = db
    .prepare(
      `SELECT identity_key, question_count, scoring_key, score, accuracy, average_reaction_ms, correct_count, played_at
       FROM shake_it_personal_bests
       WHERE identity_key = ? AND question_count = ? AND scoring_key = ?`,
    )
    .get(identityKey, questionCount, scoringKey) as
    | {
        identity_key: string;
        question_count: number;
        scoring_key: string;
        score: number;
        accuracy: number;
        average_reaction_ms: number | null;
        correct_count: number;
        played_at: number;
      }
    | undefined;
  if (!row) {
    return null;
  }
  return {
    identityKey: row.identity_key,
    questionCount: row.question_count,
    scoringKey: row.scoring_key,
    score: row.score,
    accuracy: row.accuracy,
    averageReactionMs: row.average_reaction_ms,
    correctCount: row.correct_count,
    playedAt: row.played_at,
  };
}

export function recordPersonalBest(
  db: DatabaseSync,
  next: Omit<PersonalBestRecord, 'playedAt'> & { playedAt?: number },
): { record: PersonalBestRecord; isNewBest: boolean } {
  const current = readPersonalBest(db, next.identityKey, next.questionCount, next.scoringKey);
  const playedAt = next.playedAt ?? Date.now();
  const better =
    !current ||
    next.score > current.score ||
    (next.score === current.score && next.accuracy > current.accuracy) ||
    (next.score === current.score &&
      next.accuracy === current.accuracy &&
      (next.averageReactionMs ?? Number.POSITIVE_INFINITY) < (current.averageReactionMs ?? Number.POSITIVE_INFINITY));
  if (!better && current) {
    return { record: current, isNewBest: false };
  }
  db.prepare(
    `INSERT INTO shake_it_personal_bests (
      identity_key, question_count, scoring_key, score, accuracy, average_reaction_ms, correct_count, played_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(identity_key, question_count, scoring_key) DO UPDATE SET
      score = excluded.score,
      accuracy = excluded.accuracy,
      average_reaction_ms = excluded.average_reaction_ms,
      correct_count = excluded.correct_count,
      played_at = excluded.played_at`,
  ).run(
    next.identityKey,
    next.questionCount,
    next.scoringKey,
    next.score,
    next.accuracy,
    next.averageReactionMs,
    next.correctCount,
    playedAt,
  );
  return {
    record: {
      identityKey: next.identityKey,
      questionCount: next.questionCount,
      scoringKey: next.scoringKey,
      score: next.score,
      accuracy: next.accuracy,
      averageReactionMs: next.averageReactionMs,
      correctCount: next.correctCount,
      playedAt,
    },
    isNewBest: true,
  };
}

import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openDatabase } from '@playroom/storage';
import { describe, expect, it } from 'vitest';
import { readPersonalBest, recordPersonalBest } from './personal-bests.js';

describe('Shake It personal bests', () => {
  it('stores a best for one identity, question count and scoring key', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'playroom-bests-'));
    const opened = openDatabase(path.join(dir, 'playroom.sqlite'));
    const first = recordPersonalBest(opened.db, {
      identityKey: 'guest:abc12345',
      questionCount: 5,
      scoringKey: '100:0:yes:10:12',
      score: 300,
      accuracy: 0.6,
      averageReactionMs: 820,
      correctCount: 3,
    });
    expect(first.isNewBest).toBe(true);
    const worse = recordPersonalBest(opened.db, {
      identityKey: 'guest:abc12345',
      questionCount: 5,
      scoringKey: '100:0:yes:10:12',
      score: 200,
      accuracy: 0.4,
      averageReactionMs: 700,
      correctCount: 2,
    });
    expect(worse.isNewBest).toBe(false);
    expect(readPersonalBest(opened.db, 'guest:abc12345', 5, '100:0:yes:10:12')?.score).toBe(300);
    const otherScope = recordPersonalBest(opened.db, {
      identityKey: 'guest:abc12345',
      questionCount: 10,
      scoringKey: '100:0:yes:10:12',
      score: 100,
      accuracy: 0.1,
      averageReactionMs: 900,
      correctCount: 1,
    });
    expect(otherScope.isNewBest).toBe(true);
    opened.close();
  });
});

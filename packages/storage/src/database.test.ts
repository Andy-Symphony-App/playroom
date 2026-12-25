import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyMigrations, backupDatabase, openDatabase, restoreDatabase } from './database.js';

describe('storage migrations', () => {
  it('applies migrations once and supports backup restore', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'playroom-db-'));
    const dbPath = path.join(dir, 'playroom.sqlite');
    const opened = openDatabase(dbPath);
    expect(applyMigrations(opened.db)).toEqual([]);
    opened.db.prepare('INSERT INTO app_preferences (key, value) VALUES (?, ?)').run('theme', 'night');
    opened.close();

    const backupPath = path.join(dir, 'backup.sqlite');
    backupDatabase(dbPath, backupPath);
    expect(readFileSync(backupPath).byteLength).toBeGreaterThan(0);

    const restoredPath = path.join(dir, 'restored.sqlite');
    restoreDatabase(backupPath, restoredPath);
    const restored = openDatabase(restoredPath);
    const row = restored.db.prepare('SELECT value FROM app_preferences WHERE key = ?').get('theme') as {
      value: string;
    };
    expect(row.value).toBe('night');
    restored.close();
  });
});

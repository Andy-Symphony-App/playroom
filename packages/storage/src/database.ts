import { copyFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { migrations } from './migrations.js';

export interface PlayroomDatabase {
  db: DatabaseSync;
  path: string;
  close: () => void;
}

function pendingMigrationIds(db: DatabaseSync): string[] {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at INTEGER NOT NULL
    );
  `);
  const applied = new Set(
    db.prepare('SELECT id FROM schema_migrations').all().map((row) => String((row as { id: string }).id)),
  );
  return migrations.filter((migration) => !applied.has(migration.id)).map((migration) => migration.id);
}

export function openDatabase(databasePath: string): PlayroomDatabase {
  if (databasePath !== ':memory:') {
    mkdirSync(path.dirname(databasePath), { recursive: true });
  }
  const db = new DatabaseSync(databasePath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  if (databasePath !== ':memory:') {
    const pending = pendingMigrationIds(db);
    if (pending.length > 0) {
      db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
      const backupPath = path.join(
        path.dirname(databasePath),
        'backups',
        `playroom-pre-migrate-${pending[0]}-${Date.now()}.sqlite`,
      );
      mkdirSync(path.dirname(backupPath), { recursive: true });
      copyFileSync(databasePath, backupPath);
    }
  }
  applyMigrations(db);
  return {
    db,
    path: databasePath,
    close: () => db.close(),
  };
}

export function applyMigrations(db: DatabaseSync): string[] {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at INTEGER NOT NULL
    );
  `);
  const applied = new Set(
    db.prepare('SELECT id FROM schema_migrations').all().map((row) => String((row as { id: string }).id)),
  );
  const newlyApplied: string[] = [];
  for (const migration of migrations) {
    if (applied.has(migration.id)) {
      continue;
    }
    db.exec('BEGIN');
    try {
      db.exec(migration.sql);
      db.prepare('INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)').run(
        migration.id,
        Date.now(),
      );
      db.exec('COMMIT');
      newlyApplied.push(migration.id);
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  return newlyApplied;
}

export function backupDatabase(databasePath: string, backupPath: string): void {
  mkdirSync(path.dirname(backupPath), { recursive: true });
  const db = new DatabaseSync(databasePath);
  db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  db.close();
  copyFileSync(databasePath, backupPath);
}

export function restoreDatabase(backupPath: string, databasePath: string): void {
  mkdirSync(path.dirname(databasePath), { recursive: true });
  copyFileSync(backupPath, databasePath);
}

export function getPreference(db: DatabaseSync, key: string): string | null {
  const row = db.prepare('SELECT value FROM app_preferences WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}

export function setPreference(db: DatabaseSync, key: string, value: string): void {
  db.prepare(
    `INSERT INTO app_preferences (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run(key, value);
}

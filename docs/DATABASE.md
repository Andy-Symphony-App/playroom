# Database management

Playroom stores durable local data in SQLite using Node's built-in `node:sqlite` module. No external database service is required.

Default files:

- database: `data/playroom.sqlite`
- backups: `data/backups/`

Active multiplayer sessions stay in memory. A server restart starts a new session, but household, content, and preferences remain.

## Migrations

`packages/storage` applies numbered migrations from `schema_migrations`. Migration `001_initial` creates:

- application preferences
- household profiles and relationships
- content preferences
- content packs and content items
- custom vocabulary
- custom prompts
- provider state

Migration `002_shake_it_personal_bests` adds local Shake It! personal bests, scoped to player identity, question count, and scoring configuration.

Migration `003_emoji_avatars` rewrites stored geometric household avatar names to emoji. Profile IDs, names, notes, and relationships stay in place.

Migration `004_phase53_content_quality` adds review status and quiz tags to content items, plus question history, content feedback, and quiz reservation logs. Existing household rows and user-created content stay in place. The server copies the database to `data/backups/` before applying a pending migration.

Phase 6 stores Beyond Belief rounds in the existing content tables as `beyond-belief-round`. No new migration is required. Startup inserts missing seed rounds and leaves household rows, preferences, and earlier content IDs in place.

## Backup

The operator dashboard can create a backup. The server checkpoints the WAL, copies the SQLite file, then reopens the database.

Manual backup while the server is stopped:

```bash
sqlite3 data/playroom.sqlite "PRAGMA wal_checkpoint(TRUNCATE);"
cp data/playroom.sqlite data/backups/playroom-manual.sqlite
```

## Restoration

Restoration replaces the local database. The operator dashboard asks for confirmation and requires `confirm: true`.

Manual restoration while the server is stopped:

```bash
cp data/backups/playroom-manual.sqlite data/playroom.sqlite
```

Restart Playroom after a manual restore.

Do not restore a backup unless you intend to replace the current household and content data.

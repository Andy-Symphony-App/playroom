import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_HOST_GRACE_MS, DEFAULT_MAX_PLAYERS } from '@playroom/shared';

export interface ServerConfig {
  host: string;
  port: number;
  publicPort: number;
  advertisedUrlOverride: string | null;
  hostGraceMs: number;
  maxPlayers: number;
  isProduction: boolean;
  webDistPath: string;
  databasePath: string;
  backupDir: string;
  simulationEnabled: boolean;
  testMode: boolean;
}

function readInt(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const isProduction = env.NODE_ENV === 'production' || env.PLAYROOM_SERVE_WEB === '1';
  const port = readInt(env.PLAYROOM_PORT, 7420);
  const publicPort = readInt(env.PLAYROOM_PUBLIC_PORT, isProduction ? port : 5173);
  const dataDir = fileURLToPath(new URL('../../../data', import.meta.url));

  return {
    host: env.PLAYROOM_HOST ?? '0.0.0.0',
    port,
    publicPort,
    advertisedUrlOverride: env.PLAYROOM_ADVERTISED_URL?.trim() || null,
    hostGraceMs: readInt(env.PLAYROOM_HOST_GRACE_MS, DEFAULT_HOST_GRACE_MS),
    maxPlayers: readInt(env.PLAYROOM_MAX_PLAYERS, DEFAULT_MAX_PLAYERS),
    isProduction,
    webDistPath:
      env.PLAYROOM_WEB_DIST ?? fileURLToPath(new URL('../../web/dist', import.meta.url)),
    databasePath: env.PLAYROOM_DB_PATH ?? `${dataDir}/playroom.sqlite`,
    backupDir: env.PLAYROOM_BACKUP_DIR ?? `${dataDir}/backups`,
    simulationEnabled: env.PLAYROOM_ENABLE_SIMULATION === '1' || !isProduction,
    testMode: env.PLAYROOM_TEST === '1',
  };
}

export function productionDatabasePath(): string {
  return fileURLToPath(new URL('../../../data/playroom.sqlite', import.meta.url));
}

export function assertIsolatedTestConfig(config: ServerConfig): void {
  if (!config.testMode) {
    return;
  }
  if (config.port === 7420) {
    throw new Error('Test servers cannot bind production port 7420.');
  }
  if (config.databasePath !== ':memory:') {
    const resolved = path.resolve(config.databasePath);
    if (resolved === productionDatabasePath() || resolved.endsWith(`${path.sep}data${path.sep}playroom.sqlite`)) {
      throw new Error('Test servers cannot use the production household database.');
    }
  }
}

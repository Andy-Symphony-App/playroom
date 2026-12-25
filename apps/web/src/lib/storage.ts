import type { PlayerCredentials, PlayerProfilePreferences } from '@playroom/shared';

const PLAYER_KEY = 'playroom.player';
const OPERATOR_KEY = 'playroom.operator';
const PROFILE_KEY = 'playroom.profile';
const LOCAL_PLAYER_KEY = 'playroom.localPlayerKey';

export function readPlayerCredentials(): PlayerCredentials | null {
  return readJson<PlayerCredentials>(PLAYER_KEY);
}

export function writePlayerCredentials(value: PlayerCredentials): void {
  localStorage.setItem(PLAYER_KEY, JSON.stringify(value));
}

export function clearPlayerCredentials(): void {
  localStorage.removeItem(PLAYER_KEY);
}

export function readPlayerProfile(): PlayerProfilePreferences | null {
  return readJson<PlayerProfilePreferences>(PROFILE_KEY);
}

export function writePlayerProfile(value: PlayerProfilePreferences): void {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(value));
}

export function createLocalPlayerKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((value) => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function readLocalPlayerKey(): string {
  const existing = localStorage.getItem(LOCAL_PLAYER_KEY);
  if (existing && existing.length >= 8) {
    return existing;
  }
  const created = createLocalPlayerKey();
  localStorage.setItem(LOCAL_PLAYER_KEY, created);
  return created;
}

export function readOperatorToken(): string | null {
  return localStorage.getItem(OPERATOR_KEY);
}

export function writeOperatorToken(token: string): void {
  localStorage.setItem(OPERATOR_KEY, token);
}

function readJson<T>(key: string): T | null {
  const raw = localStorage.getItem(key);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

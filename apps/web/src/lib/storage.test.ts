import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLocalPlayerKey, readLocalPlayerKey } from './storage';

describe('local player key', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('creates a key when randomUUID is unavailable on insecure LAN origins', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    });
    vi.stubGlobal('crypto', {
      getRandomValues: (bytes: Uint8Array) => {
        bytes.fill(7);
        return bytes;
      },
    });

    const key = readLocalPlayerKey();
    expect(key).toMatch(/^[0-9a-f-]{36}$/);
    expect(readLocalPlayerKey()).toBe(key);
  });

  it('falls back when crypto is missing', () => {
    vi.stubGlobal('crypto', undefined);
    expect(createLocalPlayerKey()).toMatch(/^[0-9a-f-]{36}$/);
  });
});

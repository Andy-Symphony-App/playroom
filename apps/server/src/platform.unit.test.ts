import { defaultWordMischiefConfig, listEligiblePrompts } from '@playroom/word-mischief';
import { getContentItem, insertContentItem, seedStarterPack, updateContentItem } from '@playroom/content';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PlatformServices } from './platform.js';

describe('gameplay content readiness', () => {
  it('upgrades a legacy starter by ID even if its old answer had a different hash', () => {
    const platform = new PlatformServices(':memory:', '');
    try {
      platform.db.prepare("UPDATE content_items SET dedupe_hash = 'legacy', category = 'Playroom Originals' WHERE id = 'starter-trivia-3'").run();
      seedStarterPack(platform.db);
      expect(getContentItem(platform.db, 'starter-trivia-3')).toMatchObject({
        category: 'Nature and Animals',
        payload: { correctAnswer: 'Puppy' },
      });
    } finally {
      platform.close();
    }
  });

  it('does not restore disabled or reclassified trivia when built-in content is seeded again', () => {
    const platform = new PlatformServices(':memory:', '');
    try {
      for (const id of ['starter-trivia-1', 'pq-001']) {
        updateContentItem(platform.db, id, { reviewStatus: 'disabled', difficulty: 'hard' });
        seedStarterPack(platform.db);
        expect(getContentItem(platform.db, id)).toMatchObject({ reviewStatus: 'disabled', difficulty: 'hard' });
      }
    } finally {
      platform.close();
    }
  });

  it('uses the approved library for Word Mischief selection and counts', () => {
    const platform = new PlatformServices(':memory:', '');
    try {
      const config = { ...defaultWordMischiefConfig, personalisation: 'off' as const };
      const eligible = () => listEligiblePrompts(platform.wordMischiefPromptContext(config, [], 'test'));
      const original = eligible();
      const prompt = original[0]!;
      expect(platform.matchingCount(config, [])).toBe(original.length);
      platform.db.prepare("UPDATE content_items SET review_status = 'disabled' WHERE id = ?").run(prompt.id);
      expect(eligible().some((entry) => entry.id === prompt.id)).toBe(false);
      expect(platform.matchingCount(config, [])).toBe(original.length - 1);
    } finally {
      platform.close();
    }
  });

  it('retires the old Word Mischief library without deleting it or touching operator prompts', () => {
    const dir = mkdtempSync(join(tmpdir(), 'playroom-wm-'));
    const path = join(dir, 'playroom.sqlite');
    const legacy = (id: string, provider: string) => ({
      id,
      contentType: 'creative-writing-prompt' as const,
      category: 'Word Mischief',
      difficulty: null,
      language: 'en',
      regionalRelevance: 'uk',
      contentRating: 'all-ages' as const,
      tags: [],
      provider,
      attribution: 'test',
      license: 'test',
      enabled: true,
      flagged: false,
      usageCount: 3,
      lastPlayedAt: null,
      dedupeHash: `legacy:${id}`,
      reviewStatus: 'approved' as const,
      quizTags: [],
      payload: { prompt: 'Write the menu for a restaurant that only serves invisible soup.' },
    });
    try {
      const first = new PlatformServices(path, dir);
      insertContentItem(first.db, legacy('wm-generic-1', 'playroom'), null);
      insertContentItem(first.db, legacy('wm-house-favourite', 'operator'), null);
      first.close();

      const second = new PlatformServices(path, dir);
      try {
        expect(getContentItem(second.db, 'wm-generic-1')).toMatchObject({ enabled: false, usageCount: 3 });
        expect(getContentItem(second.db, 'starter-prompt-1')?.enabled).toBe(false);
        expect(getContentItem(second.db, 'wm-house-favourite')?.enabled).toBe(true);
        const config = { ...defaultWordMischiefConfig, personalisation: 'off' as const };
        const eligible = listEligiblePrompts(second.wordMischiefPromptContext(config, [], 'test'));
        expect(eligible.length).toBeGreaterThanOrEqual(75);
        expect(eligible.filter((prompt) => prompt.id.startsWith('wm3-')).length).toBe(eligible.length - 1);
      } finally {
        second.close();
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('shows the themed mixes as playable and lets an unlinked guest use After Dark', () => {
    const platform = new PlatformServices(':memory:', '');
    try {
      const packs = platform.quizPackAvailability();
      for (const id of ['family-quiz', 'childrens-quiz', 'brain-busters']) {
        expect(packs.find((pack) => pack.id === id)?.playable).toBe(true);
      }
      const guests = [{
        id: 'guest', displayName: 'Guest', avatar: '🦊', colour: '#f5c542', connected: true, joinedAt: 0,
        householdProfileId: null, simulated: false, isHost: true,
      }];
      const afterDark = { ...defaultWordMischiefConfig, contentProfile: 'after-dark' as const, personalisation: 'off' as const };
      expect(platform.matchingCount(afterDark, guests)).toBeGreaterThan(0);
    } finally {
      platform.close();
    }
  });
});

import type { ContentPreferences } from '@playroom/content';
import { contentAllowed } from '@playroom/content';
import {
  allocationMixFor,
  WORD_MISCHIEF_VOCABULARY,
  type VocabularyWord,
  type WordCategory,
  type WordRating,
} from './vocabulary.js';
import { pickMany } from './rng.js';

export interface WordTile {
  id: string;
  value: string;
  category: WordCategory | 'household' | 'custom' | 'punctuation';
}

export interface AllocationInput {
  playerId: string;
  roundId: string;
  seed: string;
  allowance: number;
  preferences: ContentPreferences;
  householdNames: string[];
  customVocabulary: string[];
  promptText?: string | undefined;
}

const RATING_ORDER: Record<WordRating, number> = {
  'all-ages': 0,
  'family-unfiltered': 1,
  'after-dark': 2,
};

function maxRating(preferences: ContentPreferences): WordRating {
  if (preferences.profileId === 'custom') {
    return preferences.customTags.includes('explicit-sexual') ? 'after-dark' : 'family-unfiltered';
  }
  return preferences.profileId;
}

export function eligibleVocabulary(preferences: ContentPreferences): VocabularyWord[] {
  const allowed = maxRating(preferences);
  return WORD_MISCHIEF_VOCABULARY.filter((word) => {
    if (RATING_ORDER[word.rating] > RATING_ORDER[allowed]) {
      return false;
    }
    if (preferences.profileId === 'all-ages') {
      return word.rating === 'all-ages';
    }
    return contentAllowed(
      {
        id: word.value,
        contentType: 'word-tile',
        category: 'Word Mischief',
        difficulty: null,
        language: 'en',
        regionalRelevance: 'uk',
        contentRating: word.rating,
        tags: word.rating === 'all-ages' ? [] : word.rating === 'family-unfiltered' ? ['toilet-humour'] : ['alcohol'],
        provider: 'playroom',
        attribution: 'Playroom',
        license: 'Playroom original',
        enabled: true,
        flagged: false,
        usageCount: 0,
        lastPlayedAt: null,
        dedupeHash: word.value,
        reviewStatus: 'approved',
        quizTags: [],
        payload: { tiles: [word.value], theme: word.category },
      },
      preferences,
    ) || word.rating === 'all-ages';
  });
}

export function allocateWordBank(input: AllocationInput, random: () => number): WordTile[] {
  const mix = allocationMixFor(input.allowance);
  const eligible = eligibleVocabulary(input.preferences);
  const tiles: WordTile[] = [];
  let serial = 0;
  const nextId = () => {
    serial += 1;
    return `${input.roundId}:${input.playerId}:${serial}`;
  };

  for (const [category, count] of Object.entries(mix) as Array<[WordCategory, number]>) {
    const pool = eligible.filter((word) => word.category === category);
    const fallback = eligible.filter((word) => word.category === 'noun');
    const chosen = pickMany(pool.length > 0 ? pool : fallback, count, random);
    for (const word of chosen) {
      tiles.push({ id: nextId(), value: word.value, category: word.category });
    }
  }

  const extras = [
    ...input.householdNames.map((value) => ({ value, category: 'household' as const })),
    ...input.customVocabulary.map((value) => ({ value, category: 'custom' as const })),
  ].filter((entry) => entry.value.trim().length > 0);

  const householdSlots = extras.length > 0 ? Math.min(7, extras.length, Math.max(1, Math.floor(input.allowance / 10))) : 0;
  for (let index = 0; index < householdSlots; index += 1) {
    const extra = extras[index % extras.length]!;
    const replaceAt = tiles.findIndex(
      (tile, tileIndex) =>
        tileIndex >= tiles.length - householdSlots - 2 && (tile.category === 'noun' || tile.category === 'unusual' || tile.category === 'phrase'),
    );
    const fallbackAt = tiles.findIndex((tile) => tile.category === 'noun' || tile.category === 'unusual');
    const target = replaceAt >= 0 ? replaceAt : fallbackAt;
    if (target >= 0) {
      tiles[target] = { id: nextId(), value: extra.value, category: extra.category };
    }
  }

  if (input.promptText) {
    const promptWords = input.promptText
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((word) => word.length > 3);
    const relevant = eligible.filter(
      (word) => promptWords.some((promptWord) => word.value.toLowerCase().includes(promptWord) || promptWord.includes(word.value.toLowerCase())),
    );
    if (relevant.length > 0) {
      const chosen = relevant[Math.floor(random() * relevant.length)]!;
      const replaceAt = tiles.findIndex((tile) => tile.category === 'noun' || tile.category === 'adjective');
      if (replaceAt >= 0 && !tiles.some((tile) => tile.value === chosen.value)) {
        tiles[replaceAt] = { id: nextId(), value: chosen.value, category: chosen.category };
      }
    }
  }

  return tiles.slice(0, input.allowance);
}

export function connectorTileId(word: string): string {
  return `connector:${word}`;
}

export function isReusableConnector(tileId: string): boolean {
  return tileId.startsWith('connector:');
}

export const PUNCTUATION_TILES = ['.', ',', '!', '?', "'"] as const;

export function assembleMessage(tiles: Array<{ value: string; category?: string }>): string {
  let text = '';
  for (const tile of tiles) {
    if (PUNCTUATION_TILES.includes(tile.value as (typeof PUNCTUATION_TILES)[number]) || tile.category === 'punctuation') {
      text = `${text.trimEnd()}${tile.value}`;
      continue;
    }
    text = text.length === 0 ? tile.value : `${text} ${tile.value}`;
  }
  return text.trim();
}

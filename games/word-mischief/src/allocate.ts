import type { ContentPreferences } from '@playroom/content';
import { allowedTags, maxRating } from '@playroom/content';
import { answerLengthFor, type ResponseFormat, type VocabularyTheme } from './prompts.js';
import { pickMany, shuffleInPlace } from './rng.js';
import {
  allocationMixFor,
  AUXILIARY_VERBS,
  WORD_MISCHIEF_VOCABULARY,
  type VocabularyWord,
  type WordCategory,
  type WordRating,
} from './vocabulary.js';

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
  /** Household names, hobbies, habits, and pet words from consenting profiles only. */
  householdNames: string[];
  customVocabulary: string[];
  promptText?: string | undefined;
  format?: ResponseFormat | undefined;
  themes?: VocabularyTheme[] | undefined;
}

const RATING_ORDER: Record<WordRating, number> = {
  'all-ages': 0,
  'family-unfiltered': 1,
  'after-dark': 2,
};

const AUXILIARIES = new Set(AUXILIARY_VERBS);
const REPLACEABLE: ReadonlySet<string> = new Set(['noun', 'adjective', 'unusual', 'phrase']);

export function eligibleVocabulary(preferences: ContentPreferences): VocabularyWord[] {
  const ceiling = RATING_ORDER[maxRating(preferences)];
  const allowed = new Set(allowedTags(preferences));
  return WORD_MISCHIEF_VOCABULARY.filter((word) => {
    if (RATING_ORDER[word.rating] > ceiling) return false;
    if (preferences.profileId === 'all-ages') return word.rating === 'all-ages';
    return word.tags.every((tag) => allowed.has(tag));
  });
}

export function allocateWordBank(input: AllocationInput, random: () => number): WordTile[] {
  const length = answerLengthFor(input.format);
  const mix = allocationMixFor(input.allowance, length);
  const eligible = eligibleVocabulary(input.preferences);
  const tiles: WordTile[] = [];
  const protectedIndexes = new Set<number>();
  let serial = 0;
  const nextId = () => {
    serial += 1;
    return `${input.roundId}:${input.playerId}:${serial}`;
  };
  const dealt = () => new Set(tiles.map((tile) => tile.value.toLowerCase()));

  for (const [category, count] of Object.entries(mix) as Array<[WordCategory, number]>) {
    const pool = eligible.filter((word) => word.category === category && word.rating === 'all-ages');
    const fallback = eligible.filter((word) => word.category === 'noun');
    let chosen: VocabularyWord[];
    if (category === 'verb') {
      const auxiliaries = pool.filter((word) => AUXILIARIES.has(word.value));
      const actions = pool.filter((word) => !AUXILIARIES.has(word.value));
      const auxCount = length === 'long' ? Math.min(6, count) : length === 'medium' ? Math.min(3, count) : 0;
      chosen = [...pickMany(auxiliaries, auxCount, random), ...pickMany(actions, count - auxCount, random)];
    } else {
      chosen = pickMany(pool.length > 0 ? pool : fallback, count, random);
    }
    for (const word of chosen) {
      tiles.push({ id: nextId(), value: word.value, category: word.category });
    }
  }

  // Replaceable slots are taken from the back so grammar tiles stay intact.
  const replace = (word: { value: string; category: WordTile['category'] }): boolean => {
    for (let index = tiles.length - 1; index >= 0; index -= 1) {
      if (protectedIndexes.has(index) || !REPLACEABLE.has(tiles[index]!.category)) continue;
      tiles[index] = { id: nextId(), value: word.value, category: word.category };
      protectedIndexes.add(index);
      return true;
    }
    return false;
  };
  const scale = input.allowance / 65;

  const promptLower = input.promptText?.toLowerCase() ?? '';
  const candidates = shuffleInPlace(
    [
      ...input.householdNames.map((value) => ({ value, category: 'household' as const })),
      ...input.customVocabulary.map((value) => ({ value, category: 'custom' as const })),
    ].filter((entry) => entry.value.trim().length > 0),
    random,
  );
  const mentioned = (value: string) => value.trim().length > 1 && promptLower.includes(value.toLowerCase());
  const extras = [...candidates.filter((entry) => mentioned(entry.value)), ...candidates.filter((entry) => !mentioned(entry.value))];
  const householdSlots = extras.length > 0 ? Math.min(7, extras.length, Math.max(1, Math.floor(input.allowance / 10))) : 0;
  for (const extra of extras.slice(0, householdSlots)) {
    if (dealt().has(extra.value.toLowerCase())) continue;
    replace(extra);
  }

  const themes = new Set(input.themes ?? []);
  if (themes.size > 0) {
    const themed = shuffleInPlace(
      eligible.filter((word) => word.rating === 'all-ages' && word.themes.some((theme) => themes.has(theme))),
      random,
    );
    let wanted = Math.round((length === 'short' ? 9 : 6) * scale);
    for (const word of themed) {
      if (wanted <= 0) break;
      if (dealt().has(word.value.toLowerCase())) continue;
      if (replace(word)) wanted -= 1;
    }
  }

  // Rude words only when the vocabulary rating allows them; themed ones first.
  const rude = eligible.filter((word) => word.rating !== 'all-ages');
  if (rude.length > 0) {
    const ordered = [
      ...shuffleInPlace(rude.filter((word) => word.themes.some((theme) => themes.has(theme))), random),
      ...shuffleInPlace(rude.filter((word) => !word.themes.some((theme) => themes.has(theme))), random),
    ];
    let wanted = Math.round((length === 'short' ? 7 : 5) * scale);
    for (const word of ordered) {
      if (wanted <= 0) break;
      if (dealt().has(word.value.toLowerCase())) continue;
      if (replace(word)) wanted -= 1;
    }
  }

  if (promptLower) {
    const promptWords = promptLower.split(/[^a-z]+/).filter((word) => word.length > 3);
    const relevant = eligible.filter(
      (word) =>
        word.rating === 'all-ages' &&
        promptWords.some((promptWord) => word.value.toLowerCase().includes(promptWord) || promptWord.includes(word.value.toLowerCase())),
    );
    if (relevant.length > 0) {
      const chosen = relevant[Math.floor(random() * relevant.length)]!;
      if (!dealt().has(chosen.value.toLowerCase())) replace(chosen);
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

/** Kept so drafts saved before punctuation was removed from the bank still assemble. */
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

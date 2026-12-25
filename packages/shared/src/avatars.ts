export const LEGACY_AVATARS = [
  'comet',
  'nova',
  'orbit',
  'pulse',
  'quark',
  'ridge',
  'spark',
  'tide',
  'ember',
  'glyph',
  'halo',
  'kite',
] as const;

export type LegacyAvatar = (typeof LEGACY_AVATARS)[number];

export const LEGACY_AVATAR_EMOJI: Record<LegacyAvatar, string> = {
  comet: '☄️',
  nova: '🌟',
  orbit: '🪐',
  pulse: '💓',
  quark: '⚛️',
  ridge: '🏔️',
  spark: '⚡',
  tide: '🌊',
  ember: '🔥',
  glyph: '🔷',
  halo: '😇',
  kite: '🪁',
};

export const AVATAR_CATEGORIES = [
  {
    id: 'animals',
    label: 'Animals',
    emojis: ['🦊', '🐼', '🐸', '🐧', '🦁', '🐯', '🐨', '🐵', '🦄', '🐙', '🦋', '🐢'],
  },
  {
    id: 'faces',
    label: 'Faces',
    emojis: ['😀', '😎', '🥳', '🤩', '😇', '🤠', '👻', '🤖', '👽', '🎃', '😺', '🥸'],
  },
  {
    id: 'silly',
    label: 'Silly',
    emojis: ['🤪', '😜', '🙃', '🫠', '🤡', '💩', '🙈', '🙊', '🥴', '🤯', '🌚', '💀'],
  },
  {
    id: 'food',
    label: 'Food',
    emojis: ['🍕', '🍔', '🌮', '🍣', '🍩', '🍪', '🍓', '🍉', '🥑', '🍿', '🧁', '🍦'],
  },
  {
    id: 'fantasy',
    label: 'Fantasy',
    emojis: ['🧙', '🧚', '🧛', '🧜', '🧞', '🦸', '🦹', '🐉', '👑', '🔮', '🪄', '🛡️'],
  },
  {
    id: 'objects',
    label: 'Objects',
    emojis: ['🎸', '🎮', '🚀', '⚽', '🎲', '🎯', '📷', '🔑', '💎', '🧸', '🎈', '🪁'],
  },
] as const;

export const PLAYER_AVATARS = AVATAR_CATEGORIES.flatMap((category) => [...category.emojis]);

export const DEFAULT_AVATAR = PLAYER_AVATARS[0]!;

const KEYCAP_EMOJI = /^(?:[0-9#*]\uFE0F?\u20E3)$/u;
const FLAG_EMOJI = /^(?:\p{Regional_Indicator}{2})$/u;

export function splitGraphemes(value: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(value)].map((part) => part.segment);
  }
  return [...value];
}

export function isLegacyAvatar(value: string): value is LegacyAvatar {
  return (LEGACY_AVATARS as readonly string[]).includes(value);
}

export function isSingleEmojiGrapheme(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 32) {
    return false;
  }
  const parts = splitGraphemes(trimmed);
  if (parts.length !== 1) {
    return false;
  }
  const glyph = parts[0]!;
  if (KEYCAP_EMOJI.test(glyph) || FLAG_EMOJI.test(glyph)) {
    return true;
  }
  if (!/\p{Extended_Pictographic}/u.test(glyph)) {
    return false;
  }
  return !/[A-Za-z]/.test(glyph);
}

export function normalizeAvatar(value: string | null | undefined): string {
  const trimmed = value?.trim() ?? '';
  if (isLegacyAvatar(trimmed)) {
    return LEGACY_AVATAR_EMOJI[trimmed];
  }
  if (isSingleEmojiGrapheme(trimmed)) {
    return trimmed;
  }
  return DEFAULT_AVATAR;
}

export function parseAvatar(value: string): string | null {
  const trimmed = value.trim();
  if (isLegacyAvatar(trimmed)) {
    return LEGACY_AVATAR_EMOJI[trimmed];
  }
  return isSingleEmojiGrapheme(trimmed) ? trimmed : null;
}

export function pickUnusedAvatar(used: Iterable<string>): string {
  const taken = new Set([...used].map((avatar) => normalizeAvatar(avatar)));
  return PLAYER_AVATARS.find((avatar) => !taken.has(avatar)) ?? DEFAULT_AVATAR;
}

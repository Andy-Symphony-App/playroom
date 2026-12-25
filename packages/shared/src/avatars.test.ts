import { describe, expect, it } from 'vitest';
import {
  DEFAULT_AVATAR,
  LEGACY_AVATAR_EMOJI,
  PLAYER_AVATARS,
  isSingleEmojiGrapheme,
  normalizeAvatar,
  parseAvatar,
  pickUnusedAvatar,
} from './avatars.js';
import { playerAvatarSchema } from './schemas.js';

describe('emoji avatars', () => {
  it('accepts a single emoji, including multi-code-point sequences', () => {
    expect(isSingleEmojiGrapheme('🦊')).toBe(true);
    expect(isSingleEmojiGrapheme('👩🏽')).toBe(true);
    expect(isSingleEmojiGrapheme('👨‍👩‍👧‍👦')).toBe(true);
    expect(isSingleEmojiGrapheme('🇬🇧')).toBe(true);
    expect(isSingleEmojiGrapheme('1️⃣')).toBe(true);
  });

  it('rejects empty, textual, and multi-emoji values', () => {
    expect(isSingleEmojiGrapheme('')).toBe(false);
    expect(isSingleEmojiGrapheme('fox')).toBe(false);
    expect(isSingleEmojiGrapheme('🦊🐼')).toBe(false);
    expect(isSingleEmojiGrapheme('A')).toBe(false);
  });

  it('migrates geometric avatar names to emoji', () => {
    expect(normalizeAvatar('comet')).toBe(LEGACY_AVATAR_EMOJI.comet);
    expect(parseAvatar('spark')).toBe(LEGACY_AVATAR_EMOJI.spark);
    expect(playerAvatarSchema.parse('halo')).toBe(LEGACY_AVATAR_EMOJI.halo);
  });

  it('rejects invalid custom emoji through the join schema', () => {
    expect(playerAvatarSchema.safeParse('fox').success).toBe(false);
    expect(playerAvatarSchema.safeParse('🦊🐼').success).toBe(false);
    expect(playerAvatarSchema.parse('👩🏽')).toBe('👩🏽');
  });

  it('picks an unused curated emoji when one is available', () => {
    expect(pickUnusedAvatar([PLAYER_AVATARS[0]!])).toBe(PLAYER_AVATARS[1]);
    expect(pickUnusedAvatar(PLAYER_AVATARS)).toBe(DEFAULT_AVATAR);
  });
});

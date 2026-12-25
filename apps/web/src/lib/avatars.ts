import { AVATAR_CATEGORIES } from '@playroom/shared';

export const AVATAR_LABELS = Object.fromEntries(
  AVATAR_CATEGORIES.flatMap((category) => category.emojis.map((emoji) => [emoji, emoji])),
);

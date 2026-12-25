import type { ContentProfileId, ContentTag } from '@playroom/shared';
import type { ContentItem } from './schemas.js';

export interface ContentPreferences {
  profileId: ContentProfileId;
  customTags: ContentTag[];
}

const PROFILE_TAGS: Record<Exclude<ContentProfileId, 'custom'>, ContentTag[]> = {
  'all-ages': [],
  'family-unfiltered': [
    'strong-language',
    'toilet-humour',
    'mild-innuendo',
    'alcohol',
    'embarrassment',
    'roasting',
    'personalised-humour',
  ],
  'after-dark': [
    'strong-language',
    'toilet-humour',
    'mild-innuendo',
    'explicit-sexual',
    'dark-humour',
    'alcohol',
    'embarrassment',
    'roasting',
    'personalised-humour',
  ],
};

const RATING_ORDER = {
  'all-ages': 0,
  'family-unfiltered': 1,
  'after-dark': 2,
} as const;

export function allowedTags(preferences: ContentPreferences): ContentTag[] {
  if (preferences.profileId === 'custom') {
    return preferences.customTags.filter((tag) => tag !== 'explicit-sexual' || preferences.customTags.includes(tag));
  }
  return PROFILE_TAGS[preferences.profileId];
}

export function maxRating(preferences: ContentPreferences): keyof typeof RATING_ORDER {
  if (preferences.profileId === 'custom') {
    return preferences.customTags.includes('explicit-sexual') ? 'after-dark' : 'family-unfiltered';
  }
  return preferences.profileId;
}

export function contentAllowed(item: ContentItem, preferences: ContentPreferences): boolean {
  if (!item.enabled || item.flagged) {
    return false;
  }
  if (RATING_ORDER[item.contentRating] > RATING_ORDER[maxRating(preferences)]) {
    return false;
  }
  const allowed = new Set(allowedTags(preferences));
  if (preferences.profileId === 'all-ages') {
    return item.tags.every((tag) => tag === 'personalised-humour');
  }
  return item.tags.every((tag) => allowed.has(tag) || tag === 'personalised-humour');
}

export function familyUnfilteredBlocksExplicit(item: ContentItem, preferences: ContentPreferences): boolean {
  return preferences.profileId === 'family-unfiltered' && item.tags.includes('explicit-sexual');
}

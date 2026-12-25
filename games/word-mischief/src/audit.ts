import { allowedTags, maxRating, type ContentPreferences } from '@playroom/content';
import type { ContentTag } from '@playroom/shared';
import type { WordRating as ContentRating } from './vocabulary.js';
import { WORD_MISCHIEF_VOCABULARY } from './vocabulary.js';

export type PromptAuditIssue = 'too-long' | 'unknown-placeholder' | 'under-rated' | 'sexual-personalised' | 'empty';

export interface PromptAuditResult {
  issues: PromptAuditIssue[];
  detectedRating: ContentRating;
  detectedTags: ContentTag[];
}

export const KNOWN_PLACEHOLDERS = new Set([
  'player', 'household_member', 'pet', 'owner', 'parent', 'sibling', 'partner', 'person', 'nickname', 'mother',
  'father', 'brother', 'sister', 'person1', 'person2', 'hobby', 'habit', 'running_joke', 'custom_vocabulary',
  'they', 'their', 'them', 'theirs', 'themselves',
]);

const RATING_ORDER: Record<ContentRating, number> = { 'all-ages': 0, 'family-unfiltered': 1, 'after-dark': 2 };
const SEXUAL_TAGS: ContentTag[] = ['mild-innuendo', 'explicit-sexual'];
const EXTRA_SEXUAL_WORDS = ['sexual', 'shagging', 'orgasm', 'porn', 'nude'];
/** Everyday words that are only rude in context; they never raise a rating on their own. */
const AMBIGUOUS = new Set(['cheeky', 'bottom', 'wee', 'sod', 'git', 'wine', 'pint', 'pints', 'shots']);

const tagWords = new Map<ContentTag, string[]>();
for (const word of WORD_MISCHIEF_VOCABULARY) {
  if (word.rating === 'all-ages' || word.value.includes(' ') || AMBIGUOUS.has(word.value.toLowerCase())) continue;
  for (const tag of word.tags) {
    tagWords.set(tag, [...(tagWords.get(tag) ?? []), word.value.toLowerCase()]);
  }
}
tagWords.set('explicit-sexual', [...(tagWords.get('explicit-sexual') ?? []), ...EXTRA_SEXUAL_WORDS]);

function mentions(text: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z])${escaped}([^a-z]|$)`, 'i').test(text);
}

export function detectPromptTags(text: string): ContentTag[] {
  const found: ContentTag[] = [];
  for (const [tag, values] of tagWords) {
    if (values.some((value) => mentions(text, value))) {
      found.push(tag);
    }
  }
  return found;
}

export function ratingForTags(tags: ContentTag[]): ContentRating {
  if (tags.includes('explicit-sexual')) return 'after-dark';
  if (tags.some((tag) => ['strong-language', 'toilet-humour', 'mild-innuendo', 'alcohol'].includes(tag))) return 'family-unfiltered';
  return 'all-ages';
}

export function placeholdersIn(text: string): string[] {
  return [...text.matchAll(/\{([a-z0-9_]+)\}/gi)].map((match) => match[1]!.toLowerCase());
}

/**
 * Flags problems without changing or deleting the prompt. User-created content stays the
 * operator's call; selection only uses the detected rating and tags as a safety floor.
 */
export function auditWordMischiefPrompt(prompt: { text: string; contentRating: ContentRating; tags: ContentTag[] }): PromptAuditResult {
  const issues: PromptAuditIssue[] = [];
  const text = prompt.text.trim();
  if (!text) issues.push('empty');
  if (text.length > 160) issues.push('too-long');
  const placeholders = placeholdersIn(text);
  if (placeholders.some((name) => !KNOWN_PLACEHOLDERS.has(name))) issues.push('unknown-placeholder');
  const detectedTags = detectPromptTags(text);
  const detectedRating = ratingForTags(detectedTags);
  if (RATING_ORDER[detectedRating] > RATING_ORDER[prompt.contentRating]) issues.push('under-rated');
  const sexual = [...prompt.tags, ...detectedTags].some((tag) => SEXUAL_TAGS.includes(tag));
  if (sexual && placeholders.length > 0) issues.push('sexual-personalised');
  return { issues, detectedRating, detectedTags };
}

export function isSexualPersonalised(prompt: { text: string; tags: ContentTag[] }): boolean {
  return placeholdersIn(prompt.text).length > 0 && [...prompt.tags, ...detectPromptTags(prompt.text)].some((tag) => SEXUAL_TAGS.includes(tag));
}

/** Custom vocabulary carries no rating, so detected rude words follow the same tag rules as the bank. */
export function customWordAllowed(word: string, preferences: ContentPreferences): boolean {
  const tags = detectPromptTags(word);
  if (tags.length === 0) return true;
  if (RATING_ORDER[ratingForTags(tags)] > RATING_ORDER[maxRating(preferences)]) return false;
  const allowed = new Set(allowedTags(preferences));
  return tags.every((tag) => allowed.has(tag));
}

export function maxContentRating(a: ContentRating, b: ContentRating): ContentRating {
  return RATING_ORDER[a] >= RATING_ORDER[b] ? a : b;
}

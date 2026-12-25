import { BEYOND_BELIEF_CONTENT_TYPE } from './beyond-belief.js';
import { MIXED_SIGNALS_CONTENT_TYPE } from './mixed-signals.js';
import type { ContentItem } from './schemas.js';

const SECRET_PAYLOAD_KEYS = ['correctAnswer', 'isTrue', 'solution', 'answer', 'explanation'] as const;

export function redactContentItem(item: ContentItem): ContentItem {
  if (item.contentType === BEYOND_BELIEF_CONTENT_TYPE || item.contentType === MIXED_SIGNALS_CONTENT_TYPE) {
    return { ...item, payload: {}, attribution: '', dedupeHash: '' };
  }
  const payload = { ...item.payload };
  for (const key of SECRET_PAYLOAD_KEYS) {
    delete payload[key];
  }
  return { ...item, payload };
}

export function publicTriviaPayload(item: ContentItem): {
  prompt: string;
  format: string;
  choices: string[];
} | null {
  if (item.contentType !== 'trivia-question') {
    return null;
  }
  return {
    prompt: String(item.payload.prompt ?? ''),
    format: String(item.payload.format ?? 'multiple'),
    choices: Array.isArray(item.payload.choices) ? item.payload.choices.map(String) : [],
  };
}

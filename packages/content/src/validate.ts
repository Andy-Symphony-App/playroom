import { z } from 'zod';
import { BEYOND_BELIEF_CONTENT_TYPE, beyondBeliefDedupeHash, beyondBeliefPackSchema, beyondBeliefRowFields } from './beyond-belief.js';
import { MIXED_SIGNALS_CONTENT_TYPE, mixedSignalsDedupeHash, mixedSignalsPackSchema } from './mixed-signals.js';
import { contentItemSchema, contentPayloadSchemas, type ContentItem } from './schemas.js';

export function validateContentItem(item: unknown): ContentItem {
  const parsed = contentItemSchema.parse(item);
  if (parsed.contentType === BEYOND_BELIEF_CONTENT_TYPE) {
    const pack = beyondBeliefPackSchema.parse(parsed.payload);
    for (const [field, value] of Object.entries(beyondBeliefRowFields(parsed))) {
      if (pack[field as keyof typeof pack] !== value) {
        throw new z.ZodError([{
          code: 'custom',
          path: ['payload', field],
          message: `Story ${field} must match the content row.`,
        }]);
      }
    }
    return { ...parsed, payload: pack, dedupeHash: beyondBeliefDedupeHash(pack) };
  }
  if (parsed.contentType === MIXED_SIGNALS_CONTENT_TYPE) {
    const pack = mixedSignalsPackSchema.parse(parsed.payload);
    if (pack.id !== parsed.id || pack.rating !== parsed.contentRating || pack.reviewStatus !== parsed.reviewStatus) {
      throw new z.ZodError([{
        code: 'custom',
        path: ['payload'],
        message: 'Round id, rating and review status must match the content row.',
      }]);
    }
    return { ...parsed, payload: pack, dedupeHash: mixedSignalsDedupeHash(pack) };
  }
  const payloadSchema = contentPayloadSchemas[parsed.contentType];
  payloadSchema.parse(parsed.payload);
  return parsed;
}

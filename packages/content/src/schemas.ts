import { CONTENT_TAGS, CONTENT_TYPES, QUIZ_DIFFICULTIES, REVIEW_STATUSES } from '@playroom/shared';
import { z } from 'zod';
import { BEYOND_BELIEF_CONTENT_TYPE, beyondBeliefPackSchema, beyondBeliefRatingSchema } from './beyond-belief.js';

export const contentTagSchema = z.enum(CONTENT_TAGS);
export const contentTypeSchema = z.enum(CONTENT_TYPES);
export const contentRatingSchema = beyondBeliefRatingSchema;
export const quizDifficultySchema = z.enum(QUIZ_DIFFICULTIES);
export const reviewStatusSchema = z.enum(REVIEW_STATUSES);

const baseContentSchema = z.object({
  id: z.string().min(1),
  contentType: contentTypeSchema,
  category: z.string().min(1),
  difficulty: quizDifficultySchema.nullable(),
  language: z.string().min(2),
  regionalRelevance: z.string().nullable(),
  contentRating: contentRatingSchema,
  tags: z.array(contentTagSchema),
  provider: z.string().min(1),
  attribution: z.string(),
  license: z.string().min(1),
  enabled: z.boolean(),
  flagged: z.boolean(),
  usageCount: z.number().int().min(0),
  lastPlayedAt: z.number().nullable(),
  dedupeHash: z.string().min(1),
  reviewStatus: reviewStatusSchema.default('approved'),
  quizTags: z.array(z.string()).default([]),
});

export const triviaQuestionPayloadSchema = z.object({
  prompt: z.string().min(1),
  format: z.enum(['multiple', 'boolean']),
  choices: z.array(z.string()).min(2),
  correctAnswer: z.string().min(1),
  explanation: z.string().min(1).optional(),
  sourceCategory: z.string().optional(),
  futureFormat: z
    .enum(['multiple', 'boolean', 'closest-number', 'ordering', 'picture', 'quickfire', 'connection', 'which-came-first'])
    .optional(),
});

export const creativeWritingPayloadSchema = z.object({
  prompt: z.string().min(1),
  promptCategory: z.string().optional(),
  responseFormat: z.string().optional(),
  answerLength: z.enum(['short', 'medium', 'long']).optional(),
  vocabularyThemes: z.array(z.string()).optional(),
  topics: z.array(z.string()).optional(),
  editorialSource: z.enum(['editor-supplied', 'playroom-draft']).optional(),
  playtested: z.boolean().optional(),
});

export const drawingPromptPayloadSchema = z.object({
  prompt: z.string().min(1),
  packId: z.string().optional(),
});

export const wordTilePayloadSchema = z.object({
  tiles: z.array(z.string()).min(1),
  theme: z.string().min(1),
});

export const truthOrLiePayloadSchema = z.object({
  statement: z.string().min(1),
  isTrue: z.boolean(),
  explanation: z.string().min(1),
});

export const panelEpisodePayloadSchema = z.object({
  title: z.string().min(1),
  setup: z.string().min(1),
  talkingPoints: z.array(z.string()).min(1),
});

export const connectedStoryPayloadSchema = z.object({
  prompt: z.string().min(1),
  continuationHint: z.string().min(1),
});

export const mysteryObjectPayloadSchema = z.object({
  objectName: z.string().min(1),
  clues: z.array(z.string()).min(1),
  solution: z.string().min(1),
});

export const householdTriviaPayloadSchema = z.object({
  prompt: z.string().min(1),
  answer: z.string().min(1),
  householdProfileId: z.string().nullable(),
});

export const mediaFuturePayloadSchema = z.object({
  title: z.string().min(1),
  mediaKind: z.string().min(1),
});

export const contentPayloadSchemas = {
  'trivia-question': triviaQuestionPayloadSchema,
  'creative-writing-prompt': creativeWritingPayloadSchema,
  'drawing-prompt': drawingPromptPayloadSchema,
  'word-tile': wordTilePayloadSchema,
  'truth-or-lie-card': truthOrLiePayloadSchema,
  'panel-show-episode': panelEpisodePayloadSchema,
  'connected-story-question': connectedStoryPayloadSchema,
  'mystery-object': mysteryObjectPayloadSchema,
  'household-trivia': householdTriviaPayloadSchema,
  [BEYOND_BELIEF_CONTENT_TYPE]: beyondBeliefPackSchema,
  'mixed-signals-round': z.record(z.string(), z.unknown()),
  'media-future': mediaFuturePayloadSchema,
} as const;

export const contentItemSchema = baseContentSchema.extend({
  payload: z.record(z.string(), z.unknown()),
});

export type ContentItem = z.infer<typeof contentItemSchema>;
export type TriviaQuestionPayload = z.infer<typeof triviaQuestionPayloadSchema>;

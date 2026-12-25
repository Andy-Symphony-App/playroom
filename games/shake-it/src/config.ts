import { z } from 'zod';

export const shakeItConfigSchema = z.object({
  questionQuantity: z.number().int().min(1).max(30),
  category: z.string().min(1),
  difficulty: z.enum(['children', 'easy', 'medium', 'mixed', 'hard', 'expert']),
  questionFormat: z.enum(['multiple', 'boolean', 'mixed']),
  contentProfile: z.enum(['all-ages', 'family-unfiltered', 'after-dark', 'custom']),
  quizPack: z.string().min(1).default('family-quiz'),
  introSeconds: z.number().int().min(1).max(10),
  buzzerSeconds: z.number().int().min(3).max(30),
  answerSeconds: z.number().int().min(3).max(30),
  pointsCorrect: z.number().int().min(1).max(1000),
  incorrectPenalty: z.number().int().min(0).max(500),
  stealOnIncorrect: z.enum(['yes', 'no']),
  progression: z.enum(['automatic', 'manual']),
});

export type ShakeItConfig = z.infer<typeof shakeItConfigSchema>;

export const defaultShakeItConfig: ShakeItConfig = {
  questionQuantity: 5,
  category: 'any',
  difficulty: 'mixed',
  questionFormat: 'mixed',
  contentProfile: 'all-ages',
  quizPack: 'family-quiz',
  introSeconds: 3,
  buzzerSeconds: 10,
  answerSeconds: 12,
  pointsCorrect: 100,
  incorrectPenalty: 0,
  stealOnIncorrect: 'yes',
  progression: 'automatic',
};

import { z } from 'zod';

export const wordMischiefConfigSchema = z.object({
  roundCount: z.number().int().min(1).max(12),
  writingSeconds: z.number().int().min(15).max(180),
  contentProfile: z.enum(['all-ages', 'family-unfiltered', 'after-dark', 'custom']),
  personalisation: z.enum(['on', 'off']),
  wordAllowance: z.number().int().min(45).max(75),
  redrawAllowance: z.number().int().min(0).max(5),
  votingSeconds: z.number().int().min(10).max(90),
  pointsPerVote: z.number().int().min(10).max(500),
  winnerBonus: z.number().int().min(0).max(500),
  progression: z.enum(['automatic', 'manual']),
  promptRestriction: z.enum(['any', 'generic', 'personalised']),
  promptCategory: z.string().min(1).default('any'),
  vocabularyProfile: z.enum(['match', 'all-ages', 'family-unfiltered', 'after-dark']).default('match'),
});

export type WordMischiefConfig = z.infer<typeof wordMischiefConfigSchema>;

export const defaultWordMischiefConfig: WordMischiefConfig = {
  roundCount: 5,
  writingSeconds: 75,
  contentProfile: 'all-ages',
  personalisation: 'on',
  wordAllowance: 65,
  redrawAllowance: 1,
  votingSeconds: 30,
  pointsPerVote: 100,
  winnerBonus: 100,
  progression: 'manual',
  promptRestriction: 'any',
  promptCategory: 'any',
  vocabularyProfile: 'match',
};

export const WORD_MISCHIEF_PRESETS = {
  quick: { ...defaultWordMischiefConfig, roundCount: 3, writingSeconds: 60 },
  standard: { ...defaultWordMischiefConfig, roundCount: 5, writingSeconds: 75 },
  extended: { ...defaultWordMischiefConfig, roundCount: 8, writingSeconds: 90 },
} as const;

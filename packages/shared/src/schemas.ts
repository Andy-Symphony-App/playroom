import { z } from 'zod';
import { parseAvatar } from './avatars.js';
import {
  GAME_CATEGORIES,
  MAX_DISPLAY_NAME_LENGTH,
  MIN_DISPLAY_NAME_LENGTH,
  MIXED_SIGNALS_CATEGORIES,
  PLAYER_COLOURS,
  TV_SCREENS,
} from './constants.js';

export const gameCategorySchema = z.enum(GAME_CATEGORIES);
export const playerAvatarSchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .transform((value, context) => {
    const parsed = parseAvatar(value);
    if (!parsed) {
      context.addIssue({
        code: 'custom',
        message: 'Choose one emoji.',
      });
      return z.NEVER;
    }
    return parsed;
  });
export const tvScreenSchema = z.enum(TV_SCREENS);
export const clientRoleSchema = z.enum(['operator', 'screen', 'host', 'player']);

export const displayNameSchema = z
  .string()
  .trim()
  .min(MIN_DISPLAY_NAME_LENGTH)
  .max(MAX_DISPLAY_NAME_LENGTH)
  .regex(/^[\p{L}\p{N} '-]+$/u, 'Use letters, numbers, spaces, apostrophes or hyphens.');

export const playerColourSchema = z
  .string()
  .refine((value) => (PLAYER_COLOURS as readonly string[]).includes(value), {
    message: 'Choose a colour from the Playroom palette.',
  });

export const helloSchema = z.object({
  role: clientRoleSchema,
  operatorToken: z.string().min(1).optional(),
  playerId: z.string().min(1).optional(),
  reconnectToken: z.string().min(1).optional(),
  sessionId: z.string().min(1).optional(),
});

export const playerJoinSchema = z.object({
  displayName: displayNameSchema,
  avatar: playerAvatarSchema,
  colour: playerColourSchema,
  householdProfileId: z.string().min(1).nullable().optional(),
  localPlayerKey: z.string().min(8).max(80).nullable().optional(),
});

export const playerUpdateSchema = playerJoinSchema;

export const playerResumeSchema = z.object({
  sessionId: z.string().min(1),
  playerId: z.string().min(1),
  reconnectToken: z.string().min(16),
});

export const advertisedUrlSchema = z.object({
  advertisedBaseUrl: z
    .string()
    .trim()
    .url()
    .refine((value) => value.startsWith('http://') || value.startsWith('https://'), {
      message: 'Advertised URL must use http or https.',
    }),
});

export const networkSelectionSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('automatic') }),
  z.object({ mode: z.literal('local-only') }),
  z.object({ mode: z.literal('interface'), iface: z.string().min(1) }),
  z.object({
    mode: z.literal('custom'),
    advertisedBaseUrl: advertisedUrlSchema.shape.advertisedBaseUrl,
  }),
]);

export const hostCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('navigate.welcome') }),
  z.object({ type: z.literal('navigate.main-menu') }),
  z.object({
    type: z.literal('navigate.category'),
    category: gameCategorySchema,
  }),
  z.object({
    type: z.literal('navigate.game'),
    gameId: z.string().min(1),
  }),
  z.object({ type: z.literal('navigate.config') }),
  z.object({
    type: z.literal('navigate.lobby'),
    config: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
  }),
  z.object({ type: z.literal('navigate.back') }),
  z.object({
    type: z.literal('config.update'),
    config: z.record(z.string(), z.union([z.string(), z.number()])),
  }),
  z.object({
    type: z.literal('player.kick'),
    playerId: z.string().min(1),
  }),
  z.object({
    type: z.literal('host.transfer'),
    playerId: z.string().min(1),
  }),
  z.object({
    type: z.literal('prompt.skip'),
    promptId: z.string().min(1),
  }),
  z.object({ type: z.literal('game.start') }),
  z.object({ type: z.literal('game.pause') }),
  z.object({ type: z.literal('game.resume') }),
  z.object({ type: z.literal('game.skip') }),
  z.object({ type: z.literal('game.advance') }),
  z.object({ type: z.literal('game.belief-extend') }),
  z.object({ type: z.literal('game.doodle-extend'), seconds: z.union([z.literal(15), z.literal(30)]).optional() }),
  z.object({ type: z.literal('game.doodle-finish') }),
  z.object({ type: z.literal('game.doodle-previous') }),
  z.object({ type: z.literal('game.doodle-replay') }),
  z.object({ type: z.literal('game.doodle-skip-replay') }),
  z.object({ type: z.literal('game.doodle-hide'), contributionId: z.string().min(1) }),
  z.object({ type: z.literal('game.doodle-skip-awards') }),
  z.object({ type: z.literal('game.signals-extend'), seconds: z.union([z.literal(15), z.literal(30)]).optional() }),
  z.object({ type: z.literal('game.signals-void') }),
  z.object({ type: z.literal('game.abort') }),
  z.object({ type: z.literal('game.return-menu') }),
  z.object({ type: z.literal('game.rematch') }),
  z.object({
    type: z.literal('game.audio'),
    volume: z.number().min(0).max(1),
    muted: z.boolean(),
  }),
  z.object({
    type: z.literal('content.flag'),
    contentId: z.string().min(1),
    reason: z.enum([
      'incorrect-answer',
      'wrong-difficulty',
      'ambiguous-question',
      'outdated-question',
      'not-funny',
      'inappropriate-content',
      'repetitive-prompt',
      'other',
    ]),
    note: z.string().max(240).optional(),
  }),
]);

export const operatorAssignHostSchema = z.object({
  playerId: z.string().min(1),
});

export const gameBuzzSchema = z.object({
  questionId: z.string().min(1),
});

export const gameAnswerSchema = z.object({
  questionId: z.string().min(1),
  choice: z.string().min(1),
});

export const gameDraftSchema = z.object({
  roundId: z.string().min(1),
  tileIds: z.array(z.string().min(1)).max(80),
});

export const gameSubmitSchema = z.object({
  roundId: z.string().min(1),
  tileIds: z.array(z.string().min(1)).max(80),
});

export const gameRedrawSchema = z.object({
  roundId: z.string().min(1),
  tileIds: z.array(z.string().min(1)).max(80).optional(),
});

export const gameVoteSchema = z.object({
  roundId: z.string().min(1),
  submissionId: z.string().min(1),
});

export const gameBeliefVoteSchema = z.object({
  roundId: z.string().uuid(),
  storyId: z.string().uuid(),
  confidence: z.enum(['unsure', 'confident', 'certain']),
});

export const gameDoodleDraftSchema = z.object({
  assignmentId: z.string().min(1),
  revision: z.number().int().min(0),
  artwork: z.unknown().optional(),
  text: z.string().max(160).optional(),
});

export const gameDoodleSubmitSchema = gameDoodleDraftSchema.extend({
  blankConfirmed: z.boolean().optional(),
});

export const gameDoodleSkipChallengeSchema = z.object({
  assignmentId: z.string().min(1),
});

export const gameDoodleColourSchema = z.object({
  assignmentId: z.string().min(1),
  colour: z.string().min(1),
});

export const gameDoodleVoteSchema = z.object({
  category: z.enum(['questionable-artist', 'lost-in-translation', 'plot-twist', 'best-picture']),
  candidateId: z.string().min(1).nullable(),
  lock: z.boolean().optional(),
});

export const mixedSignalsCategorySchema = z.enum(MIXED_SIGNALS_CATEGORIES);

export const gameSignalsAccessibleSchema = z.object({
  roundId: z.string().min(1),
  useAlternative: z.boolean(),
});

export const gameSignalsDecisionSchema = z.object({
  roundId: z.string().min(1),
  optionId: z.string().min(1).nullable(),
});

export const gameSignalsDeductionSchema = z.object({
  roundId: z.string().min(1),
  guesses: z.array(
    z.object({
      targetPlayerId: z.string().min(1),
      agendaId: z.string().min(1),
    }),
  ).max(6),
  lock: z.boolean().optional(),
});

export const gameSignalsDeclareSchema = z.object({
  roundId: z.string().min(1),
  completed: z.boolean(),
});

export const gameSignalsVerifySchema = z.object({
  roundId: z.string().min(1),
  targetPlayerId: z.string().min(1),
  vote: z.enum(['confirm', 'disagree', 'abstain']),
});

export const gameSignalsPracticeCategorySchema = z.object({
  category: mixedSignalsCategorySchema,
});

export const capabilityReportSchema = z.object({
  secureContext: z.boolean(),
  capabilities: z.record(z.string(), z.union([z.boolean(), z.literal('unknown')])),
  userAgent: z.string().max(500),
  collectedAt: z.number(),
});

export type HelloPayload = z.infer<typeof helloSchema>;
export type HostCommand = z.infer<typeof hostCommandSchema>;
export type PlayerJoinPayload = z.infer<typeof playerJoinSchema>;

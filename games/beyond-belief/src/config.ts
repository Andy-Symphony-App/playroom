import { z } from 'zod';
import type { GameConfigField } from '@playroom/shared';

export const beliefConfigSchema = z.object({
  preset: z.enum(['quick', 'standard', 'full']).default('standard'),
  roundCount: z.number().int().min(1).max(12).default(4),
  rotation: z.enum(['quick', 'balanced']).default('balanced'),
  category: z.string().trim().min(1).max(80).default('any'),
  difficulty: z.enum(['any', 'easy', 'medium', 'hard']).default('any'),
  contentProfile: z.enum(['all-ages', 'family-unfiltered', 'after-dark', 'custom']).default('all-ages'),
  personalisation: z.enum(['on', 'off']).default('off'),
  preparationSeconds: z.number().int().min(10).max(180).default(45),
  presentationSeconds: z.number().int().min(45).max(240).default(75),
  interrogationSeconds: z.number().int().min(30).max(300).default(90),
  votingSeconds: z.number().int().min(10).max(120).default(30),
  confidence: z.enum(['on', 'off']).default('on'),
  editableVotes: z.enum(['on', 'off']).default('on'),
  progression: z.enum(['manual', 'automatic']).default('manual'),
  unsurePoints: z.number().int().min(0).max(300).default(100),
  confidentPoints: z.number().int().min(0).max(300).default(200),
  certainPoints: z.number().int().min(0).max(300).default(300),
  confidentPenalty: z.number().int().min(0).max(300).default(50),
  certainPenalty: z.number().int().min(0).max(300).default(100),
  storytellerPoints: z.number().int().min(0).max(300).default(300),
});

export type BeliefConfig = z.infer<typeof beliefConfigSchema>;
export const defaultBeliefConfig = beliefConfigSchema.parse({});
export const beliefRoundCount = (config: BeliefConfig, players: number) =>
  config.rotation === 'balanced' && players >= 3 ? players : config.roundCount;

const select = (key: string, label: string, options: string[][]): GameConfigField => ({
  key, label, type: 'select', options: options.map(([value, name]) => ({ value: value!, label: name! })),
});
const number = (key: string, label: string, min: number, max: number, step = 1): GameConfigField =>
  ({ key, label, type: 'number', min, max, step });
const toggle = (key: string, label: string) => select(key, label, [['on', 'On'], ['off', 'Off']]);
export const beliefConfigFields: GameConfigField[] = [
  select('preset', 'Investigation preset', [['quick', 'Quick Investigation'], ['standard', 'Standard Investigation'], ['full', 'Full Panel Show']]),
  select('category', 'Category', [
    ['any', 'Any category'],
    ['transport', 'Transport'],
    ['history', 'History'],
    ['earth-science', 'Earth science'],
    ['technology', 'Technology'],
    ['engineering', 'Engineering'],
    ['wildlife', 'Wildlife'],
    ['space', 'Space'],
    ['science-history', 'Science history'],
    ['oceanography', 'Oceanography'],
    ['culture', 'Culture'],
  ]),
  select('difficulty', 'Difficulty', [['any', 'Any difficulty'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']]),
  select('contentProfile', 'Content profile', [['all-ages', 'All Ages'], ['family-unfiltered', 'Family Unfiltered'], ['after-dark', 'After Dark'], ['custom', 'Custom']]),
  toggle('personalisation', 'Household personalisation'),
  select('rotation', 'Role rotation', [['quick', 'Quick Match'], ['balanced', 'Balanced Match']]),
  number('roundCount', 'Quick or practice rounds', 1, 12),
  number('preparationSeconds', 'Preparation (seconds)', 10, 180, 5),
  number('presentationSeconds', 'Automatic presentation (seconds)', 45, 240, 5),
  number('interrogationSeconds', 'Interrogation (seconds)', 30, 300, 5),
  number('votingSeconds', 'Voting (seconds)', 10, 120, 5),
  select('progression', 'Story progression', [['manual', 'Manual'], ['automatic', 'Automatic']]),
  toggle('confidence', 'Confidence voting'),
  toggle('editableVotes', 'Allow changing a vote before lock'),
  number('unsurePoints', 'Unsure or simple correct points', 0, 300, 10),
  number('confidentPoints', 'Confident correct points', 0, 300, 10),
  number('certainPoints', 'Certain correct points', 0, 300, 10),
  number('confidentPenalty', 'Confident incorrect penalty', 0, 300, 10),
  number('certainPenalty', 'Certain incorrect penalty', 0, 300, 10),
  number('storytellerPoints', 'Maximum storyteller points', 0, 300, 10),
];

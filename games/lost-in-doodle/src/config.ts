import { z } from 'zod';

const asNumber = (value: unknown) => (typeof value === 'string' && value.trim() !== '' ? Number(value) : value);

export const doodleConfigSchema = z.object({
  storyLength: z.preprocess(asNumber, z.union([z.literal(4), z.literal(6), z.literal(8)])).default(4),
  setCount: z.preprocess(asNumber, z.union([z.literal(1), z.literal(2)])).default(1),
  drawingSeconds: z.preprocess(asNumber, z.union([z.literal(30), z.literal(45), z.literal(60), z.literal(90)])).default(45),
  writingSeconds: z.preprocess(asNumber, z.union([z.literal(20), z.literal(30), z.literal(45)])).default(30),
  challenges: z.enum(['off', 'occasional']).default('occasional'),
  promptPack: z.enum(['general-family', 'animals', 'christmas', 'work', 'fantasy', 'holidays', 'british', 'family', 'pets', 'hobbies', 'seasonal', 'after-dark', 'any']).default('general-family'),
  contentProfile: z.enum(['all-ages', 'family-unfiltered', 'after-dark', 'custom']).default('all-ages'),
  personalisation: z.enum(['on', 'off']).default('on'),
  awards: z.enum(['on', 'off']).default('on'),
  narration: z.enum(['on', 'off']).default('on'),
  galleryPersistence: z.enum(['session', 'private']).default('session'),
  introSeconds: z.number().int().min(1).max(12).default(4),
});

export type DoodleConfig = z.infer<typeof doodleConfigSchema>;

export const defaultDoodleConfig: DoodleConfig = {
  storyLength: 4,
  setCount: 1,
  drawingSeconds: 45,
  writingSeconds: 30,
  challenges: 'occasional',
  promptPack: 'general-family',
  contentProfile: 'all-ages',
  personalisation: 'on',
  awards: 'on',
  narration: 'on',
  galleryPersistence: 'session',
  introSeconds: 4,
};

export function doodlePromptNeed(config: DoodleConfig, playerCount: number): number {
  const stories = Math.max(1, playerCount);
  return stories * config.setCount;
}

export function approximateDurationMinutes(config: DoodleConfig, playerCount: number): number {
  const stories = Math.max(1, playerCount);
  const creation = config.setCount * config.storyLength * ((config.drawingSeconds + config.writingSeconds) / 2);
  const premiere = stories * config.storyLength * 12;
  return Math.max(8, Math.round((creation + premiere + 90) / 60));
}

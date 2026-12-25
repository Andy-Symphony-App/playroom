import type { GameRegistration } from './types.js';
import { defaultDoodleConfig, doodleConfigSchema } from './config.js';

export { defaultDoodleConfig, doodleConfigSchema, doodlePromptNeed, approximateDurationMinutes } from './config.js';
export type { DoodleConfig } from './config.js';
export { DoodleError, DoodleMatch, DOODLE_PHASES, AWARD_LABELS } from './engine.js';
export type { DoodleMode, DoodlePhase, DoodlePlayer, PlayerDoodleView, PublicDoodleState, PublicDoodleStory, AwardCategory } from './engine.js';
export { assignmentTable, contributorIndex, stageKind } from './assignment.js';
export { listEligibleDoodlePrompts, reserveDoodlePrompts } from './select.js';
export type { DoodlePromptContext, ReservedDoodlePrompt } from './select.js';
export { FAMILY_OPENING_COUNT, LOST_IN_DOODLE_PROMPTS, TEMPLATE_PROMPT_COUNT } from './prompts.js';
export { createRng } from './rng.js';
export { DOODLE_CHALLENGES, CHALLENGE_LABELS } from './challenges.js';

export const lostInDoodleGame: GameRegistration = {
  id: 'lost-in-doodle',
  name: 'Lost in Doodle',
  description: 'Good ideas. Terrible drawings. Unexpected endings.',
  category: 'party',
  availability: 'available',
  minPlayers: 1,
  maxPlayers: 12,
  requiredCapabilities: ['touch'],
  configFields: [
    {
      key: 'storyLength',
      label: 'Story length',
      type: 'select',
      options: [
        { value: '4', label: '4 contributions' },
        { value: '6', label: '6 contributions' },
        { value: '8', label: '8 contributions' },
      ],
    },
    {
      key: 'setCount',
      label: 'Sets',
      type: 'select',
      options: [
        { value: '1', label: 'One set' },
        { value: '2', label: 'Two sets' },
      ],
    },
    {
      key: 'drawingSeconds',
      label: 'Drawing time',
      type: 'select',
      options: [
        { value: '30', label: '30 seconds' },
        { value: '45', label: '45 seconds' },
        { value: '60', label: '60 seconds' },
        { value: '90', label: '90 seconds' },
      ],
    },
    {
      key: 'writingSeconds',
      label: 'Writing time',
      type: 'select',
      options: [
        { value: '20', label: '20 seconds' },
        { value: '30', label: '30 seconds' },
        { value: '45', label: '45 seconds' },
      ],
    },
    {
      key: 'challenges',
      label: 'Challenges',
      type: 'select',
      options: [
        { value: 'off', label: 'Off' },
        { value: 'occasional', label: 'Occasional' },
      ],
    },
    {
      key: 'promptPack',
      label: 'Prompt pack',
      type: 'select',
      options: [
        { value: 'general-family', label: 'General family-friendly' },
        { value: 'animals', label: 'Animals' },
        { value: 'christmas', label: 'Christmas' },
        { value: 'work', label: 'Work' },
        { value: 'fantasy', label: 'Fantasy' },
        { value: 'holidays', label: 'Holidays' },
        { value: 'british', label: 'British humour' },
        { value: 'family', label: 'Family' },
        { value: 'pets', label: 'Pets' },
        { value: 'hobbies', label: 'Hobbies' },
        { value: 'seasonal', label: 'Seasonal' },
        { value: 'after-dark', label: 'After Dark' },
        { value: 'any', label: 'Any eligible pack' },
      ],
    },
    {
      key: 'contentProfile',
      label: 'Content profile',
      type: 'select',
      options: [
        { value: 'all-ages', label: 'All Ages' },
        { value: 'family-unfiltered', label: 'Family Unfiltered' },
        { value: 'after-dark', label: 'After Dark' },
        { value: 'custom', label: 'Custom' },
      ],
    },
    {
      key: 'personalisation',
      label: 'Household personalisation',
      type: 'select',
      options: [
        { value: 'on', label: 'On' },
        { value: 'off', label: 'Off' },
      ],
    },
    {
      key: 'awards',
      label: 'Awards',
      type: 'select',
      options: [
        { value: 'on', label: 'On' },
        { value: 'off', label: 'Off' },
      ],
    },
    {
      key: 'narration',
      label: 'Narration',
      type: 'select',
      options: [
        { value: 'on', label: 'On' },
        { value: 'off', label: 'Off' },
      ],
    },
    {
      key: 'galleryPersistence',
      label: 'Gallery',
      type: 'select',
      options: [
        { value: 'session', label: 'This room session' },
        { value: 'private', label: 'Private save on this Mac' },
      ],
    },
  ],
  defaultConfig: {
    storyLength: '4',
    setCount: '1',
    drawingSeconds: '45',
    writingSeconds: '30',
    challenges: 'occasional',
    promptPack: 'general-family',
    contentProfile: 'all-ages',
    personalisation: 'on',
    awards: 'on',
    narration: 'on',
    galleryPersistence: 'session',
    introSeconds: 4,
  },
  configSchema: doodleConfigSchema as GameRegistration['configSchema'],
  mechanics: {
    sharedTelevisionState: true,
    privatePlayerState: true,
    privateHostState: true,
    rounds: true,
    timers: true,
    scores: false,
    buzzerArbitration: false,
    anonymousSubmissions: true,
    privateVoting: true,
    rotatingJudges: false,
    playerInventories: false,
    contentSelection: true,
    personalisation: true,
    reconnection: true,
  },
};

void defaultDoodleConfig;

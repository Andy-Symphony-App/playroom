import type { GameRegistration } from './types.js';
import { defaultWordMischiefConfig, wordMischiefConfigSchema } from './config.js';

export { defaultWordMischiefConfig, wordMischiefConfigSchema, WORD_MISCHIEF_PRESETS } from './config.js';
export type { WordMischiefConfig } from './config.js';
export {
  WordMischiefError,
  WordMischiefMatch,
  WORD_MISCHIEF_PHASES,
} from './engine.js';
export type {
  PlayerWordMischiefView,
  PublicWordMischiefState,
  WordMischiefMode,
  WordMischiefPhase,
  WordMischiefPlayer,
} from './engine.js';
export { allocateWordBank, assembleMessage, eligibleVocabulary, PUNCTUATION_TILES } from './allocate.js';
export type { WordTile } from './allocate.js';
export { listEligiblePrompts, reservePrompts } from './select.js';
export type { ReservedPrompt } from './select.js';
export {
  GENERIC_PROMPT_COUNT,
  TEMPLATE_PROMPT_COUNT,
  WORD_MISCHIEF_GENERIC_PROMPTS,
  WORD_MISCHIEF_TEMPLATES,
} from './prompts.js';
export { REUSABLE_CONNECTORS, VOCABULARY_COUNT, WORD_MISCHIEF_VOCABULARY } from './vocabulary.js';
export { createRng } from './rng.js';

export const wordMischiefGame: GameRegistration = {
  id: 'word-mischief',
  name: 'Word Mischief',
  description:
    'Build a ridiculous message from private word tiles, then enjoy anonymous reveals. Three or more players vote for a favourite.',
  category: 'party',
  availability: 'available',
  minPlayers: 1,
  maxPlayers: 12,
  requiredCapabilities: ['touch'],
  configFields: [
    { key: 'roundCount', label: 'Number of rounds', type: 'number', min: 1, max: 12, step: 1 },
    { key: 'writingSeconds', label: 'Writing time', type: 'number', min: 15, max: 180, step: 5 },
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
    { key: 'wordAllowance', label: 'Word allowance', type: 'number', min: 45, max: 75, step: 1 },
    {
      key: 'promptCategory',
      label: 'Prompt category',
      type: 'select',
      options: [
        { value: 'any', label: 'Any category' },
        { value: 'Family Disasters', label: 'Family Disasters' },
        { value: 'Pets Behaving Badly', label: 'Pets Behaving Badly' },
        { value: 'Ridiculous News Reports', label: 'Ridiculous News Reports' },
        { value: 'Terrible Reviews', label: 'Terrible Reviews' },
        { value: 'Apology Letters', label: 'Apology Letters' },
        { value: 'Questionable Excuses', label: 'Questionable Excuses' },
        { value: 'Complaint Letters', label: 'Complaint Letters' },
        { value: 'Warning Labels', label: 'Warning Labels' },
        { value: 'Family Habits', label: 'Family Habits' },
        { value: 'Dating Profiles', label: 'Dating Profiles' },
        { value: 'Job Applications', label: 'Job Applications' },
        { value: 'Christmas Chaos', label: 'Christmas Chaos' },
        { value: 'Toilet Humour', label: 'Toilet Humour' },
        { value: 'Everyday Nonsense', label: 'Everyday Nonsense' },
        { value: 'Fictional Accusations', label: 'Fictional Accusations' },
        { value: 'Absurd Announcements', label: 'Absurd Announcements' },
      ],
    },
    { key: 'redrawAllowance', label: 'Redraw allowance', type: 'number', min: 0, max: 5, step: 1 },
    { key: 'votingSeconds', label: 'Voting duration', type: 'number', min: 10, max: 90, step: 5 },
    { key: 'pointsPerVote', label: 'Points per vote', type: 'number', min: 10, max: 500, step: 10 },
    { key: 'winnerBonus', label: 'Round-winner bonus', type: 'number', min: 0, max: 500, step: 10 },
    {
      key: 'progression',
      label: 'Presentation progression',
      type: 'select',
      options: [
        { value: 'manual', label: 'Manual' },
        { value: 'automatic', label: 'Automatic' },
      ],
    },
    {
      key: 'promptRestriction',
      label: 'Prompt restrictions',
      type: 'select',
      options: [
        { value: 'any', label: 'Any eligible prompt' },
        { value: 'generic', label: 'Generic prompts only' },
        { value: 'personalised', label: 'Personalised prompts only' },
      ],
    },
  ],
  defaultConfig: { ...defaultWordMischiefConfig },
  configSchema: wordMischiefConfigSchema,
  mechanics: {
    sharedTelevisionState: true,
    privatePlayerState: true,
    privateHostState: true,
    rounds: true,
    timers: true,
    scores: true,
    buzzerArbitration: false,
    anonymousSubmissions: true,
    privateVoting: true,
    rotatingJudges: false,
    playerInventories: true,
    contentSelection: true,
    personalisation: true,
    reconnection: true,
  },
};

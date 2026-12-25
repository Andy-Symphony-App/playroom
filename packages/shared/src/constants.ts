export const GAME_CATEGORIES = [
  'quiz',
  'party',
  'panel',
  'escape',
  'mystery',
] as const;

export const CATEGORY_LABELS = {
  quiz: 'Quiz',
  party: 'Party',
  panel: 'Panel Shows',
  escape: 'Escape Rooms',
  mystery: 'Murder Mysteries',
} as const;

export const PLAYER_COLOURS = [
  '#f5c542',
  '#ff4d8d',
  '#3ee0c5',
  '#7aa2ff',
  '#ff8a4c',
  '#c084fc',
  '#9be15d',
  '#ff6b6b',
  '#4dd2ff',
  '#f0abfc',
  '#facc15',
  '#34d399',
] as const;

export const TV_SCREENS = [
  'welcome',
  'main-menu',
  'category',
  'game-info',
  'game-config',
  'lobby',
  'playing',
] as const;

export const CONTENT_PROFILES = [
  'all-ages',
  'family-unfiltered',
  'after-dark',
  'custom',
] as const;

export const CONTENT_TAGS = [
  'strong-language',
  'toilet-humour',
  'mild-innuendo',
  'explicit-sexual',
  'dark-humour',
  'alcohol',
  'embarrassment',
  'roasting',
  'personalised-humour',
] as const;

export const QUIZ_DIFFICULTIES = ['children', 'easy', 'medium', 'hard', 'expert'] as const;

export const REVIEW_STATUSES = ['pending', 'approved', 'flagged', 'disabled'] as const;

export const QUIZ_CATEGORIES = [
  'General Knowledge',
  'UK Geography',
  'World Geography',
  'British History',
  'World History',
  'Music',
  'Film',
  'Television',
  'Food and Drink',
  'Science',
  'Nature and Animals',
  'Space',
  'Sport',
  'Technology',
  'Inventions',
  'Language',
  'Literature',
  'Art and Culture',
  'British Culture',
  'Weird and Wonderful Facts',
  'Christmas and Seasonal',
] as const;

export const WORD_MISCHIEF_CATEGORIES = [
  'Terrible Excuses',
  "Things You Shouldn't Say",
  'Complaints',
  'Bad Reviews',
  'Advertisements',
  'Apology Letters',
  'Ridiculous Announcements',
  'Short Answers',
  'Family Banter',
  'Pets',
  'Household Relationships',
  'British Humour',
  'Christmas',
  'Family Unfiltered',
  'Toilet Humour',
  'Questionable Situations',
  'Innuendo',
  'Insults and Roasts',
  'Drinking and Pubs',
  'Family Roasts',
  'After Dark',
] as const;

export const CONTENT_FEEDBACK_REASONS = [
  'incorrect-answer',
  'wrong-difficulty',
  'ambiguous-question',
  'outdated-question',
  'not-funny',
  'inappropriate-content',
  'repetitive-prompt',
  'other',
] as const;

export const CONTENT_TYPES = [
  'trivia-question',
  'creative-writing-prompt',
  'word-tile',
  'truth-or-lie-card',
  'panel-show-episode',
  'connected-story-question',
  'mystery-object',
  'household-trivia',
  'beyond-belief-round',
  'drawing-prompt',
  'mixed-signals-round',
  'media-future',
] as const;

export const MIXED_SIGNALS_CATEGORIES = [
  'great-debate',
  'undercover-behaviour',
  'emotional-rollercoaster',
  'persuasion-challenge',
  'secret-gestures',
  'family-chaos',
] as const;

export const MIXED_SIGNALS_CATEGORY_LABELS = {
  'great-debate': 'The Great Debate',
  'undercover-behaviour': 'Undercover Behaviour',
  'emotional-rollercoaster': 'Emotional Rollercoaster',
  'persuasion-challenge': 'The Persuasion Challenge',
  'secret-gestures': 'Secret Gestures',
  'family-chaos': 'Family Chaos',
} as const;

export const RELATIONSHIP_TYPES = [
  'parent',
  'child',
  'sibling',
  'partner',
  'grandparent',
  'grandchild',
  'friend',
  'pet-owner',
  'owned-pet',
  'custom',
] as const;

export const MAX_DISPLAY_NAME_LENGTH = 16;
export const MIN_DISPLAY_NAME_LENGTH = 1;
export const DEFAULT_MAX_PLAYERS = 12;
export const DEFAULT_MIN_PLAYERS = 2;
export const DEFAULT_HOST_GRACE_MS = 30_000;

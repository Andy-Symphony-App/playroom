import { createDedupeHash } from './hash.js';
import type { ContentItem } from './schemas.js';
import { QUIZ_QUESTION_ROWS, type QuizQuestionRow } from './quiz-questions.js';

const DIFFICULTY_OVERRIDES: Record<string, QuizQuestionRow[1]> = {
  'How many years are in a millennium?': 'easy',
  'What is the smallest prime number?': 'medium',
  'How many degrees are in a right angle?': 'easy',
  'What is the chemical symbol for gold?': 'medium',
  'How many feet are in a mile?': 'easy',
  'What is the capital of Canada?': 'easy',
  'Which ship sank in 1912 after hitting an iceberg?': 'easy',
  'Which programme has the TARDIS?': 'easy',
  'Which mammal can fly?': 'easy',
  'Which animal has the longest neck?': 'children',
  'Which planet has the most prominent rings?': 'easy',
  'Who was the first human in space?': 'easy',
  'How many rings are on the Olympic flag?': 'easy',
  'What does HTML stand for?': 'medium',
  'Who wrote Lord of the Flies?': 'medium',
  'How many days of Christmas are counted in the carol?': 'easy',
  'Which Dickens story features Ebenezer Scrooge?': 'easy',
  'What is the chemical symbol for sodium?': 'medium',
  'Which city is the capital of England?': 'easy',
  'What is the name of the clock tower at the Houses of Parliament?': 'easy',
  'Which continent is the UK part of?': 'easy',
  'What is the capital of Spain?': 'easy',
  'Who tried to blow up Parliament in 1605?': 'medium',
  'Which English king is linked with the legend of the Round Table?': 'easy',
  'Who was the ancient Greek hero of the wooden horse story?': 'easy',
  'Which ship carried the Pilgrims to America in 1620?': 'medium',
  'Which planet do we live on?': 'children',
  'What colour is Santa\'s suit in most modern pictures?': 'children',
};

const DECADE_TAGS: Record<string, string[]> = {
  'Which 1980s band had hits with Take On Me?': ['decade-1980s'],
  'Who sang Like a Virgin?': ['decade-1980s'],
  'Which 1980s sitcom featured Del Boy Trotter?': ['decade-1980s', 'uk'],
  'Which film features a DeLorean time machine?': ['decade-1980s'],
  'Which 1990s band released Wonderwall?': ['decade-1990s', 'uk'],
  'Who played Jack in Titanic?': ['decade-1990s'],
  'Which US series follows the lives of six friends in New York?': ['decade-1990s'],
  'Which toy cowboy appears in Toy Story?': ['decade-1990s'],
  'Which film is about a cloned dinosaur park?': ['decade-1990s'],
  'What kind of animal is Simba in The Lion King?': ['decade-1990s'],
  'Which actor played Forrest Gump?': ['decade-1990s'],
  'Who played Elizabeth Swann in Pirates of the Caribbean?': ['decade-2000s'],
};

function itemFromRow(row: QuizQuestionRow, index: number): ContentItem {
  const [category, rawDifficulty, format, prompt, correctAnswer, choices, explanation, rawTags] = row;
  const difficulty = DIFFICULTY_OVERRIDES[prompt] ?? rawDifficulty;
  const quizTags = [...new Set([...rawTags, ...(DECADE_TAGS[prompt] ?? [])])];
  return {
    id: `pq-${String(index + 1).padStart(3, '0')}`,
    contentType: 'trivia-question',
    category,
    difficulty,
    language: 'en',
    regionalRelevance: quizTags.includes('uk') ? 'uk' : 'international',
    contentRating: 'all-ages',
    tags: [],
    provider: 'playroom',
    attribution: 'Playroom original quiz library',
    license: 'Playroom original',
    enabled: true,
    flagged: false,
    usageCount: 0,
    lastPlayedAt: null,
    reviewStatus: 'approved',
    quizTags,
    dedupeHash: createDedupeHash(['trivia-question', prompt, correctAnswer]),
    payload: {
      prompt,
      format,
      choices,
      correctAnswer,
      explanation,
    },
  };
}

export const playroomQuizItems: ContentItem[] = QUIZ_QUESTION_ROWS.map(itemFromRow);
export const PLAYROOM_QUIZ_COUNT = playroomQuizItems.length;

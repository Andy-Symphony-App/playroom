import { QUIZ_CATEGORIES, type QuizDifficulty } from '@playroom/shared';

export interface QuizPackDefinition {
  id: string;
  name: string;
  description: string;
  categories: string[];
  tags: string[];
  difficulties: QuizDifficulty[];
  formats: Array<'multiple' | 'boolean' | 'mixed'>;
  distribution: Partial<Record<QuizDifficulty, number>>;
  minApproved: number;
}

export const FAMILY_MIXED_DISTRIBUTION: Record<'easy' | 'medium' | 'hard', number> = {
  easy: 0.3,
  medium: 0.5,
  hard: 0.2,
};

export const QUIZ_PACKS: QuizPackDefinition[] = [
  {
    id: 'family-quiz',
    name: 'Family Quiz',
    description: 'A mixed family quiz with easy, medium and hard questions.',
    categories: [...QUIZ_CATEGORIES],
    tags: [],
    difficulties: ['easy', 'medium', 'hard'],
    formats: ['mixed'],
    distribution: FAMILY_MIXED_DISTRIBUTION,
    minApproved: 20,
  },
  {
    id: 'british-pub-quiz',
    name: 'British Pub Quiz',
    description: 'UK geography, history, culture, sport and entertainment.',
    categories: ['UK Geography', 'British History', 'British Culture', 'Sport', 'Music', 'Television', 'Food and Drink'],
    tags: ['uk'],
    difficulties: ['easy', 'medium', 'hard'],
    formats: ['mixed'],
    distribution: FAMILY_MIXED_DISTRIBUTION,
    minApproved: 20,
  },
  {
    id: 'best-of-britain',
    name: 'Best of Britain',
    description: 'British places, history, culture and everyday life.',
    categories: ['UK Geography', 'British History', 'British Culture'],
    tags: ['uk'],
    difficulties: ['easy', 'medium', 'hard'],
    formats: ['mixed'],
    distribution: FAMILY_MIXED_DISTRIBUTION,
    minApproved: 15,
  },
  {
    id: 'film-night',
    name: 'Film Night',
    description: 'Cinema questions spanning several decades.',
    categories: ['Film'],
    tags: [],
    difficulties: ['easy', 'medium', 'hard'],
    formats: ['mixed'],
    distribution: FAMILY_MIXED_DISTRIBUTION,
    minApproved: 15,
  },
  {
    id: 'music-through-the-decades',
    name: 'Music Through the Decades',
    description: 'Popular music from several generations.',
    categories: ['Music'],
    tags: [],
    difficulties: ['easy', 'medium', 'hard'],
    formats: ['mixed'],
    distribution: FAMILY_MIXED_DISTRIBUTION,
    minApproved: 15,
  },
  {
    id: '1980s-and-1990s',
    name: '1980s and 1990s',
    description: 'Questions tagged for the 1980s and 1990s.',
    categories: [...QUIZ_CATEGORIES],
    tags: ['decade-1980s', 'decade-1990s'],
    difficulties: ['easy', 'medium', 'hard'],
    formats: ['mixed'],
    distribution: FAMILY_MIXED_DISTRIBUTION,
    minApproved: 15,
  },
  {
    id: 'food-and-drink',
    name: 'Food and Drink',
    description: 'Cooking, ingredients and famous dishes.',
    categories: ['Food and Drink'],
    tags: [],
    difficulties: ['easy', 'medium', 'hard'],
    formats: ['mixed'],
    distribution: FAMILY_MIXED_DISTRIBUTION,
    minApproved: 15,
  },
  {
    id: 'animal-kingdom',
    name: 'Animal Kingdom',
    description: 'Animals, habitats and natural history.',
    categories: ['Nature and Animals'],
    tags: [],
    difficulties: ['easy', 'medium', 'hard'],
    formats: ['mixed'],
    distribution: FAMILY_MIXED_DISTRIBUTION,
    minApproved: 15,
  },
  {
    id: 'science-and-nature',
    name: 'Science and Nature',
    description: 'Science, space, nature and inventions.',
    categories: ['Science', 'Nature and Animals', 'Space', 'Inventions'],
    tags: [],
    difficulties: ['easy', 'medium', 'hard'],
    formats: ['mixed'],
    distribution: FAMILY_MIXED_DISTRIBUTION,
    minApproved: 20,
  },
  {
    id: 'weird-and-wonderful',
    name: 'Weird and Wonderful',
    description: 'Surprising facts that still have a definite answer.',
    categories: ['Weird and Wonderful Facts'],
    tags: [],
    difficulties: ['easy', 'medium', 'hard'],
    formats: ['mixed'],
    distribution: FAMILY_MIXED_DISTRIBUTION,
    minApproved: 12,
  },
  {
    id: 'christmas-quiz',
    name: 'Christmas Quiz',
    description: 'Seasonal questions for Christmas and winter celebrations.',
    categories: ['Christmas and Seasonal'],
    tags: [],
    difficulties: ['easy', 'medium', 'hard', 'children'],
    formats: ['mixed'],
    distribution: { easy: 0.4, medium: 0.4, hard: 0.2 },
    minApproved: 12,
  },
  {
    id: 'childrens-quiz',
    name: "Children's Quiz",
    description: 'Younger players: shapes, animals, colours and everyday knowledge.',
    categories: [...QUIZ_CATEGORIES],
    tags: ['audience-children'],
    difficulties: ['children'],
    formats: ['mixed'],
    distribution: { children: 1 },
    minApproved: 12,
  },
  {
    id: 'brain-busters',
    name: 'Brain Busters',
    description: 'Hard and expert questions for a tougher quiz.',
    categories: [...QUIZ_CATEGORIES],
    tags: [],
    difficulties: ['hard', 'expert'],
    formats: ['mixed'],
    distribution: { hard: 0.7, expert: 0.3 },
    minApproved: 12,
  },
];

export function quizPackById(id: string): QuizPackDefinition | undefined {
  return QUIZ_PACKS.find((pack) => pack.id === id);
}

export function roundedDistribution(
  quantity: number,
  distribution: Partial<Record<QuizDifficulty, number>>,
): Record<string, number> {
  const entries = Object.entries(distribution).filter((entry): entry is [string, number] => typeof entry[1] === 'number');
  const raw = entries.map(([difficulty, share]) => ({ difficulty, exact: share * quantity }));
  const counts = Object.fromEntries(raw.map((entry) => [entry.difficulty, Math.floor(entry.exact)]));
  let remaining = quantity - Object.values(counts).reduce((sum, value) => sum + value, 0);
  const ranked = [...raw].sort((left, right) => right.exact - Math.floor(right.exact) - (left.exact - Math.floor(left.exact)));
  for (const entry of ranked) {
    if (remaining <= 0) {
      break;
    }
    counts[entry.difficulty] = (counts[entry.difficulty] ?? 0) + 1;
    remaining -= 1;
  }
  return counts;
}

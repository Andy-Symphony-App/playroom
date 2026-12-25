import type { ReservedQuestion } from './engine.js';
import { FAMILY_MIXED_DISTRIBUTION, quizPackById, roundedDistribution } from '@playroom/content';

export interface SelectableQuestion {
  id: string;
  category: string;
  difficulty: string | null;
  prompt: string;
  format: 'multiple' | 'boolean';
  choices: string[];
  correctAnswer: string;
  explanation?: string | undefined;
  lastPlayedAt?: number | null;
  playCount?: number;
  quizTags?: string[];
}

export interface ReservationRequest {
  quantity: number;
  seed: string;
  category?: string;
  difficulty?: string;
  questionFormat?: string;
  packId?: string;
}

export interface ReservationResult {
  questions: ReservedQuestion[];
  requested: Record<string, unknown>;
  actual: Record<string, unknown>;
}

function hashSeed(value: string): number {
  let hash = 2166136261;
  for (const char of value) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function shuffle<T>(items: T[], seed: string): T[] {
  const next = [...items];
  let state = hashSeed(seed) || 1;
  for (let index = next.length - 1; index > 0; index -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const swap = state % (index + 1);
    const current = next[index]!;
    next[index] = next[swap]!;
    next[swap] = current;
  }
  return next;
}

function normalisePrompt(prompt: string): string {
  return prompt.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function similar(left: string, right: string): boolean {
  const a = new Set(normalisePrompt(left).split(' ').filter((word) => word.length > 3));
  const b = new Set(normalisePrompt(right).split(' ').filter((word) => word.length > 3));
  if (a.size === 0 || b.size === 0) {
    return normalisePrompt(left) === normalisePrompt(right);
  }
  let overlap = 0;
  for (const word of a) {
    if (b.has(word)) {
      overlap += 1;
    }
  }
  return overlap >= 3 && overlap / Math.min(a.size, b.size) >= 0.8;
}

function preferUnused(items: SelectableQuestion[], seed: string): SelectableQuestion[] {
  return [...items].sort((left, right) => {
    const leftPlayed = Number((left.playCount ?? 0) > 0);
    const rightPlayed = Number((right.playCount ?? 0) > 0);
    if (leftPlayed !== rightPlayed) {
      return leftPlayed - rightPlayed;
    }
    const leftAt = left.lastPlayedAt ?? 0;
    const rightAt = right.lastPlayedAt ?? 0;
    if (leftAt !== rightAt) {
      return leftAt - rightAt;
    }
    return hashSeed(`${seed}:${left.id}`) - hashSeed(`${seed}:${right.id}`);
  });
}

function familyEligible(item: SelectableQuestion, difficulty: string | undefined, packId: string | undefined): boolean {
  const pack = packId ? quizPackById(packId) : undefined;
  const itemDifficulty = item.difficulty ?? 'medium';
  if (pack) {
    const decadePack = pack.id === '1980s-and-1990s';
    const childrenPack = pack.id === 'childrens-quiz';
    if (decadePack && !pack.tags.some((tag) => item.quizTags?.includes(tag))) {
      return false;
    }
    if (childrenPack && itemDifficulty !== 'children' && !item.quizTags?.includes('audience-children')) {
      return false;
    }
    const allCategoryPack = pack.id === 'family-quiz' || pack.id === 'brain-busters' || childrenPack || decadePack;
    if (!allCategoryPack && pack.categories.length > 0 && !pack.categories.includes(item.category)) {
      return false;
    }
    if (difficulty && difficulty !== 'mixed' && difficulty !== 'family') {
      // Explicit difficulty overrides the pack mix, but pack category/tag filters still apply.
    } else if (!pack.difficulties.includes(itemDifficulty as (typeof pack.difficulties)[number])) {
      return false;
    }
  }
  if (difficulty && difficulty !== 'mixed' && difficulty !== 'family') {
    return itemDifficulty === difficulty;
  }
  if (pack?.id === 'childrens-quiz' || pack?.id === 'brain-busters' || pack?.id === 'christmas-quiz') {
    return pack.difficulties.includes(itemDifficulty as (typeof pack.difficulties)[number]);
  }
  return itemDifficulty === 'easy' || itemDifficulty === 'medium' || itemDifficulty === 'hard';
}

export function filterEligibleQuestions(items: SelectableQuestion[], request: ReservationRequest): SelectableQuestion[] {
  return items.filter((item) => {
    if (request.category && request.category !== 'any' && item.category !== request.category) {
      return false;
    }
    if (request.questionFormat && request.questionFormat !== 'mixed' && item.format !== request.questionFormat) {
      return false;
    }
    return familyEligible(item, request.difficulty, request.packId);
  });
}

export function reserveQuestions(
  items: SelectableQuestion[],
  quantity: number,
  seed: string,
  request: ReservationRequest = { quantity, seed },
): ReservedQuestion[] {
  const eligible = filterEligibleQuestions(items, { ...request, quantity, seed });
  if (eligible.length < quantity) {
    throw new Error('INSUFFICIENT_CONTENT');
  }

  const pack = request.packId ? quizPackById(request.packId) : undefined;
  const mixed = !request.difficulty || request.difficulty === 'mixed' || request.difficulty === 'family';
  const targets = mixed
    ? roundedDistribution(quantity, pack?.distribution ?? FAMILY_MIXED_DISTRIBUTION)
    : { [request.difficulty!]: quantity };

  const selected: SelectableQuestion[] = [];
  const usedCategories = new Map<string, number>();
  let booleanCount = 0;
  const maxBoolean = request.questionFormat === 'boolean' ? quantity : Math.max(1, Math.floor(quantity * 0.3));

  const take = (pool: SelectableQuestion[], needed: number) => {
    const ordered = preferUnused(pool, seed);
    while (needed > 0) {
      let item: SelectableQuestion | undefined;
      for (const candidate of ordered) {
        if (selected.some((entry) => entry.id === candidate.id || similar(entry.prompt, candidate.prompt))) continue;
        if (candidate.format === 'boolean' && booleanCount >= maxBoolean) continue;
        if (item && (candidate.playCount ?? 0) > 0) break;
        if (!item || (usedCategories.get(candidate.category) ?? 0) < (usedCategories.get(item.category) ?? 0)) {
          item = candidate;
        }
        if ((usedCategories.get(item.category) ?? 0) === 0) break;
      }
      if (!item) break;
      const categoryCount = usedCategories.get(item.category) ?? 0;
      selected.push(item);
      usedCategories.set(item.category, categoryCount + 1);
      if (item.format === 'boolean') {
        booleanCount += 1;
      }
      needed -= 1;
    }
    return needed;
  };

  for (const [difficulty, needed] of Object.entries(targets)) {
    const pool = eligible.filter((item) => (item.difficulty ?? 'medium') === difficulty);
    const remaining = take(pool, needed);
    if (remaining > 0) {
      throw new Error(
        `INSUFFICIENT_DISTRIBUTION:${difficulty}:${needed - remaining}/${needed}`,
      );
    }
  }

  if (selected.length < quantity) {
    throw new Error('INSUFFICIENT_CONTENT');
  }

  return shuffle(selected, seed)
    .slice(0, quantity)
    .map((item) => {
      const question = {
        id: item.id,
        category: item.category,
        difficulty: item.difficulty,
        prompt: item.prompt,
        format: item.format,
        choices: shuffle(item.choices, `${seed}:${item.id}`),
        correctAnswer: item.correctAnswer,
      };
      return item.explanation ? { ...question, explanation: item.explanation } : question;
    });
}

export function describeReservation(questions: ReservedQuestion[]): Record<string, unknown> {
  const byDifficulty: Record<string, number> = {};
  const byCategory: Record<string, number> = {};
  const byFormat: Record<string, number> = {};
  for (const question of questions) {
    const difficulty = question.difficulty ?? 'unknown';
    byDifficulty[difficulty] = (byDifficulty[difficulty] ?? 0) + 1;
    byCategory[question.category] = (byCategory[question.category] ?? 0) + 1;
    byFormat[question.format] = (byFormat[question.format] ?? 0) + 1;
  }
  return { byDifficulty, byCategory, byFormat, count: questions.length };
}

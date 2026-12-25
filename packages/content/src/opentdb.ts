import { decodeHtmlEntities } from './decode.js';
import { createDedupeHash } from './hash.js';
import type { ContentItem, TriviaQuestionPayload } from './schemas.js';

export interface OpenTdbQuestion {
  category: string;
  type: 'multiple' | 'boolean';
  difficulty: 'easy' | 'medium' | 'hard';
  question: string;
  correct_answer: string;
  incorrect_answers: string[];
}

export interface OpenTdbResponse {
  response_code: number;
  results?: OpenTdbQuestion[];
  token?: string;
}

export interface OpenTdbClientOptions {
  fetchImpl?: typeof fetch;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  timeoutMs?: number;
  minIntervalMs?: number;
}

export class OpenTdbError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export class OpenTdbClient {
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly timeoutMs: number;
  private readonly minIntervalMs: number;
  private lastRequestAt = 0;

  constructor(options: OpenTdbClientOptions = {}) {
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.now = options.now ?? Date.now;
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.timeoutMs = options.timeoutMs ?? 8000;
    this.minIntervalMs = options.minIntervalMs ?? 5000;
  }

  async requestToken(): Promise<string> {
    const payload = await this.getJson<OpenTdbResponse>('https://opentdb.com/api_token.php?command=request');
    if (!payload.token) {
      throw new OpenTdbError('TOKEN_FAILED', 'Open Trivia DB did not return a session token.');
    }
    return payload.token;
  }

  async fetchQuestions(input: {
    amount: number;
    category?: number | undefined;
    difficulty?: 'easy' | 'medium' | 'hard' | undefined;
    type?: 'multiple' | 'boolean' | undefined;
    token?: string | undefined;
  }): Promise<OpenTdbQuestion[]> {
    const amount = Math.min(Math.max(input.amount, 1), 50);
    const url = new URL('https://opentdb.com/api.php');
    url.searchParams.set('amount', String(amount));
    if (input.category) {
      url.searchParams.set('category', String(input.category));
    }
    if (input.difficulty) {
      url.searchParams.set('difficulty', input.difficulty);
    }
    if (input.type) {
      url.searchParams.set('type', input.type);
    }
    if (input.token) {
      url.searchParams.set('token', input.token);
    }

    const payload = await this.getJson<OpenTdbResponse>(url.toString());
    if (payload.response_code === 5) {
      throw new OpenTdbError('RATE_LIMIT', 'Open Trivia DB rate limit reached.');
    }
    if (payload.response_code === 1) {
      throw new OpenTdbError('NO_RESULTS', 'Open Trivia DB did not have enough questions for that query.');
    }
    if (payload.response_code !== 0) {
      throw new OpenTdbError('PROVIDER_ERROR', `Open Trivia DB returned code ${payload.response_code}.`);
    }
    return payload.results ?? [];
  }

  private async getJson<T>(url: string, attempt = 0): Promise<T> {
    const wait = this.minIntervalMs - (this.now() - this.lastRequestAt);
    if (wait > 0) {
      await this.sleep(wait);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      this.lastRequestAt = this.now();
      const response = await this.fetchImpl(url, { signal: controller.signal });
      if (response.status === 429 && attempt < 3) {
        await this.sleep(this.minIntervalMs * (attempt + 1));
        return this.getJson<T>(url, attempt + 1);
      }
      if (!response.ok) {
        throw new OpenTdbError('HTTP_ERROR', `Open Trivia DB request failed with ${response.status}.`);
      }
      return (await response.json()) as T;
    } catch (error) {
      if (attempt < 2) {
        await this.sleep(this.minIntervalMs);
        return this.getJson<T>(url, attempt + 1);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}

const OPENTDB_CATEGORY_MAP: Record<string, string> = {
  'General Knowledge': 'General Knowledge',
  'Entertainment: Books': 'Literature',
  'Entertainment: Film': 'Film',
  'Entertainment: Music': 'Music',
  'Entertainment: Musicals & Theatres': 'Art and Culture',
  'Entertainment: Television': 'Television',
  'Entertainment: Video Games': 'Technology',
  'Entertainment: Board Games': 'General Knowledge',
  'Science & Nature': 'Science',
  'Science: Computers': 'Technology',
  'Science: Mathematics': 'Science',
  'Science: Gadgets': 'Technology',
  Mythology: 'Art and Culture',
  Sports: 'Sport',
  Geography: 'World Geography',
  History: 'World History',
  Politics: 'General Knowledge',
  Art: 'Art and Culture',
  Celebrities: 'General Knowledge',
  Animals: 'Nature and Animals',
  Vehicles: 'Technology',
  'Entertainment: Comics': 'Art and Culture',
  'Science: Nature': 'Nature and Animals',
  'Entertainment: Japanese Anime & Manga': 'Television',
  'Entertainment: Cartoon & Animations': 'Television',
};

export function mapOpenTdbQuestion(question: OpenTdbQuestion, id: string): ContentItem {
  const prompt = decodeHtmlEntities(question.question);
  const correctAnswer = decodeHtmlEntities(question.correct_answer);
  const sourceCategory = decodeHtmlEntities(question.category);
  const choices = [correctAnswer, ...question.incorrect_answers.map(decodeHtmlEntities)];
  const payload: TriviaQuestionPayload = {
    prompt,
    format: question.type,
    choices,
    correctAnswer,
    sourceCategory,
  };
  const difficulty = question.difficulty;
  return {
    id,
    contentType: 'trivia-question',
    category: OPENTDB_CATEGORY_MAP[sourceCategory] ?? 'General Knowledge',
    difficulty,
    language: 'en',
    regionalRelevance: 'international',
    contentRating: 'all-ages',
    tags: [],
    provider: 'opentdb',
    attribution: 'Open Trivia DB (https://opentdb.com)',
    license: 'CC BY-SA 4.0',
    enabled: true,
    flagged: false,
    usageCount: 0,
    lastPlayedAt: null,
    reviewStatus: 'pending',
    quizTags: ['imported', 'opentdb'],
    dedupeHash: createDedupeHash(['trivia-question', prompt, correctAnswer]),
    payload,
  };
}

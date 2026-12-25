import type { ShakeItConfig } from './config.js';

function createScoreboard(playerIds: string[]): Record<string, number> {
  return Object.fromEntries(playerIds.map((playerId) => [playerId, 0]));
}

function addScore(scores: Record<string, number>, playerId: string, delta: number): Record<string, number> {
  return {
    ...scores,
    [playerId]: Math.max(0, (scores[playerId] ?? 0) + delta),
  };
}

export const SHAKE_IT_INTRO_MS = 2200;
export const SHAKE_IT_HOWTO_MS = 3200;
export const SHAKE_IT_COUNTDOWN_MS = 3000;

export const SHAKE_IT_PHASES = [
  'lobby',
  'intro',
  'howto',
  'countdown',
  'question-intro',
  'buzzers-open',
  'player-locked',
  'answering',
  'validating',
  'buzzer-reopen',
  'reveal',
  'leaderboard',
  'next-question',
  'paused',
  'complete',
  'aborted',
] as const;

export type ShakeItPhase = (typeof SHAKE_IT_PHASES)[number];
export type ShakeItMode = 'solo' | 'multiplayer';

export interface ReservedQuestion {
  id: string;
  category: string;
  difficulty: string | null;
  prompt: string;
  format: 'multiple' | 'boolean';
  choices: string[];
  correctAnswer: string;
  explanation?: string;
}

export interface ShakeItPlayer {
  id: string;
  displayName: string;
  connected: boolean;
}

export interface GameLogEntry {
  at: number;
  type: string;
  detail: string;
}

export interface Ranking {
  playerId: string;
  score: number;
  rank: number;
}

export interface PlayerMatchStats {
  correct: number;
  incorrect: number;
  unanswered: number;
  accuracy: number;
  averageReactionMs: number | null;
  bestReactionMs: number | null;
  reactionTimesMs: number[];
}

export interface SoloPerformance {
  playerId: string;
  score: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  accuracy: number;
  averageReactionMs: number | null;
  bestReactionMs: number | null;
}

export interface PublicShakeItState {
  phase: ShakeItPhase;
  mode: ShakeItMode;
  questionNumber: number;
  questionCount: number;
  questionId: string | null;
  category: string | null;
  difficulty: string | null;
  prompt: string | null;
  format: 'multiple' | 'boolean' | null;
  choices: string[];
  activePlayerId: string | null;
  lockedOutPlayerIds: string[];
  deadlineAt: number | null;
  remainingMs: number | null;
  paused: boolean;
  scores: Record<string, number>;
  lastOutcome: 'correct' | 'incorrect' | 'timeout' | 'nobody' | 'skipped' | null;
  revealedAnswer: string | null;
  revealedExplanation: string | null;
  rankings: Ranking[] | null;
  soloPerformance: SoloPerformance | null;
  audioCue: { id: number; name: string } | null;
  audioVolume: number;
  audioMuted: boolean;
  progression: ShakeItConfig['progression'];
}

export interface PlayerShakeItView {
  phase: ShakeItPhase;
  mode: ShakeItMode;
  canBuzz: boolean;
  canAnswer: boolean;
  lockedOut: boolean;
  activePlayerId: string | null;
  choices: string[];
  score: number;
  questionId: string | null;
  prompt: string | null;
  feedback: 'correct' | 'incorrect' | 'timeout' | null;
  stats: PlayerMatchStats | null;
}

const ALLOWED: Record<ShakeItPhase, ShakeItPhase[]> = {
  lobby: ['intro', 'aborted'],
  intro: ['howto', 'paused', 'aborted'],
  howto: ['countdown', 'paused', 'aborted'],
  countdown: ['question-intro', 'paused', 'aborted'],
  'question-intro': ['buzzers-open', 'paused', 'aborted', 'reveal'],
  'buzzers-open': ['player-locked', 'reveal', 'paused', 'aborted'],
  'player-locked': ['answering', 'paused', 'aborted', 'reveal'],
  answering: ['validating', 'paused', 'aborted', 'reveal'],
  validating: ['reveal', 'buzzer-reopen', 'aborted'],
  'buzzer-reopen': ['buzzers-open', 'reveal', 'aborted'],
  reveal: ['leaderboard', 'paused', 'aborted'],
  leaderboard: ['next-question', 'paused', 'aborted'],
  'next-question': ['question-intro', 'complete', 'aborted'],
  paused: [
    'intro',
    'howto',
    'countdown',
    'question-intro',
    'buzzers-open',
    'player-locked',
    'answering',
    'reveal',
    'leaderboard',
    'aborted',
  ],
  complete: [],
  aborted: [],
};

export class ShakeItError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

interface MutableStats {
  correct: number;
  incorrect: number;
  unanswered: number;
  reactionTimesMs: number[];
}

export class ShakeItMatch {
  private phase: ShakeItPhase = 'lobby';
  private phaseBeforePause: ShakeItPhase | null = null;
  private questionIndex = 0;
  private deadlineAt: number | null = null;
  private pausedRemainingMs: number | null = null;
  private activePlayerId: string | null = null;
  private lockedOut = new Set<string>();
  private buzzedThisQuestion = new Set<string>();
  private answeredThisQuestion = new Set<string>();
  private scoredQuestions = new Set<string>();
  private scores: Record<string, number>;
  private stats: Record<string, MutableStats>;
  private lastOutcome: PublicShakeItState['lastOutcome'] = null;
  private revealedAnswer: string | null = null;
  private audioCue: { id: number; name: string } | null = null;
  private audioSeq = 0;
  private audioVolume = 0.8;
  private audioMuted = false;
  private timeCueSent = false;
  private buzzersOpenedAt: number | null = null;
  readonly mode: ShakeItMode;
  readonly log: GameLogEntry[] = [];
  readonly transitions: Array<{ from: ShakeItPhase; to: ShakeItPhase }> = [];

  constructor(
    readonly config: ShakeItConfig,
    readonly questions: ReservedQuestion[],
    private players: ShakeItPlayer[],
    private readonly now: () => number,
  ) {
    if (questions.length < config.questionQuantity) {
      throw new ShakeItError('INSUFFICIENT_CONTENT', 'Not enough eligible questions to start Shake It!.');
    }
    if (players.length < 1) {
      throw new ShakeItError('NOT_ENOUGH_PLAYERS', 'Shake It! needs at least one connected player.');
    }
    this.mode = players.length === 1 ? 'solo' : 'multiplayer';
    this.scores = createScoreboard(players.map((player) => player.id));
    this.stats = Object.fromEntries(
      players.map((player) => [player.id, { correct: 0, incorrect: 0, unanswered: 0, reactionTimesMs: [] }]),
    );
  }

  start(): void {
    this.transition('intro', SHAKE_IT_INTRO_MS, 'start');
    this.cue('intro');
  }

  tick(): boolean {
    if (this.phase === 'paused' || this.phase === 'complete' || this.phase === 'aborted' || this.phase === 'lobby') {
      return false;
    }
    if (
      !this.timeCueSent &&
      this.deadlineAt !== null &&
      (this.phase === 'buzzers-open' || this.phase === 'answering')
    ) {
      const remaining = this.deadlineAt - this.now();
      if (remaining > 0 && remaining <= 3000) {
        this.timeCueSent = true;
        this.cue('time');
        return true;
      }
    }
    if (this.deadlineAt === null || this.now() < this.deadlineAt) {
      return false;
    }
    this.onDeadline();
    return true;
  }

  buzz(playerId: string, questionId: string, source: 'touch' | 'motion' = 'touch'): void {
    const player = this.requirePlayer(playerId);
    if (this.phase === 'countdown' || this.phase === 'question-intro' || this.phase === 'intro' || this.phase === 'howto') {
      throw new ShakeItError('BUZZ_EARLY', 'Buzzers are not open yet.');
    }
    if (this.phase !== 'buzzers-open') {
      throw new ShakeItError('BUZZ_LATE', 'The buzzer window is closed.');
    }
    const question = this.currentQuestion();
    if (questionId !== question.id) {
      throw new ShakeItError('BUZZ_STALE', 'That buzz belongs to a previous question.');
    }
    if (!player.connected) {
      throw new ShakeItError('BUZZ_INELIGIBLE', 'Disconnected players cannot buzz.');
    }
    if (this.lockedOut.has(playerId) || this.buzzedThisQuestion.has(playerId)) {
      throw new ShakeItError('BUZZ_DUPLICATE', 'That player is already locked out of this question.');
    }
    this.buzzedThisQuestion.add(playerId);
    this.activePlayerId = playerId;
    if (this.buzzersOpenedAt !== null) {
      this.stats[playerId]?.reactionTimesMs.push(Math.max(0, this.now() - this.buzzersOpenedAt));
    }
    this.record('buzz', `${playerId}:${source}:${this.now()}`);
    this.cue('buzz');
    this.transition('player-locked', 600, 'lock');
  }

  answer(playerId: string, questionId: string, choice: string): void {
    if (this.phase !== 'answering') {
      throw new ShakeItError('ANSWER_CLOSED', 'Answers are not being accepted.');
    }
    if (questionId !== this.currentQuestion().id) {
      throw new ShakeItError('ANSWER_STALE', 'That answer belongs to a previous question.');
    }
    if (playerId !== this.activePlayerId) {
      throw new ShakeItError('ANSWER_INELIGIBLE', 'Only the player who buzzed can answer.');
    }
    if (this.answeredThisQuestion.has(playerId)) {
      throw new ShakeItError('ANSWER_DUPLICATE', 'That player has already answered this question.');
    }
    if (!this.currentQuestion().choices.includes(choice)) {
      throw new ShakeItError('ANSWER_INVALID', 'Choose one of the listed answers.');
    }
    this.answeredThisQuestion.add(playerId);
    this.resolveAnswer(choice === this.currentQuestion().correctAnswer, 'incorrect');
  }

  pause(): void {
    if (this.phase === 'paused' || this.phase === 'lobby' || this.phase === 'complete' || this.phase === 'aborted') {
      throw new ShakeItError('INVALID_TRANSITION', 'The game cannot be paused now.');
    }
    this.phaseBeforePause = this.phase;
    this.pausedRemainingMs = this.deadlineAt === null ? null : Math.max(0, this.deadlineAt - this.now());
    this.deadlineAt = null;
    this.setPhase('paused');
  }

  resume(): void {
    if (this.phase !== 'paused' || !this.phaseBeforePause) {
      throw new ShakeItError('INVALID_TRANSITION', 'The game is not paused.');
    }
    const resumePhase = this.phaseBeforePause;
    this.phaseBeforePause = null;
    this.setPhase(resumePhase);
    this.deadlineAt = this.pausedRemainingMs === null ? null : this.now() + this.pausedRemainingMs;
    this.pausedRemainingMs = null;
  }

  skipQuestion(): void {
    if (!['question-intro', 'buzzers-open', 'player-locked', 'answering'].includes(this.phase)) {
      throw new ShakeItError('INVALID_TRANSITION', 'This question cannot be skipped now.');
    }
    this.markUnanswered();
    this.lastOutcome = 'skipped';
    this.revealedAnswer = this.currentQuestion().correctAnswer;
    this.activePlayerId = null;
    this.record('skip', this.currentQuestion().id);
    this.transition('reveal', this.revealDuration(), 'reveal');
  }

  advance(): void {
    if (this.config.progression !== 'manual') {
      throw new ShakeItError('INVALID_TRANSITION', 'This game advances automatically.');
    }
    if (this.phase === 'reveal') {
      this.transition('leaderboard', null, 'leaderboard');
      return;
    }
    if (this.phase === 'leaderboard') {
      this.transition('next-question', 0, 'next');
      this.onDeadline();
      return;
    }
    throw new ShakeItError('INVALID_TRANSITION', 'There is nothing to advance yet.');
  }

  abort(): void {
    if (this.phase === 'complete' || this.phase === 'aborted') {
      return;
    }
    this.activePlayerId = null;
    this.deadlineAt = null;
    this.setPhase('aborted');
    this.record('abort', 'host');
  }

  setAudio(volume: number, muted: boolean): void {
    this.audioVolume = Math.min(1, Math.max(0, volume));
    this.audioMuted = muted;
  }

  setPlayerConnected(playerId: string, connected: boolean): void {
    const player = this.players.find((entry) => entry.id === playerId);
    if (!player) {
      return;
    }
    player.connected = connected;
  }

  currentReservedQuestion(): ReservedQuestion | null {
    return this.questions[this.questionIndex] ?? null;
  }

  getPublicState(): PublicShakeItState {
    const question = ['lobby', 'intro', 'howto', 'countdown'].includes(this.phase)
      ? null
      : this.questions[this.questionIndex] ?? null;
    const showQuestion = question && !['lobby', 'intro', 'howto', 'countdown', 'complete', 'aborted'].includes(this.phase);
    const showChoices = showQuestion && !['question-intro'].includes(this.phase);
    const reveal = ['reveal', 'leaderboard', 'next-question', 'complete'].includes(this.phase);
    return {
      phase: this.phase,
      mode: this.mode,
      questionNumber: Math.min(this.questionIndex + 1, this.questions.length),
      questionCount: this.questions.length,
      questionId: showQuestion ? question.id : null,
      category: showQuestion ? question.category : null,
      difficulty: showQuestion ? question.difficulty : null,
      prompt: showQuestion ? question.prompt : null,
      format: showQuestion ? question.format : null,
      choices: showChoices ? question.choices : [],
      activePlayerId: this.activePlayerId,
      lockedOutPlayerIds: [...this.lockedOut],
      deadlineAt: this.deadlineAt,
      remainingMs: this.remaining(),
      paused: this.phase === 'paused',
      scores: { ...this.scores },
      lastOutcome: this.lastOutcome,
      revealedAnswer: reveal ? this.revealedAnswer : null,
      revealedExplanation: reveal ? this.currentQuestion()?.explanation ?? null : null,
      rankings: this.phase === 'complete' || this.phase === 'leaderboard' ? this.rankings() : null,
      soloPerformance: this.phase === 'complete' && this.mode === 'solo' ? this.soloPerformance() : null,
      audioCue: this.audioCue,
      audioVolume: this.audioVolume,
      audioMuted: this.audioMuted,
      progression: this.config.progression,
    };
  }

  getPlayerView(playerId: string): PlayerShakeItView {
    const publicState = this.getPublicState();
    const answering = this.phase === 'answering' && this.activePlayerId === playerId;
    return {
      phase: this.phase,
      mode: this.mode,
      canBuzz: this.phase === 'buzzers-open' && !this.lockedOut.has(playerId) && !this.buzzedThisQuestion.has(playerId),
      canAnswer: answering,
      lockedOut: this.lockedOut.has(playerId),
      activePlayerId: this.activePlayerId,
      choices: answering ? publicState.choices : [],
      score: this.scores[playerId] ?? 0,
      questionId: publicState.questionId,
      prompt: answering ? publicState.prompt : null,
      feedback:
        this.activePlayerId === playerId && (this.lastOutcome === 'correct' || this.lastOutcome === 'incorrect' || this.lastOutcome === 'timeout')
          ? this.lastOutcome
          : null,
      stats: this.phase === 'complete' ? this.playerStats(playerId) : null,
    };
  }

  getMatchStats(): Record<string, PlayerMatchStats> {
    return Object.fromEntries(this.players.map((player) => [player.id, this.playerStats(player.id)]));
  }

  private onDeadline(): void {
    switch (this.phase) {
      case 'intro':
        this.transition('howto', SHAKE_IT_HOWTO_MS, 'howto');
        this.cue('howto');
        return;
      case 'howto':
        this.transition('countdown', SHAKE_IT_COUNTDOWN_MS, 'countdown');
        this.cue('countdown');
        return;
      case 'countdown':
        this.beginQuestion();
        return;
      case 'question-intro':
        this.openBuzzers();
        return;
      case 'buzzers-open':
        this.markUnanswered();
        this.lastOutcome = 'nobody';
        this.revealedAnswer = this.currentQuestion().correctAnswer;
        this.record('nobody', this.currentQuestion().id);
        this.transition('reveal', this.revealDuration(), 'reveal');
        return;
      case 'player-locked':
        this.timeCueSent = false;
        this.transition('answering', this.config.answerSeconds * 1000, 'answer-window');
        this.cue('countdown');
        return;
      case 'answering':
        if (this.activePlayerId) {
          this.answeredThisQuestion.add(this.activePlayerId);
        }
        this.resolveAnswer(false, 'timeout');
        return;
      case 'reveal':
        if (this.config.progression === 'automatic') {
          this.transition('leaderboard', 4000, 'leaderboard');
          this.cue('round');
        }
        return;
      case 'leaderboard':
        if (this.config.progression === 'automatic') {
          this.transition('next-question', 0, 'next');
          this.onDeadline();
        }
        return;
      case 'next-question':
        if (this.questionIndex >= this.questions.length - 1) {
          this.deadlineAt = null;
          this.setPhase('complete');
          this.cue('complete');
          this.record('complete', 'game');
          return;
        }
        this.questionIndex += 1;
        this.beginQuestion();
        return;
      default:
        return;
    }
  }

  private beginQuestion(): void {
    this.activePlayerId = null;
    this.lockedOut.clear();
    this.buzzedThisQuestion.clear();
    this.answeredThisQuestion.clear();
    this.lastOutcome = null;
    this.revealedAnswer = null;
    this.buzzersOpenedAt = null;
    this.transition('question-intro', this.config.introSeconds * 1000, 'intro');
    this.cue('countdown');
  }

  private openBuzzers(): void {
    this.timeCueSent = false;
    this.buzzersOpenedAt = this.now();
    this.transition('buzzers-open', this.config.buzzerSeconds * 1000, 'buzzers');
    this.cue('buzzers');
  }

  private resolveAnswer(correct: boolean, failure: 'incorrect' | 'timeout'): void {
    this.transition('validating', null, 'validate');
    const playerId = this.activePlayerId;
    const question = this.currentQuestion();
    if (correct && playerId && !this.scoredQuestions.has(question.id)) {
      this.scores = addScore(this.scores, playerId, this.config.pointsCorrect);
      this.scoredQuestions.add(question.id);
      this.lastOutcome = 'correct';
      this.bumpStat(playerId, 'correct');
      this.cue('correct');
    } else if (playerId) {
      if (failure === 'incorrect' && this.config.incorrectPenalty > 0) {
        this.scores = addScore(this.scores, playerId, -this.config.incorrectPenalty);
      }
      this.lockedOut.add(playerId);
      this.lastOutcome = failure;
      this.bumpStat(playerId, failure === 'timeout' ? 'unanswered' : 'incorrect');
      this.cue(failure === 'timeout' ? 'time' : 'incorrect');
    }
    this.record(this.lastOutcome ?? 'answer', playerId ?? 'none');

    const eligibleRemain = this.players.some(
      (player) => player.connected && !this.lockedOut.has(player.id),
    );
    if (!correct && this.mode === 'multiplayer' && this.config.stealOnIncorrect === 'yes' && eligibleRemain) {
      this.activePlayerId = null;
      this.transition('buzzer-reopen', 0, 'reopen');
      this.cue('steal');
      this.openBuzzers();
      return;
    }
    this.revealedAnswer = question.correctAnswer;
    this.transition('reveal', this.revealDuration(), 'reveal');
  }

  private revealDuration(): number | null {
    return this.config.progression === 'automatic' ? 4000 : null;
  }

  private rankings(): Ranking[] {
    const sorted = [...this.players]
      .map((player) => ({ playerId: player.id, score: this.scores[player.id] ?? 0 }))
      .sort((left, right) => right.score - left.score || left.playerId.localeCompare(right.playerId));
    let lastScore: number | null = null;
    let lastRank = 0;
    return sorted.map((entry, index) => {
      const rank = lastScore === entry.score ? lastRank : index + 1;
      lastScore = entry.score;
      lastRank = rank;
      return { ...entry, rank };
    });
  }

  private remaining(): number | null {
    if (this.phase === 'paused') {
      return this.pausedRemainingMs;
    }
    if (this.deadlineAt === null) {
      return null;
    }
    return Math.max(0, this.deadlineAt - this.now());
  }

  private currentQuestion(): ReservedQuestion {
    const question = this.questions[this.questionIndex];
    if (!question) {
      throw new ShakeItError('NO_QUESTION', 'There is no active question.');
    }
    return question;
  }

  private requirePlayer(playerId: string): ShakeItPlayer {
    const player = this.players.find((entry) => entry.id === playerId);
    if (!player) {
      throw new ShakeItError('UNAUTHENTICATED', 'Only joined players can buzz.');
    }
    return player;
  }

  private transition(to: ShakeItPhase, durationMs: number | null, cue?: string): void {
    const from = this.phase;
    if (from !== to && !ALLOWED[from].includes(to) && !(from === 'lobby' && to === 'intro')) {
      throw new ShakeItError('INVALID_TRANSITION', `Cannot move from ${from} to ${to}.`);
    }
    this.setPhase(to);
    this.deadlineAt = durationMs === null ? null : this.now() + durationMs;
    if (cue === 'start') {
      this.cue('start');
    }
  }

  private setPhase(to: ShakeItPhase): void {
    if (this.phase !== to) {
      this.transitions.push({ from: this.phase, to });
      this.phase = to;
    }
  }

  private cue(name: string): void {
    this.audioSeq += 1;
    this.audioCue = { id: this.audioSeq, name };
  }

  private record(type: string, detail: string): void {
    this.log.push({ at: this.now(), type, detail });
  }

  private bumpStat(playerId: string, key: 'correct' | 'incorrect' | 'unanswered'): void {
    const stats = this.stats[playerId];
    if (stats) {
      stats[key] += 1;
    }
  }

  private markUnanswered(): void {
    if (this.mode !== 'solo') {
      return;
    }
    const playerId = this.players[0]?.id;
    if (!playerId || this.answeredThisQuestion.has(playerId)) {
      return;
    }
    this.bumpStat(playerId, 'unanswered');
  }

  private playerStats(playerId: string): PlayerMatchStats {
    const stats = this.stats[playerId] ?? { correct: 0, incorrect: 0, unanswered: 0, reactionTimesMs: [] };
    const answered = stats.correct + stats.incorrect + stats.unanswered;
    const reactions = stats.reactionTimesMs;
    return {
      correct: stats.correct,
      incorrect: stats.incorrect,
      unanswered: stats.unanswered,
      accuracy: answered === 0 ? 0 : stats.correct / Math.max(this.questions.length, 1),
      averageReactionMs: reactions.length ? Math.round(reactions.reduce((sum, value) => sum + value, 0) / reactions.length) : null,
      bestReactionMs: reactions.length ? Math.min(...reactions) : null,
      reactionTimesMs: [...reactions],
    };
  }

  private soloPerformance(): SoloPerformance | null {
    const player = this.players[0];
    if (!player) {
      return null;
    }
    const stats = this.playerStats(player.id);
    return {
      playerId: player.id,
      score: this.scores[player.id] ?? 0,
      correct: stats.correct,
      incorrect: stats.incorrect,
      unanswered: stats.unanswered,
      accuracy: stats.accuracy,
      averageReactionMs: stats.averageReactionMs,
      bestReactionMs: stats.bestReactionMs,
    };
  }
}

export function canTransition(from: ShakeItPhase, to: ShakeItPhase): boolean {
  return ALLOWED[from].includes(to);
}

export function scoringKey(config: ShakeItConfig): string {
  return [
    config.pointsCorrect,
    config.incorrectPenalty,
    config.stealOnIncorrect,
    config.buzzerSeconds,
    config.answerSeconds,
  ].join(':');
}

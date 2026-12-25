import type { WordMischiefConfig } from './config.js';
import { allocateWordBank, assembleMessage, isReusableConnector, PUNCTUATION_TILES, type WordTile } from './allocate.js';
import { REUSABLE_CONNECTORS } from './vocabulary.js';
import type { ReservedPrompt } from './select.js';
import { createRng, shuffleInPlace } from './rng.js';
import type { ContentPreferences } from '@playroom/content';

export const WORD_MISCHIEF_INTRO_MS = 2400;
export const WORD_MISCHIEF_HOWTO_MS = 3600;
export const WORD_MISCHIEF_ROUND_INTRO_MS = 2200;
export const WORD_MISCHIEF_PROMPT_MS = 4000;
export const WORD_MISCHIEF_LOCK_MS = 1200;

export const WORD_MISCHIEF_PHASES = [
  'intro',
  'howto',
  'round-intro',
  'prompt',
  'writing',
  'submission-lock',
  'reveal',
  'voting',
  'author-reveal',
  'round-score',
  'leaderboard',
  'complete',
  'paused',
  'aborted',
] as const;

export type WordMischiefPhase = (typeof WORD_MISCHIEF_PHASES)[number];
export type WordMischiefMode = 'solo' | 'creative' | 'competitive';

export class WordMischiefError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface WordMischiefPlayer {
  id: string;
  displayName: string;
  connected: boolean;
  householdProfileId: string | null;
}

export interface DraftState {
  tileIds: string[];
  history: string[][];
}

export interface LockedSubmission {
  id: string;
  playerId: string;
  tileIds: string[];
  text: string;
}

export interface PublicAnonymousSubmission {
  id: string;
  text: string;
  authorId: string | null;
  authorName: string | null;
  votes: number | null;
  points: number | null;
}

export interface PublicWordMischiefState {
  gameId: 'word-mischief';
  phase: WordMischiefPhase;
  mode: WordMischiefMode;
  roundNumber: number;
  roundCount: number;
  prompt: string | null;
  deadlineAt: number | null;
  remainingMs: number | null;
  paused: boolean;
  scores: Record<string, number>;
  rankings: Array<{ playerId: string; score: number; rank: number }> | null;
  submittedPlayerIds: string[];
  votedPlayerIds: string[];
  submissions: PublicAnonymousSubmission[];
  currentSubmissionIndex: number | null;
  submissionCount: number;
  roundWinnerIds: string[];
  competitive: boolean;
  audioCue: { id: number; name: string } | null;
  audioVolume: number;
  audioMuted: boolean;
  progression: string;
  questionNumber: number;
  questionCount: number;
  questionId: string | null;
  category: string | null;
  difficulty: string | null;
  format: null;
  choices: string[];
  activePlayerId: string | null;
  lockedOutPlayerIds: string[];
  lastOutcome: null;
  revealedAnswer: string | null;
  revealedExplanation: string | null;
  soloPerformance: null;
}

export interface PlayerWordMischiefView {
  gameId: 'word-mischief';
  phase: WordMischiefPhase;
  mode: WordMischiefMode;
  prompt: string | null;
  tiles: WordTile[];
  reusableConnectors: string[];
  draftTileIds: string[];
  submitted: boolean;
  redrawsLeft: number;
  canWrite: boolean;
  canVote: boolean;
  voted: boolean;
  voteOptions: Array<{ id: string; text: string; mine: boolean }>;
  score: number;
  questionId: string | null;
}

interface PlayerRoundState {
  tiles: WordTile[];
  draft: DraftState;
  submitted: boolean;
  redrawsLeft: number;
  voteSubmissionId: string | null;
}

export class WordMischiefMatch {
  readonly config: WordMischiefConfig;
  private readonly prompts: ReservedPrompt[];
  private readonly players: Map<string, WordMischiefPlayer>;
  private readonly now: () => number;
  private readonly preferences: ContentPreferences;
  private readonly vocabularyPreferences: ContentPreferences;
  private readonly householdNames: string[];
  private readonly customVocabulary: string[];
  private readonly seed: string;
  private phase: WordMischiefPhase = 'intro';
  private pausedFrom: WordMischiefPhase | null = null;
  private roundIndex = 0;
  private deadlineAt: number | null = null;
  private remainingMs: number | null = null;
  private scores: Record<string, number>;
  private roundState = new Map<string, PlayerRoundState>();
  private submissions: LockedSubmission[] = [];
  private presentationOrder: string[] = [];
  private currentSubmissionIndex = 0;
  private roundWinnerIds: string[] = [];
  private audioCue: { id: number; name: string } | null = null;
  private audioVolume = 0.8;
  private audioMuted = false;
  private cueSerial = 0;
  readonly mode: WordMischiefMode;

  constructor(
    config: WordMischiefConfig,
    prompts: ReservedPrompt[],
    players: WordMischiefPlayer[],
    options: {
      now?: () => number;
      preferences: ContentPreferences;
      /** Word tiles may be rated independently of prompts; defaults to the prompt preferences. */
      vocabularyPreferences?: ContentPreferences;
      householdNames?: string[];
      customVocabulary?: string[];
      seed: string;
    },
  ) {
    this.config = config;
    this.prompts = prompts;
    this.players = new Map(players.map((player) => [player.id, { ...player }]));
    this.now = options.now ?? Date.now;
    this.preferences = options.preferences;
    this.vocabularyPreferences = options.vocabularyPreferences ?? options.preferences;
    this.householdNames = options.householdNames ?? [];
    this.customVocabulary = options.customVocabulary ?? [];
    this.seed = options.seed;
    this.scores = Object.fromEntries(players.map((player) => [player.id, 0]));
    this.mode = players.length <= 1 ? 'solo' : players.length === 2 ? 'creative' : 'competitive';
  }

  start(): void {
    this.enterPhase('intro', WORD_MISCHIEF_INTRO_MS, 'intro');
  }

  tick(): boolean {
    if (this.phase === 'paused' || this.phase === 'complete' || this.phase === 'aborted') {
      return false;
    }
    if (this.deadlineAt === null || this.now() < this.deadlineAt) {
      return false;
    }
    this.advanceTimedPhase();
    return true;
  }

  pause(): void {
    if (this.phase === 'paused' || this.phase === 'complete' || this.phase === 'aborted') {
      throw new WordMischiefError('INVALID_PHASE', 'The game cannot be paused now.');
    }
    this.pausedFrom = this.phase;
    this.remainingMs = this.deadlineAt === null ? null : Math.max(0, this.deadlineAt - this.now());
    this.deadlineAt = null;
    this.phase = 'paused';
  }

  resume(): void {
    if (this.phase !== 'paused' || !this.pausedFrom) {
      throw new WordMischiefError('INVALID_PHASE', 'The game is not paused.');
    }
    this.phase = this.pausedFrom;
    this.pausedFrom = null;
    this.deadlineAt = this.remainingMs === null ? null : this.now() + this.remainingMs;
    this.remainingMs = null;
  }

  skip(): void {
    if (this.phase === 'writing') {
      this.lockSubmissions();
      return;
    }
    if (this.phase === 'voting') {
      this.closeVoting();
      return;
    }
    if (this.phase === 'reveal') {
      this.advanceReveal();
      return;
    }
    this.advanceTimedPhase();
  }

  advance(): void {
    if (this.phase === 'reveal') {
      this.advanceReveal();
      return;
    }
    if (this.config.progression === 'manual' && (this.phase === 'author-reveal' || this.phase === 'round-score' || this.phase === 'leaderboard')) {
      this.advanceTimedPhase();
      return;
    }
    throw new WordMischiefError('INVALID_PHASE', 'There is nothing to advance yet.');
  }

  abort(): void {
    this.phase = 'aborted';
    this.deadlineAt = null;
    this.remainingMs = null;
  }

  setAudio(volume: number, muted: boolean): void {
    this.audioVolume = volume;
    this.audioMuted = muted;
  }

  setPlayerConnected(playerId: string, connected: boolean): void {
    const player = this.players.get(playerId);
    if (player) {
      player.connected = connected;
    }
    if (this.phase === 'writing' && this.allEligibleSubmitted()) {
      this.lockSubmissions();
    }
    if (this.phase === 'voting' && this.allEligibleVoted()) {
      this.closeVoting();
    }
  }

  saveDraft(playerId: string, tileIds: string[]): void {
    const state = this.requireWriter(playerId);
    this.assertOwnedTiles(state, tileIds);
    state.draft.history.push([...state.draft.tileIds]);
    state.draft.tileIds = [...tileIds];
  }

  redraw(playerId: string, tileIds?: string[]): void {
    const state = this.requireWriter(playerId);
    if (state.redrawsLeft <= 0) {
      throw new WordMischiefError('NO_REDRAWS', 'No redraws remaining.');
    }
    const used = new Set(state.draft.tileIds);
    const selectedUnused = new Set((tileIds ?? []).filter((id) => !used.has(id)));
    const kept = state.tiles.filter((tile) => used.has(tile.id) || (selectedUnused.size > 0 && !selectedUnused.has(tile.id)));
    const random = createRng(`${this.seed}:${this.roundIndex}:${playerId}:redraw:${state.redrawsLeft}`);
    const replacement = allocateWordBank(
      {
        playerId,
        roundId: `${this.currentPrompt()?.id ?? 'round'}-redraw-${state.redrawsLeft}`,
        seed: this.seed,
        allowance: this.config.wordAllowance,
        preferences: this.vocabularyPreferences,
        householdNames: this.householdNames,
        customVocabulary: this.customVocabulary,
        promptText: this.currentPrompt()?.text,
        format: this.currentPrompt()?.format,
        themes: this.currentPrompt()?.themes,
      },
      random,
    );
    const unusedReplacement = replacement.filter((tile) => !kept.some((entry) => entry.value === tile.value));
    state.tiles = [...kept, ...unusedReplacement].slice(0, this.config.wordAllowance);
    const remaining = new Set(state.tiles.map((tile) => tile.id));
    state.draft.tileIds = state.draft.tileIds.filter(
      (tileId) =>
        remaining.has(tileId) ||
        PUNCTUATION_TILES.includes(tileId as (typeof PUNCTUATION_TILES)[number]) ||
        isReusableConnector(tileId),
    );
    state.redrawsLeft -= 1;
  }

  submit(playerId: string, tileIds: string[]): void {
    const state = this.requireWriter(playerId);
    this.assertOwnedTiles(state, tileIds);
    state.draft.tileIds = [...tileIds];
    state.submitted = true;
    if (this.allEligibleSubmitted()) {
      this.lockSubmissions();
    }
  }

  vote(playerId: string, submissionId: string): void {
    if (this.phase !== 'voting') {
      throw new WordMischiefError('INVALID_PHASE', 'Voting is closed.');
    }
    if (!this.votingOpen()) {
      throw new WordMischiefError('NOT_COMPETITIVE', 'Voting needs at least two answers.');
    }
    const player = this.players.get(playerId);
    const state = this.roundState.get(playerId);
    if (!player?.connected || !state) {
      throw new WordMischiefError('NOT_ELIGIBLE', 'That player cannot vote.');
    }
    if (state.voteSubmissionId) {
      throw new WordMischiefError('DUPLICATE_VOTE', 'A vote has already been cast.');
    }
    const submission = this.submissions.find((entry) => entry.id === submissionId);
    if (!submission) {
      throw new WordMischiefError('UNKNOWN_SUBMISSION', 'That submission is not in this round.');
    }
    if (submission.playerId === playerId && !this.selfVoteAllowed()) {
      throw new WordMischiefError('SELF_VOTE', 'Players cannot vote for their own submission.');
    }
    state.voteSubmissionId = submissionId;
    if (this.allEligibleVoted()) {
      this.closeVoting();
    }
  }

  getPublicState(): PublicWordMischiefState {
    const revealAuthors = this.phase === 'author-reveal' || this.phase === 'round-score' || this.phase === 'leaderboard' || this.phase === 'complete';
    const showVotes = revealAuthors && this.votingOpen();
    const presented = this.presentedSubmissions();
    return {
      gameId: 'word-mischief',
      phase: this.phase === 'paused' ? 'paused' : this.phase,
      mode: this.mode,
      roundNumber: Math.min(this.roundIndex + 1, this.config.roundCount),
      roundCount: this.config.roundCount,
      prompt: this.currentPrompt()?.text ?? null,
      deadlineAt: this.deadlineAt,
      remainingMs: this.remainingMs,
      paused: this.phase === 'paused',
      scores: { ...this.scores },
      rankings: this.phase === 'leaderboard' || this.phase === 'complete' ? this.rankings() : null,
      submittedPlayerIds: [...this.roundState.entries()].filter(([, state]) => state.submitted).map(([id]) => id),
      votedPlayerIds: [...this.roundState.entries()].filter(([, state]) => Boolean(state.voteSubmissionId)).map(([id]) => id),
      submissions: presented.map((submission) => {
        const player = this.players.get(submission.playerId);
        const votes = showVotes ? this.voteCount(submission.id) : null;
        return {
          id: submission.id,
          text: submission.text,
          authorId: revealAuthors ? submission.playerId : null,
          authorName: revealAuthors ? (player?.displayName ?? 'Player') : null,
          votes,
          points: showVotes ? (votes ?? 0) * this.config.pointsPerVote + (this.roundWinnerIds.includes(submission.playerId) ? this.config.winnerBonus : 0) : null,
        };
      }),
      currentSubmissionIndex: this.phase === 'reveal' ? this.currentSubmissionIndex : null,
      submissionCount: this.submissions.length,
      roundWinnerIds: revealAuthors ? [...this.roundWinnerIds] : [],
      competitive: this.votingOpen(),
      audioCue: this.audioCue,
      audioVolume: this.audioVolume,
      audioMuted: this.audioMuted,
      progression: this.config.progression,
      questionNumber: Math.min(this.roundIndex + 1, this.config.roundCount),
      questionCount: this.config.roundCount,
      questionId: this.currentPrompt()?.id ?? null,
      category: 'Word Mischief',
      difficulty: null,
      format: null,
      choices: [],
      activePlayerId: null,
      lockedOutPlayerIds: [],
      lastOutcome: null,
      revealedAnswer: null,
      revealedExplanation: null,
      soloPerformance: null,
    };
  }

  getPlayerView(playerId: string): PlayerWordMischiefView {
    const state = this.roundState.get(playerId);
    const writing = this.phase === 'writing';
    return {
      gameId: 'word-mischief',
      phase: this.phase,
      mode: this.mode,
      prompt: this.currentPrompt()?.text ?? null,
      tiles: state?.tiles ?? [],
      reusableConnectors: [...REUSABLE_CONNECTORS],
      draftTileIds: state?.draft.tileIds ?? [],
      submitted: Boolean(state?.submitted),
      redrawsLeft: state?.redrawsLeft ?? 0,
      canWrite: writing && this.phase !== 'paused' && !state?.submitted,
      canVote: this.phase === 'voting' && this.votingOpen() && Boolean(state) && !state?.voteSubmissionId,
      voted: Boolean(state?.voteSubmissionId),
      voteOptions:
        this.phase === 'voting'
          ? this.presentedSubmissions()
              .filter((submission) => this.selfVoteAllowed() || submission.playerId !== playerId)
              .map((submission) => ({ id: submission.id, text: submission.text, mine: submission.playerId === playerId }))
          : [],
      score: this.scores[playerId] ?? 0,
      questionId: this.currentPrompt()?.id ?? null,
    };
  }

  private enterPhase(phase: WordMischiefPhase, durationMs: number | null, cue?: string): void {
    this.phase = phase;
    this.remainingMs = null;
    this.deadlineAt = durationMs === null ? null : this.now() + durationMs;
    if (cue) {
      this.cueSerial += 1;
      this.audioCue = { id: this.cueSerial, name: cue };
    }
  }

  private advanceTimedPhase(): void {
    switch (this.phase) {
      case 'intro':
        this.enterPhase('howto', WORD_MISCHIEF_HOWTO_MS, 'howto');
        return;
      case 'howto':
        this.beginRound();
        return;
      case 'round-intro':
        this.enterPhase('prompt', WORD_MISCHIEF_PROMPT_MS, 'prompt');
        return;
      case 'prompt':
        this.enterPhase('writing', this.config.writingSeconds * 1000, 'writing');
        return;
      case 'writing':
        this.lockSubmissions();
        return;
      case 'submission-lock':
        this.beginRevealOrResult();
        return;
      case 'reveal':
        if (this.config.progression === 'automatic') {
          this.advanceReveal();
        }
        return;
      case 'voting':
        this.closeVoting();
        return;
      case 'author-reveal':
        this.enterPhase('round-score', this.config.progression === 'manual' ? null : 3500, 'round');
        return;
      case 'round-score':
        this.enterPhase('leaderboard', this.config.progression === 'manual' ? null : 4000, 'leaderboard');
        return;
      case 'leaderboard':
        this.finishOrNextRound();
        return;
      default:
        return;
    }
  }

  private beginRound(): void {
    this.roundState = new Map();
    this.submissions = [];
    this.presentationOrder = [];
    this.currentSubmissionIndex = 0;
    this.roundWinnerIds = [];
    const prompt = this.currentPrompt();
    for (const player of this.players.values()) {
      const random = createRng(`${this.seed}:${prompt?.id ?? this.roundIndex}:${player.id}`);
      this.roundState.set(player.id, {
        tiles: allocateWordBank(
          {
            playerId: player.id,
            roundId: prompt?.id ?? `round-${this.roundIndex}`,
            seed: this.seed,
            allowance: this.config.wordAllowance,
            preferences: this.vocabularyPreferences,
            householdNames: this.householdNames,
            customVocabulary: this.customVocabulary,
            promptText: prompt?.text,
            format: prompt?.format,
            themes: prompt?.themes,
          },
          random,
        ),
        draft: { tileIds: [], history: [] },
        submitted: false,
        redrawsLeft: this.config.redrawAllowance,
        voteSubmissionId: null,
      });
    }
    this.enterPhase('round-intro', WORD_MISCHIEF_ROUND_INTRO_MS, 'round');
  }

  private lockSubmissions(): void {
    const entries: Omit<LockedSubmission, 'id'>[] = [];
    for (const [playerId, state] of this.roundState.entries()) {
      const text = assembleMessage(this.tilesFor(state, state.draft.tileIds));
      if (text.length === 0) {
        continue;
      }
      entries.push({
        playerId,
        tileIds: [...state.draft.tileIds],
        text,
      });
      state.submitted = true;
    }
    const random = createRng(`${this.seed}:present:${this.roundIndex}`);
    // Assign public IDs after shuffling so they cannot encode the authors' join order.
    this.submissions = shuffleInPlace(entries, random).map((entry, index) => ({
      ...entry,
      id: `s-${this.roundIndex}-${index + 1}`,
    }));
    this.presentationOrder = this.submissions.map((submission) => submission.id);
    this.currentSubmissionIndex = 0;
    this.enterPhase('submission-lock', WORD_MISCHIEF_LOCK_MS, 'lock');
  }

  private beginRevealOrResult(): void {
    if (this.submissions.length === 0) {
      this.roundWinnerIds = [];
      this.enterPhase('round-score', this.config.progression === 'manual' ? null : 3000, 'round');
      return;
    }
    this.enterPhase('reveal', this.config.progression === 'automatic' ? 6000 : null, 'reveal');
  }

  private advanceReveal(): void {
    if (this.currentSubmissionIndex < this.presentationOrder.length - 1) {
      this.currentSubmissionIndex += 1;
      this.deadlineAt = this.config.progression === 'automatic' ? this.now() + 6000 : null;
      this.cueSerial += 1;
      this.audioCue = { id: this.cueSerial, name: 'reveal' };
      return;
    }
    if (this.votingOpen()) {
      this.enterPhase('voting', this.config.votingSeconds * 1000, 'voting');
      return;
    }
    this.roundWinnerIds = [];
    this.enterPhase('author-reveal', this.config.progression === 'manual' ? null : 3500, 'reveal');
  }

  private closeVoting(): void {
    const tallies = new Map<string, number>();
    for (const submission of this.submissions) {
      tallies.set(submission.id, 0);
    }
    for (const state of this.roundState.values()) {
      if (state.voteSubmissionId) {
        tallies.set(state.voteSubmissionId, (tallies.get(state.voteSubmissionId) ?? 0) + 1);
      }
    }
    let best = 0;
    for (const [submissionId, votes] of tallies.entries()) {
      const submission = this.submissions.find((entry) => entry.id === submissionId);
      if (!submission) {
        continue;
      }
      this.scores[submission.playerId] = (this.scores[submission.playerId] ?? 0) + votes * this.config.pointsPerVote;
      if (votes > best) {
        best = votes;
      }
    }
    this.roundWinnerIds =
      best === 0
        ? []
        : this.submissions.filter((submission) => (tallies.get(submission.id) ?? 0) === best).map((submission) => submission.playerId);
    for (const winnerId of this.roundWinnerIds) {
      this.scores[winnerId] = (this.scores[winnerId] ?? 0) + this.config.winnerBonus;
    }
    this.enterPhase('author-reveal', this.config.progression === 'manual' ? null : 4000, 'reveal');
  }

  private finishOrNextRound(): void {
    if (this.roundIndex + 1 >= this.config.roundCount) {
      this.enterPhase('complete', null, 'complete');
      return;
    }
    this.roundIndex += 1;
    this.beginRound();
  }

  private presentedSubmissions(): LockedSubmission[] {
    if (this.phase === 'reveal') {
      const visibleIds = this.presentationOrder.slice(0, this.currentSubmissionIndex + 1);
      return visibleIds
        .map((id) => this.submissions.find((submission) => submission.id === id))
        .filter((submission): submission is LockedSubmission => Boolean(submission));
    }
    if (
      this.phase === 'voting' ||
      this.phase === 'author-reveal' ||
      this.phase === 'round-score' ||
      this.phase === 'leaderboard' ||
      this.phase === 'complete'
    ) {
      return this.presentationOrder
        .map((id) => this.submissions.find((submission) => submission.id === id))
        .filter((submission): submission is LockedSubmission => Boolean(submission));
    }
    return [];
  }

  private currentPrompt(): ReservedPrompt | null {
    return this.prompts[this.roundIndex] ?? null;
  }

  private requireWriter(playerId: string): PlayerRoundState {
    if (this.phase !== 'writing') {
      throw new WordMischiefError('WRITING_CLOSED', 'Writing is closed.');
    }
    const player = this.players.get(playerId);
    const state = this.roundState.get(playerId);
    if (!player || !state) {
      throw new WordMischiefError('UNKNOWN_PLAYER', 'That player is not in this match.');
    }
    if (state.submitted) {
      throw new WordMischiefError('ALREADY_SUBMITTED', 'That submission is already locked.');
    }
    return state;
  }

  private assertOwnedTiles(state: PlayerRoundState, tileIds: string[]): void {
    const owned = new Set(state.tiles.map((tile) => tile.id));
    const seen = new Set<string>();
    for (const tileId of tileIds) {
      if (PUNCTUATION_TILES.includes(tileId as (typeof PUNCTUATION_TILES)[number])) {
        continue;
      }
      if (isReusableConnector(tileId)) {
        const word = tileId.slice('connector:'.length);
        if (!(REUSABLE_CONNECTORS as readonly string[]).includes(word)) {
          throw new WordMischiefError('INVALID_TILE', 'That connector is not available.');
        }
        continue;
      }
      if (!owned.has(tileId)) {
        throw new WordMischiefError('INVALID_TILE', 'That tile is not in this player bank.');
      }
      if (seen.has(tileId)) {
        throw new WordMischiefError('DUPLICATE_TILE', 'A tile can only be used once.');
      }
      seen.add(tileId);
    }
  }

  private tilesFor(state: PlayerRoundState, tileIds: string[]): Array<{ value: string; category?: string }> {
    return tileIds.map((tileId) => {
      if (PUNCTUATION_TILES.includes(tileId as (typeof PUNCTUATION_TILES)[number])) {
        return { value: tileId, category: 'punctuation' };
      }
      if (isReusableConnector(tileId)) {
        return { value: tileId.slice('connector:'.length), category: 'connector' };
      }
      const tile = state.tiles.find((entry) => entry.id === tileId);
      if (tile?.category) {
        return { value: tile.value, category: tile.category };
      }
      return { value: tile?.value ?? '' };
    });
  }

  private allEligibleSubmitted(): boolean {
    return [...this.players.values()]
      .filter((player) => player.connected)
      .every((player) => this.roundState.get(player.id)?.submitted);
  }

  private allEligibleVoted(): boolean {
    if (!this.votingOpen()) {
      return true;
    }
    return [...this.players.values()]
      .filter((player) => player.connected)
      .every(
        (player) =>
          Boolean(this.roundState.get(player.id)?.voteSubmissionId) ||
          (!this.selfVoteAllowed() && !this.submissions.some((submission) => submission.playerId !== player.id)),
      );
  }

  /** Every multiplayer round with at least two answers ends with a favourite-answer vote. */
  private votingOpen(): boolean {
    return this.mode !== 'solo' && this.submissions.length >= 2;
  }

  /** With two players, banning self-votes would force each vote, so own answers are allowed and a split is a tie. */
  private selfVoteAllowed(): boolean {
    return this.mode === 'creative';
  }

  private voteCount(submissionId: string): number {
    return [...this.roundState.values()].filter((state) => state.voteSubmissionId === submissionId).length;
  }

  private rankings(): Array<{ playerId: string; score: number; rank: number }> {
    const ordered = [...this.players.keys()]
      .map((playerId) => ({ playerId, score: this.scores[playerId] ?? 0 }))
      .sort((left, right) => right.score - left.score || left.playerId.localeCompare(right.playerId));
    let rank = 1;
    return ordered.map((entry, index) => {
      if (index > 0 && entry.score < ordered[index - 1]!.score) {
        rank = index + 1;
      }
      return { ...entry, rank };
    });
  }
}

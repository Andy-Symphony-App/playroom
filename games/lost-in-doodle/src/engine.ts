import {
  DRAWING_COLOURS,
  STANDARD_TOOLS,
  emptyArtwork,
  isBlankArtwork,
  parseArtwork,
  type Artwork,
  type DrawingTools,
} from '@playroom/drawing';
import { contributorIndex, stageKind } from './assignment.js';
import {
  CHALLENGE_LABELS,
  DOODLE_CHALLENGES,
  PLOT_TWISTS,
  challengeInstruction,
  type DoodleChallengeId,
} from './challenges.js';
import type { DoodleConfig } from './config.js';
import { createRng, shuffleInPlace } from './rng.js';
import type { ReservedDoodlePrompt } from './select.js';

export const DOODLE_PHASES = [
  'intro',
  'howto',
  'set-start',
  'draw',
  'write',
  'set-complete',
  'premiere-intro',
  'premiere-story',
  'awards-vote',
  'awards-results',
  'gallery',
  'complete',
  'aborted',
] as const;

export type DoodlePhase = (typeof DOODLE_PHASES)[number];

// These phases have no deadline, so the host must be offered a button to move on.
const MANUAL_PHASES: ReadonlySet<DoodlePhase> = new Set(['premiere-intro', 'premiere-story', 'awards-results', 'gallery']);
export type DoodleMode = 'practice' | 'party';
export type AwardCategory = 'questionable-artist' | 'lost-in-translation' | 'plot-twist' | 'best-picture';

export const AWARD_LABELS: Record<AwardCategory, string> = {
  'questionable-artist': 'Questionable Artist',
  'lost-in-translation': 'Lost in Translation',
  'plot-twist': 'Plot Twist of the Night',
  'best-picture': 'Best Picture',
};

const MISSING_DRAWING_LABEL = 'No sketch arrived';
const MISSING_TEXT = 'The story took an unexpected pause. Continue from this missing page.';
const HIDDEN_TEXT = 'This page was hidden.';
const MAX_SENTENCE = 160;
const SPEED_MS = 15_000;
const AWARDS_MS = 45_000;
const TRANSITION_MS = 900;

export class DoodleError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface DoodlePlayer {
  id: string;
  displayName: string;
  connected: boolean;
  householdProfileId: string | null;
}

export interface DoodleChallenge {
  id: DoodleChallengeId;
  label: string;
  instruction: string;
  twist: string | null;
  skipped: boolean;
  colour: string | null;
}

interface Assignment {
  id: string;
  playerId: string;
  storyIndex: number;
  stageIndex: number;
  kind: 'draw' | 'write';
  challenge: DoodleChallenge | null;
  draftArtwork: Artwork | null;
  draftText: string;
  draftRevision: number;
  submitted: boolean;
  individualDeadlineAt: number | null;
}

interface Contribution {
  id: string;
  assignmentId: string;
  authorId: string;
  authorName: string;
  kind: 'draw' | 'write';
  artwork: Artwork | null;
  text: string | null;
  challenge: DoodleChallenge | null;
  source: 'player' | 'draft' | 'missing';
  hidden: boolean;
}

interface Story {
  id: string;
  promptId: string;
  promptText: string;
  contributions: Contribution[];
  revealed: boolean;
}

interface SetState {
  id: string;
  roster: DoodlePlayer[];
  permutation: string[];
  stories: Story[];
  assignments: Assignment[];
}

export interface PublicDoodleStep {
  kind: 'prompt' | 'draw' | 'write' | 'overview';
  label: string;
  prompt?: string;
  text?: string;
  artwork?: Artwork | null;
  missing?: boolean;
  hidden?: boolean;
  authorName?: string | null;
  challengeLabel?: string | null;
  contributionId?: string;
}

export interface PublicDoodleStory {
  id: string;
  index: number;
  title: string;
  prompt: string;
  panelCount: number;
  contributors: string[];
  steps: PublicDoodleStep[];
}

export interface PublicDoodleState {
  gameId: 'lost-in-doodle';
  phase: DoodlePhase;
  mode: DoodleMode;
  practice: boolean;
  questionNumber: number;
  questionCount: number;
  questionId: string | null;
  category: string | null;
  difficulty: string | null;
  prompt: string | null;
  format: null;
  choices: string[];
  activePlayerId: string | null;
  lockedOutPlayerIds: string[];
  deadlineAt: number | null;
  remainingMs: number | null;
  paused: boolean;
  scores: Record<string, number>;
  lastOutcome: null;
  revealedAnswer: null;
  revealedExplanation: null;
  rankings: null;
  soloPerformance: null;
  audioCue: { id: number; name: string } | null;
  audioVolume: number;
  audioMuted: boolean;
  progression: string;
  roundNumber: number;
  roundCount: number;
  submittedPlayerIds: string[];
  doodle: {
    setIndex: number;
    setCount: number;
    stageIndex: number;
    storyLength: number;
    finishedPlayerIds: string[];
    playerStatuses: Array<{ playerId: string; displayName: string; finished: boolean }>;
    premiere: {
      storyIndex: number;
      storyCount: number;
      stepIndex: number;
      stepCount: number;
      title: string | null;
      current: PublicDoodleStep | null;
      previousThumb: PublicDoodleStep | null;
      replayRevision: number;
      skipAnimation: boolean;
    } | null;
    awards: {
      categories: Array<{ id: AwardCategory; label: string; candidates: Array<{ id: string; label: string; text?: string; artwork?: Artwork | null }> }>;
      votesIn: number;
      eligibleVotes: number;
      results?: Array<{ category: AwardCategory; label: string; winners: Array<{ id: string; label: string; votes: number }> }>;
    } | null;
    gallery: PublicDoodleStory[];
    durationHint: string;
  };
}

export interface PlayerDoodleView {
  gameId: 'lost-in-doodle';
  phase: DoodlePhase;
  mode: DoodleMode;
  canBuzz: false;
  canAnswer: false;
  lockedOut: false;
  activePlayerId: null;
  choices: string[];
  score: number;
  questionId: string | null;
  prompt: string | null;
  feedback: null;
  stats: null;
  doodle: {
    assignmentId: string | null;
    kind: 'draw' | 'write' | null;
    prompt: string | null;
    previousArtwork: Artwork | null;
    previousText: string | null;
    previousMissing: boolean;
    challenge: DoodleChallenge | null;
    tools: DrawingTools;
    draftArtwork: Artwork | null;
    draftText: string;
    draftRevision: number;
    submitted: boolean;
    canDraw: boolean;
    canWrite: boolean;
    canSkipChallenge: boolean;
    individualDeadlineAt: number | null;
    finalWriting: boolean;
    practice: boolean;
    canVote: boolean;
    voted: boolean;
    voteCategories: Array<{ id: AwardCategory; label: string; candidates: Array<{ id: string; label: string }> }>;
    gallery: PublicDoodleStory[];
  };
}

function token(prefix: string, n: number): string {
  return `${prefix}-${n.toString(36)}`;
}

function clampSentence(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, MAX_SENTENCE);
}

export class DoodleMatch {
  readonly config: DoodleConfig;
  private phase: DoodlePhase = 'intro';
  private paused = false;
  private pausedAt: number | null = null;
  private deadlineAt: number | null = null;
  private remainingMs: number | null = null;
  private audioCue: { id: number; name: string } | null = null;
  private audioVolume = 0.8;
  private audioMuted = false;
  private cueId = 0;
  private serial = 1;
  private setIndex = 0;
  private stageIndex = 0;
  private sets: SetState[] = [];
  private usedPromptIds = new Set<string>();
  private promptQueue: ReservedDoodlePrompt[];
  private premiereOrder: number[] = [];
  private premiereStoryIndex = 0;
  private premiereStepIndex = 0;
  private replayRevision = 0;
  private skipAnimation = false;
  private ballots = new Map<string, Partial<Record<AwardCategory, string | null>>>();
  private lockedVoters = new Set<string>();
  private random: () => number;

  constructor(
    config: DoodleConfig,
    prompts: ReservedDoodlePrompt[],
    private players: DoodlePlayer[],
    seed: string,
    private readonly now: () => number = Date.now,
  ) {
    this.config = config;
    this.promptQueue = [...prompts];
    this.random = createRng(seed);
  }

  start(): void {
    this.phase = 'intro';
    this.setDeadline(this.config.introSeconds * 1000);
    this.cue('intro');
  }

  tick(): boolean {
    if (this.paused || this.phase === 'complete' || this.phase === 'aborted') return false;
    const now = this.now();
    let changed = false;
    if (this.phase === 'draw') {
      for (const assignment of this.currentSet().assignments) {
        if (!assignment.submitted && assignment.individualDeadlineAt && now >= assignment.individualDeadlineAt) {
          this.lockAssignment(assignment, 'draft');
          changed = true;
        }
      }
    }
    if (this.deadlineAt && now >= this.deadlineAt) {
      this.advanceTimed();
      return true;
    }
    if ((this.phase === 'draw' || this.phase === 'write') && this.allSubmitted()) {
      this.advanceTimed();
      return true;
    }
    if (this.phase === 'awards-vote' && this.lockedVoters.size >= this.players.length) {
      this.finishAwards();
      return true;
    }
    return changed;
  }

  pause(): void {
    if (this.paused || this.phase === 'complete' || this.phase === 'aborted') return;
    this.paused = true;
    this.pausedAt = this.now();
    this.remainingMs = this.deadlineAt ? Math.max(0, this.deadlineAt - this.now()) : null;
  }

  resume(): void {
    if (!this.paused) return;
    const pausedFor = this.pausedAt ? this.now() - this.pausedAt : 0;
    this.paused = false;
    this.pausedAt = null;
    if (this.remainingMs !== null) this.deadlineAt = this.now() + this.remainingMs;
    this.remainingMs = null;
    for (const assignment of this.currentSetOrNull()?.assignments ?? []) {
      if (assignment.individualDeadlineAt) assignment.individualDeadlineAt += pausedFor;
    }
  }

  abort(): void {
    this.phase = 'aborted';
    this.deadlineAt = null;
    this.paused = false;
  }

  setAudio(volume: number, muted: boolean): void {
    this.audioVolume = volume;
    this.audioMuted = muted;
  }

  setPlayerConnected(playerId: string, connected: boolean): void {
    const player = this.players.find((entry) => entry.id === playerId);
    if (player) player.connected = connected;
    for (const set of this.sets) {
      const roster = set.roster.find((entry) => entry.id === playerId);
      if (roster) roster.connected = connected;
    }
  }

  advance(): void {
    if (this.paused) throw new DoodleError('PAUSED', 'Resume the game before moving on.');
    if (this.phase === 'intro' || this.phase === 'howto' || this.phase === 'set-start' || this.phase === 'set-complete') {
      this.advanceTimed();
      return;
    }
    if (this.phase === 'premiere-intro') {
      this.beginPremiereStory();
      return;
    }
    if (this.phase === 'premiere-story') {
      this.nextPremiereStep();
      return;
    }
    if (this.phase === 'awards-results') {
      this.phase = 'gallery';
      this.deadlineAt = null;
      this.cue('complete');
      return;
    }
    if (this.phase === 'gallery') {
      this.phase = 'complete';
      this.deadlineAt = null;
      return;
    }
    throw new DoodleError('CANNOT_ADVANCE', 'This stage moves on automatically.');
  }

  skip(): void {
    if (this.phase === 'draw' || this.phase === 'write') {
      this.finishStage();
      return;
    }
    this.advance();
  }

  extend(seconds: 15 | 30 = 15): void {
    if (this.phase !== 'draw' && this.phase !== 'write') {
      throw new DoodleError('EXTEND_UNAVAILABLE', 'Time can only be added during drawing or writing.');
    }
    if (this.paused) throw new DoodleError('PAUSED', 'Resume the game before adding time.');
    const extra = seconds * 1000;
    this.deadlineAt = (this.deadlineAt ?? this.now()) + extra;
    for (const assignment of this.currentSet().assignments) {
      if (assignment.individualDeadlineAt && !assignment.submitted) assignment.individualDeadlineAt += extra;
    }
  }

  finishStage(): void {
    if (this.phase !== 'draw' && this.phase !== 'write') {
      throw new DoodleError('STAGE_LOCKED', 'There is no open drawing or writing stage.');
    }
    for (const assignment of this.currentSet().assignments) {
      if (!assignment.submitted) this.lockAssignment(assignment, 'draft');
    }
    this.advanceTimed();
  }

  previous(): void {
    if (this.phase !== 'premiere-story') throw new DoodleError('PREMIERE_ONLY', 'Previous is only available during the premiere.');
    if (this.premiereStepIndex > 0) {
      this.premiereStepIndex -= 1;
      this.skipAnimation = false;
      return;
    }
    if (this.premiereStoryIndex > 0) {
      this.premiereStoryIndex -= 1;
      this.premiereStepIndex = this.config.storyLength + 1;
      this.markRevealed();
    }
  }

  replay(): void {
    if (this.phase !== 'premiere-story') throw new DoodleError('PREMIERE_ONLY', 'Replay is only available during the premiere.');
    this.replayRevision += 1;
    this.skipAnimation = false;
  }

  skipReplay(): void {
    if (this.phase !== 'premiere-story') throw new DoodleError('PREMIERE_ONLY', 'Skip animation is only available during the premiere.');
    this.skipAnimation = true;
    this.replayRevision += 1;
  }

  hideContribution(contributionId: string): void {
    const contribution = this.findContribution(contributionId);
    if (!contribution) throw new DoodleError('UNKNOWN_CONTRIBUTION', 'That page is not in this game.');
    if (!this.contributionIsPublic(contributionId)) {
      throw new DoodleError('NOT_REVEALED', 'Hide a page only after it has been revealed.');
    }
    contribution.hidden = true;
  }

  skipAwards(): void {
    if (this.phase !== 'awards-vote' && this.phase !== 'awards-results') {
      throw new DoodleError('AWARDS_UNAVAILABLE', 'Awards are not open.');
    }
    this.phase = 'gallery';
    this.deadlineAt = null;
    this.cue('complete');
  }

  saveDraft(playerId: string, assignmentId: string, revision: number, artwork: unknown, text: string | undefined): void {
    const assignment = this.requireOpenAssignment(playerId, assignmentId);
    if (revision < assignment.draftRevision) {
      throw new DoodleError('STALE_DRAFT', 'A newer draft is already saved.');
    }
    if (assignment.kind === 'draw') {
      assignment.draftArtwork = parseArtwork(artwork ?? emptyArtwork());
    } else {
      assignment.draftText = clampSentence(text ?? '');
    }
    assignment.draftRevision = revision;
  }

  submit(playerId: string, assignmentId: string, revision: number, artwork: unknown, text: string | undefined, blankConfirmed = false): void {
    const assignment = this.currentSet().assignments.find((entry) => entry.id === assignmentId && entry.playerId === playerId);
    if (!assignment) throw new DoodleError('UNKNOWN_ASSIGNMENT', 'That page is not assigned to you.');
    if (assignment.submitted) return;
    this.requireOpenAssignment(playerId, assignmentId);
    if (assignment.kind === 'draw') {
      const parsed = parseArtwork(artwork ?? assignment.draftArtwork ?? emptyArtwork());
      if (isBlankArtwork(parsed) && !blankConfirmed) {
        throw new DoodleError('BLANK_DRAWING', 'Confirm a blank drawing before submitting.');
      }
      assignment.draftArtwork = parsed;
    } else {
      const sentence = clampSentence(text ?? assignment.draftText);
      if (!sentence) throw new DoodleError('EMPTY_SENTENCE', 'Write a sentence before submitting.');
      assignment.draftText = sentence;
    }
    assignment.draftRevision = Math.max(assignment.draftRevision, revision);
    this.lockAssignment(assignment, 'player');
  }

  skipChallenge(playerId: string, assignmentId: string): void {
    const assignment = this.requireOpenAssignment(playerId, assignmentId);
    if (!assignment.challenge || assignment.challenge.skipped) return;
    if (assignment.challenge.id === 'speed-sketch' && assignment.submitted) {
      throw new DoodleError('CHALLENGE_LOCKED', 'That speed sketch is already finished.');
    }
    assignment.challenge = { ...assignment.challenge, skipped: true, colour: null };
    assignment.individualDeadlineAt = null;
  }

  chooseColour(playerId: string, assignmentId: string, colour: string): void {
    const assignment = this.requireOpenAssignment(playerId, assignmentId);
    if (!assignment.challenge || assignment.challenge.skipped || assignment.challenge.id !== 'one-colour') {
      throw new DoodleError('COLOUR_UNLOCKED', 'This drawing does not lock a single colour.');
    }
    if (!(DRAWING_COLOURS as readonly string[]).includes(colour)) {
      throw new DoodleError('INVALID_COLOUR', 'Choose a colour from the drawing palette.');
    }
    assignment.challenge = { ...assignment.challenge, colour };
  }

  vote(playerId: string, category: AwardCategory, candidateId: string | null): void {
    if (this.phase !== 'awards-vote') throw new DoodleError('VOTING_CLOSED', 'Awards voting is closed.');
    if (this.lockedVoters.has(playerId)) throw new DoodleError('VOTE_LOCKED', 'Your awards vote is already locked.');
    const current = this.ballots.get(playerId) ?? {};
    current[category] = candidateId;
    this.ballots.set(playerId, current);
  }

  lockVote(playerId: string): void {
    if (this.phase !== 'awards-vote') throw new DoodleError('VOTING_CLOSED', 'Awards voting is closed.');
    this.lockedVoters.add(playerId);
  }

  inspectSchedule(): Array<{ setIndex: number; permutation: string[]; stories: Array<{ promptId: string; authors: string[] }> }> {
    return this.sets.map((set, setIndex) => ({
      setIndex,
      permutation: [...set.permutation],
      stories: set.stories.map((story, storyIndex) => ({
        promptId: story.promptId,
        authors: Array.from({ length: this.config.storyLength }, (_, stage) => set.permutation[contributorIndex(storyIndex, stage, set.permutation.length)]!),
      })),
    }));
  }

  getPublicState(): PublicDoodleState {
    const set = this.currentSetOrNull();
    const finished = set?.assignments.filter((assignment) => assignment.submitted).map((assignment) => assignment.playerId) ?? [];
    return {
      gameId: 'lost-in-doodle',
      phase: this.phase,
      mode: this.players.length === 1 ? 'practice' : 'party',
      practice: this.players.length === 1,
      questionNumber: this.stageIndex + 1,
      questionCount: this.config.storyLength,
      questionId: set?.stories[0]?.id ?? null,
      category: null,
      difficulty: null,
      prompt: this.publicPrompt(),
      format: null,
      choices: [],
      activePlayerId: null,
      lockedOutPlayerIds: [],
      deadlineAt: this.paused ? null : this.deadlineAt,
      remainingMs: this.paused ? this.remainingMs : this.deadlineAt ? Math.max(0, this.deadlineAt - this.now()) : null,
      paused: this.paused,
      scores: {},
      lastOutcome: null,
      revealedAnswer: null,
      revealedExplanation: null,
      rankings: null,
      soloPerformance: null,
      audioCue: this.audioCue,
      audioVolume: this.audioVolume,
      audioMuted: this.audioMuted,
      progression: MANUAL_PHASES.has(this.phase) ? 'manual' : 'automatic',
      roundNumber: this.setIndex + 1,
      roundCount: this.config.setCount,
      submittedPlayerIds: finished,
      doodle: {
        setIndex: this.setIndex,
        setCount: this.config.setCount,
        stageIndex: this.stageIndex,
        storyLength: this.config.storyLength,
        finishedPlayerIds: finished,
        playerStatuses: this.players.map((player) => ({
          playerId: player.id,
          displayName: player.displayName,
          finished: finished.includes(player.id),
        })),
        premiere: this.publicPremiere(),
        awards: this.publicAwards(),
        gallery: this.publicGallery(),
        durationHint: this.players.length === 1 ? 'Solo practice' : `${this.players.length} players`,
      },
    };
  }

  getPlayerView(playerId: string): PlayerDoodleView {
    const assignment = this.currentSetOrNull()?.assignments.find((entry) => entry.playerId === playerId) ?? null;
    const previous = assignment ? this.previousContribution(assignment) : null;
    const tools = this.toolsFor(assignment);
    const open = (this.phase === 'draw' || this.phase === 'write') && assignment && !assignment.submitted && !this.paused;
    return {
      gameId: 'lost-in-doodle',
      phase: this.phase,
      mode: this.players.length === 1 ? 'practice' : 'party',
      canBuzz: false,
      canAnswer: false,
      lockedOut: false,
      activePlayerId: null,
      choices: [],
      score: 0,
      questionId: assignment?.id ?? null,
      prompt: assignment?.kind === 'draw' && assignment.stageIndex === 0 ? this.storyFor(assignment)?.promptText ?? null : previous?.text ?? null,
      feedback: null,
      stats: null,
      doodle: {
        assignmentId: assignment?.id ?? null,
        kind: assignment?.kind ?? null,
        prompt: assignment?.kind === 'draw' && assignment.stageIndex === 0 ? this.storyFor(assignment)?.promptText ?? null : null,
        previousArtwork: assignment?.kind === 'write' ? previous?.artwork ?? emptyArtwork() : null,
        previousText: assignment?.kind === 'draw' && assignment.stageIndex > 0 ? previous?.text ?? MISSING_TEXT : null,
        previousMissing: previous?.source === 'missing',
        challenge: assignment?.challenge && !assignment.challenge.skipped ? assignment.challenge : null,
        tools,
        draftArtwork: assignment?.draftArtwork ?? null,
        draftText: assignment?.draftText ?? '',
        draftRevision: assignment?.draftRevision ?? 0,
        submitted: Boolean(assignment?.submitted),
        canDraw: Boolean(open && assignment?.kind === 'draw'),
        canWrite: Boolean(open && assignment?.kind === 'write'),
        canSkipChallenge: Boolean(open && assignment?.challenge && !assignment.challenge.skipped),
        individualDeadlineAt: assignment?.individualDeadlineAt ?? null,
        finalWriting: Boolean(assignment?.kind === 'write' && assignment.stageIndex === this.config.storyLength - 1),
        practice: this.players.length === 1,
        canVote: this.phase === 'awards-vote' && !this.lockedVoters.has(playerId),
        voted: this.lockedVoters.has(playerId),
        voteCategories: this.publicAwards()?.categories.map((category) => ({
          id: category.id,
          label: category.label,
          candidates: category.candidates.map((candidate) => ({ id: candidate.id, label: candidate.label })),
        })) ?? [],
        gallery: this.publicGallery(),
      },
    };
  }

  completedStories(): PublicDoodleStory[] {
    return this.publicGallery();
  }

  private publicPrompt(): string | null {
    if (this.phase === 'intro') return 'Draw it. Continue someone else\'s story. Watch everything go wrong.';
    if (this.phase === 'howto') return 'You only see the page just before yours. The television keeps every secret until the premiere.';
    if (this.phase === 'draw') return 'Drawing…';
    if (this.phase === 'write') return this.stageIndex === this.config.storyLength - 1 ? 'Give the story an ending.' : 'What happens next?';
    if (this.phase === 'premiere-intro') return 'It\'s premiere time!';
    if (this.phase === 'gallery' || this.phase === 'complete') return 'That\'s a wrap!';
    return null;
  }

  private publicPremiere(): PublicDoodleState['doodle']['premiere'] {
    if (this.phase !== 'premiere-story' && this.phase !== 'premiere-intro' && this.phase !== 'awards-vote' && this.phase !== 'awards-results' && this.phase !== 'gallery' && this.phase !== 'complete') {
      return null;
    }
    if (this.phase === 'premiere-intro') {
      return {
        storyIndex: 0,
        storyCount: this.premiereOrder.length,
        stepIndex: 0,
        stepCount: this.config.storyLength + 2,
        title: null,
        current: null,
        previousThumb: null,
        replayRevision: this.replayRevision,
        skipAnimation: this.skipAnimation,
      };
    }
    const story = this.currentPremiereStory();
    if (!story) return null;
    const steps = this.storySteps(story, this.premiereStepIndex);
    return {
      storyIndex: this.premiereStoryIndex,
      storyCount: this.premiereOrder.length,
      stepIndex: this.premiereStepIndex,
      stepCount: this.config.storyLength + 2,
      title: story.promptText,
      current: steps[this.premiereStepIndex] ?? steps.at(-1) ?? null,
      previousThumb: this.premiereStepIndex > 0 ? steps[this.premiereStepIndex - 1] ?? null : null,
      replayRevision: this.replayRevision,
      skipAnimation: this.skipAnimation,
    };
  }

  private publicAwards(): PublicDoodleState['doodle']['awards'] {
    if (this.phase !== 'awards-vote' && this.phase !== 'awards-results') return null;
    const categories = this.awardCategories();
    const awards: NonNullable<PublicDoodleState['doodle']['awards']> = {
      categories,
      votesIn: this.lockedVoters.size,
      eligibleVotes: this.players.length,
    };
    if (this.phase === 'awards-results') {
      awards.results = categories.flatMap((category) => {
        const tally = new Map<string, number>();
        for (const ballot of this.ballots.values()) {
          const choice = ballot[category.id];
          if (choice) tally.set(choice, (tally.get(choice) ?? 0) + 1);
        }
        if (tally.size === 0) return [];
        const top = Math.max(...tally.values());
        return [{
          category: category.id,
          label: category.label,
          winners: category.candidates.filter((candidate) => tally.get(candidate.id) === top).map((candidate) => ({
            id: candidate.id,
            label: candidate.label,
            votes: top,
          })),
        }];
      });
    }
    return awards;
  }

  private publicGallery(): PublicDoodleStory[] {
    return this.sets.flatMap((set, setIndex) =>
      set.stories.flatMap((story, storyIndex) => {
        if (!story.revealed && this.phase !== 'gallery' && this.phase !== 'complete') return [];
        if (!story.revealed) return [];
        return [this.exportStory(story, setIndex * set.stories.length + storyIndex)];
      }),
    );
  }

  private exportStory(story: Story, index: number): PublicDoodleStory {
    return {
      id: story.id,
      index,
      title: story.promptText,
      prompt: story.promptText,
      panelCount: story.contributions.length,
      contributors: [...new Set(story.contributions.map((entry) => entry.authorName))],
      steps: this.storySteps(story, this.config.storyLength + 1),
    };
  }

  private storySteps(story: Story, through: number): PublicDoodleStep[] {
    const steps: PublicDoodleStep[] = [{ kind: 'prompt', label: 'The Beginning', prompt: story.promptText }];
    story.contributions.forEach((contribution, index) => {
      if (index + 1 > through) return;
      steps.push(this.publicContribution(contribution, index));
    });
    if (through >= this.config.storyLength + 1) {
      steps.push({ kind: 'overview', label: 'The whole story' });
    }
    return steps;
  }

  private publicContribution(contribution: Contribution, index: number): PublicDoodleStep {
    const labels = ['The Beginning', 'The Interpretation', 'The Complication', 'The Ending'];
    const label = index === this.config.storyLength - 1 ? 'The Ending' : labels[index] ?? `Page ${index + 1}`;
    if (contribution.hidden) {
      const hidden: PublicDoodleStep = {
        kind: contribution.kind,
        label,
        artwork: contribution.kind === 'draw' ? emptyArtwork() : null,
        hidden: true,
        missing: true,
        authorName: null,
        challengeLabel: null,
        contributionId: contribution.id,
      };
      if (contribution.kind === 'write') hidden.text = HIDDEN_TEXT;
      return hidden;
    }
    const visible: PublicDoodleStep = {
      kind: contribution.kind,
      label,
      artwork: contribution.kind === 'draw' ? contribution.artwork ?? emptyArtwork() : null,
      missing: contribution.source === 'missing',
      hidden: false,
      authorName: contribution.authorName,
      challengeLabel: contribution.challenge && !contribution.challenge.skipped ? contribution.challenge.label : null,
      contributionId: contribution.id,
    };
    if (contribution.kind === 'write') visible.text = contribution.text ?? MISSING_TEXT;
    return visible;
  }

  private awardCategories(): NonNullable<PublicDoodleState['doodle']['awards']>['categories'] {
    const stories = this.sets.flatMap((set) => set.stories.filter((story) => story.revealed));
    const drawings = stories.flatMap((story) => story.contributions.filter((entry) => entry.kind === 'draw' && !entry.hidden && entry.source !== 'missing'));
    const writings = stories.flatMap((story) => story.contributions.filter((entry) => entry.kind === 'write' && !entry.hidden && entry.source !== 'missing'));
    const twists = stories.flatMap((story) => story.contributions.filter((entry) => entry.challenge?.id === 'plot-twist' && !entry.hidden));
    const categories: NonNullable<PublicDoodleState['doodle']['awards']>['categories'] = [];
    if (drawings.length) {
      categories.push({
        id: 'questionable-artist',
        label: AWARD_LABELS['questionable-artist'],
        candidates: drawings.map((entry) => ({ id: entry.id, label: entry.authorName, artwork: entry.artwork })),
      });
    }
    if (writings.length) {
      categories.push({
        id: 'lost-in-translation',
        label: AWARD_LABELS['lost-in-translation'],
        candidates: writings.map((entry) => ({ id: entry.id, label: entry.text ?? MISSING_TEXT, text: entry.text ?? MISSING_TEXT })),
      });
    }
    const twistCandidates = twists.length ? twists : writings;
    if (twistCandidates.length) {
      categories.push({
        id: 'plot-twist',
        label: AWARD_LABELS['plot-twist'],
        candidates: twistCandidates.map((entry) => {
          const candidate: { id: string; label: string; text?: string; artwork?: Artwork | null } = {
            id: entry.id,
            label: entry.text ?? entry.challenge?.instruction ?? entry.authorName,
            artwork: entry.artwork,
          };
          if (entry.text) candidate.text = entry.text;
          return candidate;
        }),
      });
    }
    if (stories.length) {
      categories.push({
        id: 'best-picture',
        label: AWARD_LABELS['best-picture'],
        candidates: stories.map((story) => ({ id: story.id, label: story.promptText })),
      });
    }
    return categories;
  }

  private advanceTimed(): void {
    if (this.phase === 'intro') {
      this.phase = 'howto';
      this.setDeadline(this.config.introSeconds * 1000);
      this.cue('howto');
      return;
    }
    if (this.phase === 'howto' || this.phase === 'set-complete') {
      if (this.phase === 'set-complete' && this.setIndex + 1 < this.config.setCount) {
        this.setIndex += 1;
      }
      this.beginSet();
      return;
    }
    if (this.phase === 'set-start') {
      this.beginStage(0);
      return;
    }
    if (this.phase === 'draw' || this.phase === 'write') {
      for (const assignment of this.currentSet().assignments) {
        if (!assignment.submitted) this.lockAssignment(assignment, 'draft');
      }
      if (this.stageIndex + 1 < this.config.storyLength) {
        this.beginStage(this.stageIndex + 1);
        return;
      }
      this.phase = 'set-complete';
      this.setDeadline(TRANSITION_MS);
      this.cue('lock');
      if (this.setIndex + 1 >= this.config.setCount) {
        this.phase = 'premiere-intro';
        this.deadlineAt = null;
        this.preparePremiere();
        this.cue('reveal');
      }
      return;
    }
    if (this.phase === 'awards-vote') {
      this.finishAwards();
    }
  }

  private beginSet(): void {
    const roster = this.players.map((player) => ({ ...player }));
    const permutation = shuffleInPlace(roster.map((player) => player.id), this.random);
    const stories: Story[] = permutation.map(() => {
      const prompt = this.nextPrompt();
      return {
        id: token('story', this.serial++),
        promptId: prompt.id,
        promptText: prompt.text,
        contributions: [],
        revealed: false,
      };
    });
    this.sets[this.setIndex] = {
      id: token('set', this.setIndex + 1),
      roster,
      permutation,
      stories,
      assignments: [],
    };
    this.stageIndex = 0;
    this.phase = 'set-start';
    this.setDeadline(TRANSITION_MS);
    this.cue('round');
  }

  private beginStage(stageIndex: number): void {
    this.stageIndex = stageIndex;
    const set = this.currentSet();
    const kind = stageKind(stageIndex);
    set.assignments = set.permutation.map((playerId, playerIndex) => {
      const storyIndex = (playerIndex - stageIndex + set.permutation.length * 8) % set.permutation.length;
      const assignment: Assignment = {
        id: token('asg', this.serial++),
        playerId,
        storyIndex,
        stageIndex,
        kind,
        challenge: kind === 'draw' ? this.maybeChallenge(stageIndex) : null,
        draftArtwork: kind === 'draw' ? emptyArtwork() : null,
        draftText: '',
        draftRevision: 0,
        submitted: false,
        individualDeadlineAt: null,
      };
      if (assignment.challenge?.id === 'speed-sketch') {
        assignment.individualDeadlineAt = this.now() + SPEED_MS;
      }
      return assignment;
    });
    this.phase = kind;
    const seconds = kind === 'draw' ? this.config.drawingSeconds : this.config.writingSeconds;
    this.setDeadline(seconds * 1000);
    this.cue(kind === 'draw' ? 'prompt' : 'writing');
  }

  private maybeChallenge(stageIndex: number): DoodleChallenge | null {
    if (this.config.challenges === 'off' || stageIndex === 0) return null;
    if (this.random() > 0.25) return null;
    const id = DOODLE_CHALLENGES[Math.floor(this.random() * DOODLE_CHALLENGES.length)]!;
    const twist = id === 'plot-twist' ? PLOT_TWISTS[Math.floor(this.random() * PLOT_TWISTS.length)]! : null;
    return {
      id,
      label: CHALLENGE_LABELS[id],
      instruction: challengeInstruction(id, twist ?? undefined),
      twist,
      skipped: false,
      colour: null,
    };
  }

  private lockAssignment(assignment: Assignment, source: 'player' | 'draft'): void {
    if (assignment.submitted) return;
    assignment.submitted = true;
    const set = this.currentSet();
    const story = set.stories[assignment.storyIndex]!;
    const player = set.roster.find((entry) => entry.id === assignment.playerId);
    const missing = assignment.kind === 'draw'
      ? isBlankArtwork(assignment.draftArtwork) && source !== 'player'
      : !assignment.draftText;
    story.contributions[assignment.stageIndex] = {
      id: token('page', this.serial++),
      assignmentId: assignment.id,
      authorId: assignment.playerId,
      authorName: player?.displayName ?? 'Player',
      kind: assignment.kind,
      artwork: assignment.kind === 'draw' ? (missing ? emptyArtwork() : assignment.draftArtwork ?? emptyArtwork()) : null,
      text: assignment.kind === 'write' ? (missing ? MISSING_TEXT : assignment.draftText) : assignment.kind === 'draw' && missing ? MISSING_DRAWING_LABEL : null,
      challenge: assignment.challenge,
      source: missing ? 'missing' : source,
      hidden: false,
    };
  }

  private preparePremiere(): void {
    const stories = this.sets.flatMap((set) => set.stories);
    this.premiereOrder = shuffleInPlace(stories.map((_, index) => index), this.random);
    this.premiereStoryIndex = 0;
    this.premiereStepIndex = 0;
  }

  private beginPremiereStory(): void {
    this.phase = 'premiere-story';
    this.premiereStepIndex = 0;
    this.deadlineAt = null;
    this.skipAnimation = false;
    this.cue('reveal');
  }

  private nextPremiereStep(): void {
    const lastStep = this.config.storyLength + 1;
    if (this.premiereStepIndex < lastStep) {
      this.premiereStepIndex += 1;
      this.skipAnimation = false;
      this.markRevealed();
      return;
    }
    this.markRevealed();
    if (this.premiereStoryIndex + 1 < this.premiereOrder.length) {
      this.premiereStoryIndex += 1;
      this.premiereStepIndex = 0;
      this.skipAnimation = false;
      return;
    }
    if (this.config.awards === 'on' && this.players.length > 1) {
      this.phase = 'awards-vote';
      this.setDeadline(AWARDS_MS);
      this.cue('voting');
      return;
    }
    this.phase = 'gallery';
    this.deadlineAt = null;
    this.cue('complete');
  }

  private finishAwards(): void {
    this.phase = 'awards-results';
    this.deadlineAt = null;
    this.cue('leaderboard');
  }

  private markRevealed(): void {
    const story = this.currentPremiereStory();
    if (story && this.premiereStepIndex >= this.config.storyLength + 1) {
      story.revealed = true;
    }
  }

  private currentPremiereStory(): Story | null {
    const stories = this.sets.flatMap((set) => set.stories);
    const index = this.premiereOrder[this.premiereStoryIndex];
    return index === undefined ? null : stories[index] ?? null;
  }

  private nextPrompt(): ReservedDoodlePrompt {
    const unused = this.promptQueue.find((prompt) => !this.usedPromptIds.has(prompt.id));
    const prompt = unused ?? this.promptQueue[this.usedPromptIds.size % Math.max(1, this.promptQueue.length)];
    if (!prompt) throw new DoodleError('INSUFFICIENT_CONTENT', 'Lost in Doodle needs more opening prompts.');
    this.usedPromptIds.add(prompt.id);
    return prompt;
  }

  private currentSet(): SetState {
    const set = this.sets[this.setIndex];
    if (!set) throw new DoodleError('NO_SET', 'No story set is active.');
    return set;
  }

  private currentSetOrNull(): SetState | null {
    return this.sets[this.setIndex] ?? this.sets.at(-1) ?? null;
  }

  private storyFor(assignment: Assignment): Story | null {
    return this.currentSetOrNull()?.stories[assignment.storyIndex] ?? null;
  }

  private previousContribution(assignment: Assignment): Contribution | null {
    if (assignment.stageIndex === 0) return null;
    return this.storyFor(assignment)?.contributions[assignment.stageIndex - 1] ?? null;
  }

  private toolsFor(assignment: Assignment | null): DrawingTools {
    if (!assignment?.challenge || assignment.challenge.skipped) return STANDARD_TOOLS;
    if (assignment.challenge.id === 'one-stroke') return { ...STANDARD_TOOLS, eraser: false, oneStroke: true };
    if (assignment.challenge.id === 'shape-shifter') return { ...STANDARD_TOOLS, pen: false, eraser: false, shapes: true };
    if (assignment.challenge.id === 'one-colour') {
      return { ...STANDARD_TOOLS, colours: assignment.challenge.colour ? [assignment.challenge.colour] : DRAWING_COLOURS };
    }
    return STANDARD_TOOLS;
  }

  private requireOpenAssignment(playerId: string, assignmentId: string): Assignment {
    if (this.paused) throw new DoodleError('PAUSED', 'The game is paused.');
    if (this.phase !== 'draw' && this.phase !== 'write') {
      throw new DoodleError('STAGE_CLOSED', 'This page is no longer open.');
    }
    const assignment = this.currentSet().assignments.find((entry) => entry.id === assignmentId);
    if (!assignment || assignment.playerId !== playerId) {
      throw new DoodleError('UNKNOWN_ASSIGNMENT', 'That page is not assigned to you.');
    }
    if (assignment.submitted) throw new DoodleError('ALREADY_SUBMITTED', 'That page is already locked.');
    if (assignment.individualDeadlineAt && this.now() >= assignment.individualDeadlineAt) {
      this.lockAssignment(assignment, 'draft');
      throw new DoodleError('DEADLINE', 'Your drawing time has finished.');
    }
    return assignment;
  }

  private allSubmitted(): boolean {
    return this.currentSet().assignments.every((assignment) => assignment.submitted);
  }

  private findContribution(contributionId: string): Contribution | null {
    for (const set of this.sets) {
      for (const story of set.stories) {
        const found = story.contributions.find((entry) => entry.id === contributionId);
        if (found) return found;
      }
    }
    return null;
  }

  private contributionIsPublic(contributionId: string): boolean {
    if (this.sets.some((set) => set.stories.some((story) => story.revealed && story.contributions.some((entry) => entry.id === contributionId)))) {
      return true;
    }
    if (this.phase !== 'premiere-story') return false;
    const story = this.currentPremiereStory();
    if (!story) return false;
    const index = story.contributions.findIndex((entry) => entry.id === contributionId);
    return index >= 0 && index < this.premiereStepIndex;
  }

  private setDeadline(ms: number): void {
    this.deadlineAt = this.now() + ms;
    this.remainingMs = null;
  }

  private cue(name: string): void {
    this.cueId += 1;
    this.audioCue = { id: this.cueId, name };
  }
}

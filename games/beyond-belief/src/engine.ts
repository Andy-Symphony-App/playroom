import { createHash, randomUUID } from 'node:crypto';
import type {
  BeliefConfidence, BeliefDossier, BeliefPrivate, BeliefRole, PlayerGameplayView, PublicGameplayState,
} from '@playroom/shared';
import type { BeliefConfig } from './config.js';

type ScoredRole = Exclude<BeliefRole, 'spectator'>;
type Roles = Record<ScoredRole, number>;
type Vote = { storyId: string; confidence: BeliefConfidence };
export interface BeliefPlayer { id: string; connected: boolean; householdProfileId: string | null }
export interface BeliefRoundPack {
  id: string;
  subject: string;
  category: string;
  difficulty: string;
  factual: BeliefDossier;
  fictional: readonly BeliefDossier[];
  evidence: { explanation: string; date: string; location: string; sources: Array<{ name: string; url: string }> };
  scenario?: boolean | undefined;
  contributorProfileId?: string | undefined;
}

type ActivePhase = 'intro' | 'howto' | 'round-intro' | 'roles' | 'preparation' | 'storytellers' | 'presentation'
  | 'interrogation' | 'consideration' | 'voting' | 'vote-lock' | 'truth' | 'evidence' | 'scoring' | 'leaderboard' | 'complete';
type Phase = ActivePhase | 'paused' | 'aborted';
interface Story { id: string; playerId: string | null; factual: boolean; dossier: BeliefDossier }
interface Round {
  id: string;
  pack: BeliefRoundPack;
  stories: Story[];
  investigators: string[];
  votes: Map<string, Vote>;
  points: Record<string, number>;
  current: number;
  skipped: boolean;
  scored: boolean;
}
const zeros = (): Roles => ({ factual: 0, fictional: 0, investigator: 0 });
const graceMs = 20_000;
export const BELIEF_QUESTIONS = [
  'When did this happen?',
  'Where did it take place?',
  'Who was involved?',
  'Why did this happen?',
  'What happened afterwards?',
  'Is there evidence supporting that claim?',
];

export class BeliefError extends Error {
  constructor(readonly code: string, message: string) { super(message); }
}

function ordered<T>(items: readonly T[], seed: string, key: (item: T) => string): T[] {
  const hash = (item: T) => createHash('sha256').update(`${seed}\0${key(item)}`).digest('hex');
  return items.map((item) => ({ item, order: hash(item) }))
    .sort((left, right) => left.order.localeCompare(right.order)).map(({ item }) => item);
}

export function investigatorPoints(config: BeliefConfig, correct: boolean, confidence: BeliefConfidence): number {
  if (config.confidence === 'off' || confidence === 'unsure') return correct ? config.unsurePoints : 0;
  if (confidence === 'confident') return correct ? config.confidentPoints : -config.confidentPenalty;
  return correct ? config.certainPoints : -config.certainPenalty;
}

export function storytellerPoints(max: number, votes: number, total: number): number {
  return total ? Math.round(max * votes / total) : 0;
}

export class BeliefMatch {
  private phase: Phase = 'intro';
  private pausedPhase: ActivePhase | null = null;
  private pausedRemaining: number | null = null;
  private rosterRemaining: number | null = null;
  private deadline: number | null = null;
  private roundIndex = -1;
  private round: Round | null = null;
  private cue: PublicGameplayState['audioCue'] = null;
  private volume = 0.7;
  private muted = false;
  private readonly seats: BeliefPlayer[];
  private readonly connected = new Set<string>();
  private readonly absentSince = new Map<string, number>();
  private readonly opportunities: Record<string, Roles>;
  private readonly assignments: Record<string, Roles>;
  private readonly roleScores: Record<string, Roles>;
  private readonly scores: Record<string, number>;
  private readonly last = new Map<string, ScoredRole>();
  private readonly practice: boolean;
  private practiceStats = { correct: 0, incorrect: 0, unanswered: 0 };

  constructor(
    readonly config: BeliefConfig,
    private readonly packs: readonly BeliefRoundPack[],
    players: readonly BeliefPlayer[],
    private readonly seed: string,
    private readonly now = Date.now,
    private readonly markUsed: (id: string) => void = () => {},
  ) {
    if (!players.length || players.length > 12 || !packs.length) {
      throw new BeliefError('INVALID_MATCH', 'The investigation needs a valid roster and at least one approved case.');
    }
    this.seats = ordered(players, seed, (player) => player.id);
    this.practice = players.length < 3;
    for (const player of players) if (player.connected) this.connected.add(player.id);
    this.assignments = Object.fromEntries(players.map(({ id }) => [id, zeros()]));
    this.opportunities = Object.fromEntries(players.map(({ id }) => [id, zeros()]));
    this.roleScores = Object.fromEntries(players.map(({ id }) => [id, zeros()]));
    this.scores = Object.fromEntries(players.map(({ id }) => [id, 0]));
    this.enter('intro', this.automatic(3500), 'intro');
  }

  setPlayerConnected(id: string, connected: boolean): void {
    if (!this.seats.some((player) => player.id === id)) return;
    if (connected) {
      this.connected.add(id);
      this.absentSince.delete(id);
    } else if (this.connected.delete(id)) {
      this.absentSince.set(id, this.now());
    }
  }

  syncPlayers(players: ReadonlyArray<Pick<BeliefPlayer, 'id' | 'connected'>>): void {
    const connected = new Set(players.filter((player) => player.connected).map(({ id }) => id));
    for (const { id } of this.seats) this.setPlayerConnected(id, connected.has(id));
    if (this.phase !== 'paused') this.updateRosterTimer();
  }

  setAudio(volume: number, muted: boolean): void { this.volume = volume; this.muted = muted; }

  tick(): boolean {
    if (this.deadline === null || this.now() < this.deadline || this.blocked()) return false;
    if (this.phase === 'interrogation' && this.config.progression === 'manual') {
      this.deadline = null;
      return true;
    }
    this.advancePhase();
    return true;
  }

  pause(): void {
    if (this.phase === 'paused' || this.phase === 'aborted' || this.phase === 'complete') return;
    this.pausedPhase = this.phase;
    this.pausedRemaining = this.remaining() ?? this.rosterRemaining;
    this.rosterRemaining = null;
    this.phase = 'paused';
    this.deadline = null;
  }

  resume(): void {
    if (this.phase !== 'paused' || !this.pausedPhase) return;
    this.phase = this.pausedPhase;
    this.deadline = this.pausedRemaining === null ? null : this.now() + this.pausedRemaining;
    this.pausedPhase = null;
    this.pausedRemaining = null;
    this.updateRosterTimer();
  }

  abort(): void {
    if (this.phase !== 'complete') {
      this.phase = 'aborted'; this.deadline = null; this.round = null;
    }
  }

  skip(): void {
    if (!this.round || this.phase === 'complete' || this.phase === 'aborted') return;
    if (this.round.scored) {
      this.nextRound();
      return;
    }
    const disconnectedAt = this.round.stories.flatMap(({ playerId }) =>
      playerId && !this.connected.has(playerId) ? [this.absentSince.get(playerId) ?? this.now()] : []);
    if (disconnectedAt.some((time) => this.now() - time < graceMs)) {
      throw new BeliefError('STORYTELLER_RECONNECTING', 'Allow the storyteller 20 seconds to reconnect before skipping.');
    }
    this.round.skipped = true;
    this.enter('leaderboard', this.automatic(5000), 'leaderboard');
  }

  extend(): void {
    if (this.phase !== 'interrogation' || this.blocked()) {
      throw new BeliefError('NOT_INTERROGATING', 'Interrogation can be extended while the round is active.');
    }
    this.deadline = Math.min(this.now() + 300_000, Math.max(this.now(), this.deadline ?? 0) + 30_000);
  }

  advance(): void {
    if (this.blocked()) {
      throw new BeliefError('ROUND_NEEDS_PLAYERS', 'Wait for players to reconnect, or skip this case without scoring.');
    }
    if (this.phase === 'voting' || this.phase === 'vote-lock') {
      throw new BeliefError('VOTING_TIMED', 'Voting stays open until the timer ends or every investigator has voted.');
    }
    this.advancePhase();
  }

  private advancePhase(): void {
    switch (this.phase) {
      case 'intro': this.enter('howto', this.automatic(9000)); break;
      case 'howto': this.nextRound(); break;
      case 'round-intro':
        this.enter(this.practice ? 'presentation' : 'roles', this.practice ? this.presentationTime() : this.automatic(3000));
        break;
      case 'roles': this.enter('preparation', this.config.preparationSeconds * 1000); break;
      case 'preparation': this.enter('storytellers', this.automatic(4000), 'round'); break;
      case 'storytellers': this.enter('presentation', this.presentationTime(), 'prompt'); break;
      case 'presentation': {
        const round = this.round!;
        if (++round.current < round.stories.length) this.enter('presentation', this.presentationTime(), 'prompt');
        else this.enter('interrogation', this.config.interrogationSeconds * 1000, 'buzzers');
        break;
      }
      case 'interrogation': this.enter('consideration', this.automatic(3500)); break;
      case 'consideration': this.enter('voting', this.config.votingSeconds * 1000, 'voting'); break;
      case 'voting': this.enter('vote-lock', 2000, 'lock'); break;
      case 'vote-lock': this.enter('truth', this.automatic(6500), 'reveal'); break;
      case 'truth': this.enter('evidence', this.automatic(18000)); break;
      case 'evidence': this.score(); this.enter('scoring', this.automatic(6000), 'leaderboard'); break;
      case 'scoring': this.enter('leaderboard', this.automatic(5000)); break;
      case 'leaderboard': this.nextRound(); break;
    }
  }

  vote(id: string, roundId: string, storyId: string, confidence: BeliefConfidence): void {
    const round = this.round;
    if (!round || round.id !== roundId) throw new BeliefError('STALE_ROUND', 'That case is no longer active.');
    if (!this.canVote(id)) throw new BeliefError('VOTE_NOT_AVAILABLE', 'You cannot submit a vote right now.');
    if (!round.stories.some((story) => story.id === storyId)) throw new BeliefError('INVALID_STORY', 'Select a story from this case.');
    round.votes.set(id, { storyId, confidence: this.config.confidence === 'on' ? confidence : 'unsure' });
    if (this.config.editableVotes === 'off' && round.votes.size === round.investigators.length) this.advancePhase();
  }

  getPlayerView(id: string): PlayerGameplayView {
    const round = this.round;
    const phase = this.effectivePhase();
    const own = round?.stories.find((story) => story.playerId === id);
    const hasRole = !!round && this.connected.has(id) && !round.skipped && phase !== 'round-intro' && phase !== 'complete';
    const role: BeliefRole = hasRole && own ? own.factual ? 'factual' : 'fictional'
      : hasRole && round.investigators.includes(id) ? 'investigator' : 'spectator';
    const belief: BeliefPrivate = {
      role,
      canVote: this.canVote(id),
      confidenceEnabled: this.config.confidence === 'on',
      ...(hasRole && own ? { dossier: structuredClone({ ...own.dossier, factual: own.factual }) } : {}),
      ...(hasRole && role === 'investigator' && ['interrogation', 'consideration'].includes(phase)
        ? { questions: [...BELIEF_QUESTIONS] } : {}),
      ...(round?.votes.has(id) && this.connected.has(id) ? { vote: { ...round.votes.get(id)! } } : {}),
    };
    return {
      gameId: 'beyond-belief', phase: this.phase, mode: this.mode(), belief, score: this.scores[id] ?? 0,
      canBuzz: false, canAnswer: false, lockedOut: false, activePlayerId: null, choices: [],
      questionId: round?.id ?? null, prompt: round?.pack.subject ?? null, feedback: null, stats: null,
    };
  }

  getPublicState(): PublicGameplayState {
    const round = this.round;
    const phase = this.effectivePhase();
    const truth = !round?.skipped && ['truth', 'evidence', 'scoring', 'leaderboard', 'complete'].includes(phase);
    const evidence = truth && phase !== 'truth';
    const publicChoices = ['storytellers', 'presentation', 'interrogation', 'consideration', 'voting', 'vote-lock', 'truth', 'evidence', 'scoring', 'leaderboard', 'complete'].includes(phase);
    const comparable = !this.practice && this.roundIndex >= 0
      && this.seats.every(({ id }) => {
        const first = this.opportunities[this.seats[0]!.id]!;
        const roles = this.opportunities[id]!;
        return roles.investigator > 0 && roles.factual > 0
          && first.factual === roles.factual && first.fictional === roles.fictional && first.investigator === roles.investigator;
      });
    const activeStory = phase === 'presentation' ? round?.stories[round.current] : undefined;
    const revealPoints = (phase === 'scoring' || phase === 'leaderboard' || phase === 'complete') && !!round?.scored;
    const orderedScores = Object.entries(this.scores).sort((left, right) => right[1] - left[1]);
    const soloId = this.seats[0]!.id;
    const stats = this.practiceStats;
    return {
      gameId: 'beyond-belief', phase: this.phase, mode: this.mode(),
      roundNumber: Math.max(0, this.roundIndex + 1), roundCount: this.packs.length,
      questionNumber: Math.max(0, this.roundIndex + 1), questionCount: this.packs.length,
      questionId: round?.id ?? null, category: round?.pack.category ?? null,
      difficulty: round?.pack.difficulty ?? null, prompt: round?.pack.subject ?? null, format: null,
      choices: [], activePlayerId: activeStory?.playerId ?? null, lockedOutPlayerIds: [],
      deadlineAt: this.deadline, remainingMs: this.phase === 'paused' ? this.pausedRemaining : this.remaining() ?? this.rosterRemaining,
      paused: this.phase === 'paused', scores: { ...this.scores }, lastOutcome: round?.skipped ? 'skipped' : null,
      revealedAnswer: null, revealedExplanation: null,
      rankings: comparable ? orderedScores.map(([playerId, score]) => ({
        playerId, score, rank: orderedScores.findIndex(([, other]) => other === score) + 1,
      })) : null,
      soloPerformance: this.phase === 'complete' && this.seats.length === 1 ? {
        ...stats, playerId: soloId, score: this.scores[soloId]!,
        accuracy: stats.correct / Math.max(1, stats.correct + stats.incorrect + stats.unanswered),
        averageReactionMs: null, bestReactionMs: null,
      } : null,
      audioCue: this.cue, audioVolume: this.volume, audioMuted: this.muted,
      progression: this.config.progression,
      ...(round ? { belief: {
        subject: round.pack.subject, category: round.pack.category, roundId: round.id,
        stories: publicChoices && !round.skipped ? round.stories.map(({ id, playerId, dossier, factual }, index) => {
          const written = this.practice && (phase !== 'presentation' || index <= round.current);
          const clues = this.practice && ['interrogation', 'consideration', 'voting', 'vote-lock', 'truth', 'evidence', 'scoring', 'leaderboard', 'complete'].includes(phase);
          return {
            id, playerId, title: dossier.title,
            ...(written ? { summary: dossier.narrative } : {}),
            ...(clues ? { clues: [...dossier.details] } : {}),
            ...(truth && !factual ? { invented: true } : {}),
          };
        }) : [],
        activeStoryId: activeStory?.id ?? null,
        votesIn: round.votes.size, eligibleVotes: round.investigators.length,
        ...(phase === 'vote-lock' || truth ? { tallies: this.tallies(round) } : {}),
        ...(truth ? {
          truth: {
            storyId: round.stories.find((story) => story.factual)!.id,
            explanation: round.pack.evidence.explanation, date: round.pack.evidence.date, location: round.pack.evidence.location,
            ...(evidence ? { sources: round.pack.evidence.sources.map(({ name, url }) => ({ name, url })) } : {}),
          },
        } : {}),
        ...(revealPoints ? { roundPoints: { ...round.points } } : {}),
        opportunities: structuredClone(this.opportunities), roleScores: structuredClone(this.roleScores),
        comparable, practice: this.practice, scenario: !!round.pack.scenario,
        disconnectedStoryteller: this.disconnectedStoryteller(), skipped: round.skipped,
      } } : {}),
    };
  }

  private nextRound(): void {
    const next = this.roundIndex + 1;
    const pack = this.packs[next];
    if (!pack) { this.enter('complete', null, 'complete'); return; }
    const available = this.seats.filter(({ id }) => this.connected.has(id));
    const minimum = this.practice ? 1 : 3;
    if (available.length < minimum) {
      throw new BeliefError('ROUND_NEEDS_PLAYERS', `Reconnect at least ${minimum} players to open the next case, or end the match.`);
    }
    const contributor = available.find(({ householdProfileId }) => householdProfileId && householdProfileId === pack.contributorProfileId);
    if (this.practice && contributor) {
      throw new BeliefError('INELIGIBLE_CASE', 'Someone in this practice group already knows this case.');
    }
    const count = this.practice ? 0 : available.length === 3 ? 2 : 3;
    const storytellers = this.selectStorytellers(available, count, next, contributor?.id);
    const alternatives = ordered(pack.fictional, `${this.seed}:${next}:fiction`, ({ title }) => title);
    const stories = [
      { dossier: pack.factual, factual: true },
      ...alternatives.slice(0, count === 2 ? 1 : 2).map((dossier) => ({ dossier, factual: false })),
    ].map(({ dossier, factual }, index) => ({ id: randomUUID(), dossier, factual, playerId: storytellers[index]?.id ?? null }));
    this.markUsed(pack.id);
    this.roundIndex = next;
    this.round = {
      id: randomUUID(), pack, stories: ordered(stories, `${this.seed}:${next}:order`, ({ dossier }) => dossier.title),
      investigators: available.filter((player) => !storytellers.includes(player)).map(({ id }) => id),
      votes: new Map(), points: {}, current: 0, skipped: false, scored: false,
    };
    if (!this.practice) {
      for (const [index, player] of storytellers.entries()) {
        const role = index ? 'fictional' : 'factual';
        this.assignments[player.id]![role]++;
        this.last.set(player.id, role);
      }
      for (const investigator of this.round.investigators) {
        this.assignments[investigator]!.investigator++;
        this.last.set(investigator, 'investigator');
      }
    }
    this.enter('round-intro', this.automatic(4000), 'round');
  }

  private selectStorytellers(players: BeliefPlayer[], count: number, round: number, contributor?: string): BeliefPlayer[] {
    if (!count) return [];
    // At four seats, a pair of opposed offsets avoids consecutive fictional roles.
    // At five or more, offsets 1 and 3 do so while preserving equal opportunities.
    const offsets = count === 2 ? [0, 1] : [0, 1, 3];
    if (players.length === this.seats.length && !contributor && !this.rotationAdjusted) {
      return offsets.map((offset) => players[(round + offset) % players.length]!);
    }
    this.rotationAdjusted = true;
    const selected: BeliefPlayer[] = [];
    const order = ordered(players, `${this.seed}:${round}:seats`, ({ id }) => id);
    for (let index = 0; index < count; index++) {
      const role = index ? 'fictional' : 'factual';
      const candidates = order.filter((player) => !selected.includes(player));
      candidates.sort((left, right) => {
        const needed = index === count - 1 && contributor && !selected.some(({ id }) => id === contributor);
        if (needed && (left.id === contributor) !== (right.id === contributor)) return left.id === contributor ? -1 : 1;
        return this.assignments[left.id]![role] - this.assignments[right.id]![role]
          || Number(this.last.get(left.id) === role) - Number(this.last.get(right.id) === role)
          || this.assignments[right.id]!.investigator - this.assignments[left.id]!.investigator;
      });
      selected.push(candidates[0]!);
    }
    return selected;
  }

  private rotationAdjusted = false;

  private score(): void {
    const round = this.round!;
    if (round.scored || round.skipped) return;
    const truth = round.stories.find((story) => story.factual)!.id;
    const tallies = this.tallies(round);
    const add = (id: string, role: ScoredRole, points: number) => {
      round.points[id] = points;
      this.scores[id]! += points;
      this.opportunities[id]![role]++;
      this.roleScores[id]![role] += points;
    };
    for (const id of round.investigators) {
      const vote = round.votes.get(id);
      const correct = vote?.storyId === truth;
      if (this.practice && id === this.seats[0]!.id) this.practiceStats[vote ? correct ? 'correct' : 'incorrect' : 'unanswered']++;
      if (vote || this.connected.has(id)) add(id, 'investigator', vote ? investigatorPoints(this.config, correct, vote.confidence) : 0);
    }
    for (const story of round.stories) if (story.playerId) {
      add(story.playerId, story.factual ? 'factual' : 'fictional', storytellerPoints(this.config.storytellerPoints, tallies[story.id]!, round.votes.size));
    }
    round.scored = true;
  }

  private tallies(round: Round): Record<string, number> {
    const tallies = Object.fromEntries(round.stories.map(({ id }) => [id, 0]));
    for (const { storyId } of round.votes.values()) tallies[storyId]!++;
    return tallies;
  }

  private canVote(id: string): boolean {
    return this.phase === 'voting' && !!this.round && !this.round.skipped
      && this.deadline !== null && this.now() < this.deadline && this.connected.has(id)
      && this.round.investigators.includes(id) && !this.disconnectedStoryteller()
      && (this.config.editableVotes === 'on' || !this.round.votes.has(id));
  }

  private disconnectedStoryteller(): boolean {
    return !!this.round?.stories.some(({ playerId }) => playerId && !this.connected.has(playerId));
  }

  private blocked(): boolean {
    if ((this.phase === 'howto' || this.phase === 'leaderboard') && this.roundIndex + 1 < this.packs.length) {
      return this.connected.size < (this.practice ? 1 : 3);
    }
    const round = this.round;
    if (!round || round.skipped || !['round-intro', 'roles', 'preparation', 'storytellers', 'presentation', 'interrogation', 'consideration', 'voting'].includes(this.phase)) return false;
    return this.disconnectedStoryteller() ||
      !round.investigators.some((id) => this.connected.has(id) || round.votes.has(id));
  }

  private effectivePhase(): Phase { return this.phase === 'paused' ? this.pausedPhase ?? this.phase : this.phase; }
  private mode(): PublicGameplayState['mode'] { return this.practice ? this.seats.length === 1 ? 'solo' : 'creative' : 'multiplayer'; }
  private remaining(): number | null { return this.deadline === null ? null : Math.max(0, this.deadline - this.now()); }
  private automatic(ms: number): number | null { return this.config.progression === 'automatic' ? ms : null; }
  private presentationTime(): number | null { return this.automatic(this.config.presentationSeconds * 1000); }
  private enter(phase: ActivePhase, duration: number | null, cue?: string): void {
    this.phase = phase;
    this.rosterRemaining = null;
    this.deadline = duration === null ? null : this.now() + duration;
    if (cue) this.cue = { id: (this.cue?.id ?? 0) + 1, name: cue };
    this.updateRosterTimer();
  }

  private updateRosterTimer(): void {
    if (this.blocked()) {
      if (this.deadline !== null) {
        this.rosterRemaining = this.remaining();
        this.deadline = null;
      }
    } else if (this.rosterRemaining !== null) {
      this.deadline = this.now() + this.rosterRemaining;
      this.rosterRemaining = null;
    }
  }
}

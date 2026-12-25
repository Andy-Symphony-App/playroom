import { BeliefError, BeliefMatch, beliefConfigSchema, beliefRoundCount } from '@playroom/beyond-belief';
import {
  DoodleError,
  DoodleMatch,
  doodleConfigSchema,
  doodlePromptNeed,
  reserveDoodlePrompts,
  type AwardCategory,
} from '@playroom/lost-in-doodle';
import {
  ShakeItError,
  ShakeItMatch,
  describeReservation,
  reserveQuestions,
  scoringKey,
  shakeItConfigSchema,
  submitBuzzerEvent,
  type PlayerShakeItView,
  type PublicShakeItState,
} from '@playroom/shake-it';
import {
  WordMischiefError,
  WordMischiefMatch,
  customWordAllowed,
  reservePrompts,
  wordMischiefConfigSchema,
  type PlayerWordMischiefView,
  type PublicWordMischiefState,
} from '@playroom/word-mischief';
import {
  recordContentFeedback,
  recordQuestionOutcome,
  recordQuestionPlayed,
  recordReservationLog,
} from '@playroom/content';
import { createToken } from './tokens.js';
import type { BeliefConfidence, HostCommand, PublicGameplayState, PlayerGameplayView } from '@playroom/shared';
import { ageEligibilityProblem } from './age-eligibility.js';
import { PlayroomError } from './errors.js';
import { householdWordTiles } from './household-words.js';
import { recordPersonalBest } from './personal-bests.js';
import type { PlatformServices } from './platform.js';
import type { SessionManager } from './session.js';

function matchContentSeed(sessionId: string, label: string, testMode: boolean): string {
  return testMode ? `${sessionId}:${label}` : `${sessionId}:${Date.now()}`;
}

export class GameDirector {
  private shakeMatch: ShakeItMatch | null = null;
  private mischiefMatch: WordMischiefMatch | null = null;
  private beliefMatch: BeliefMatch | null = null;
  private doodleMatch: DoodleMatch | null = null;
  private recordedBestForMatch = false;

  constructor(
    private readonly session: SessionManager,
    private readonly platform: PlatformServices,
    private readonly testMode = false,
  ) {}

  tick(): boolean {
    if (this.doodleMatch) {
      const changed = this.doodleMatch.tick();
      if (changed) this.sync();
      return changed;
    }
    if (this.beliefMatch) {
      const changed = this.beliefMatch.tick();
      if (changed) this.sync();
      return changed;
    }
    if (this.mischiefMatch) {
      const changed = this.mischiefMatch.tick();
      if (changed) {
        this.sync();
      }
      return changed;
    }
    if (!this.shakeMatch) {
      return false;
    }
    const changed = this.shakeMatch.tick();
    if (changed) {
      this.sync();
    }
    return changed;
  }

  handleHost(command: HostCommand): void {
    switch (command.type) {
      case 'game.start':
        this.start();
        return;
      case 'game.rematch':
        this.rematch();
        return;
      case 'game.pause':
        this.requireActive().pause();
        this.sync();
        return;
      case 'game.resume':
        this.requireActive().resume();
        this.sync();
        return;
      case 'game.skip':
        if (this.doodleMatch) {
          this.doodleAction((match) => match.skip());
          return;
        }
        if (this.beliefMatch) {
          this.beliefAction((match) => match.skip());
          return;
        } else if (this.mischiefMatch) {
          this.mischiefMatch.skip();
        } else {
          this.requireShake().skipQuestion();
        }
        this.sync();
        return;
      case 'game.advance':
        if (this.doodleMatch) {
          this.doodleAction((match) => match.advance());
          return;
        }
        if (this.beliefMatch) {
          this.beliefAction((match) => match.advance());
          return;
        }
        this.requireActive().advance();
        this.sync();
        return;
      case 'game.belief-extend':
        this.beliefAction((match) => match.extend());
        return;
      case 'game.doodle-extend':
        this.doodleAction((match) => match.extend(command.seconds ?? 15));
        return;
      case 'game.doodle-finish':
        this.doodleAction((match) => match.finishStage());
        return;
      case 'game.doodle-previous':
        this.doodleAction((match) => match.previous());
        return;
      case 'game.doodle-replay':
        this.doodleAction((match) => match.replay());
        return;
      case 'game.doodle-skip-replay':
        this.doodleAction((match) => match.skipReplay());
        return;
      case 'game.doodle-hide':
        this.doodleAction((match) => match.hideContribution(command.contributionId));
        return;
      case 'game.doodle-skip-awards':
        this.doodleAction((match) => match.skipAwards());
        return;
      case 'game.abort':
        this.requireActive().abort();
        this.sync();
        return;
      case 'game.return-menu': {
        if (!this.gameEnded()) {
          throw new PlayroomError('GAME_IN_PROGRESS', 'Abort or finish the game before returning to the menu.');
        }
        this.clear();
        this.session.returnToMenu();
        return;
      }
      case 'game.audio':
        this.requireActive().setAudio(command.volume, command.muted);
        this.sync();
        return;
      case 'content.flag': {
        const phase = this.publicPhase();
        if (!['reveal', 'leaderboard', 'complete', 'author-reveal', 'round-score', 'truth', 'evidence', 'scoring'].includes(phase ?? '')) {
          throw new PlayroomError('FLAG_NOT_AVAILABLE', 'Flag content after the reveal or at the end of the game.');
        }
        const currentId = this.session.getPublicState().gameplay?.questionId;
        if (!currentId || currentId !== command.contentId) {
          throw new PlayroomError('UNKNOWN_CONTENT', 'That question or prompt is not the current item.');
        }
        recordContentFeedback(this.platform.db, {
          id: createToken(10),
          contentId: command.contentId,
          reason: command.reason,
          note: command.note,
        });
        this.sync();
        return;
      }
      default:
        return;
    }
  }

  buzz(playerId: string | null, questionId: string): void {
    if (!playerId) {
      throw new PlayroomError('UNAUTHENTICATED', 'Only joined players can buzz.');
    }
    try {
      submitBuzzerEvent(this.requireShake(), { playerId, questionId, source: 'touch' });
      this.sync();
    } catch (error) {
      throw this.wrap(error);
    }
  }

  answer(playerId: string | null, questionId: string, choice: string): void {
    if (!playerId) {
      throw new PlayroomError('UNAUTHENTICATED', 'Only joined players can answer.');
    }
    try {
      this.requireShake().answer(playerId, questionId, choice);
      const outcome = this.requireShake().getPublicState().lastOutcome;
      if (outcome === 'correct' || outcome === 'incorrect') {
        recordQuestionOutcome(this.platform.db, questionId, outcome === 'correct');
      }
      this.sync();
    } catch (error) {
      throw this.wrap(error);
    }
  }

  saveDraft(playerId: string | null, roundId: string, tileIds: string[]): void {
    this.requirePlayer(playerId);
    this.assertRound(roundId);
    try {
      this.requireMischief().saveDraft(playerId!, tileIds);
      this.sync();
    } catch (error) {
      throw this.wrap(error);
    }
  }

  submitMessage(playerId: string | null, roundId: string, tileIds: string[]): void {
    this.requirePlayer(playerId);
    this.assertRound(roundId);
    try {
      this.requireMischief().submit(playerId!, tileIds);
      this.sync();
    } catch (error) {
      throw this.wrap(error);
    }
  }

  redraw(playerId: string | null, roundId: string, tileIds?: string[]): void {
    this.requirePlayer(playerId);
    this.assertRound(roundId);
    try {
      this.requireMischief().redraw(playerId!, tileIds);
      this.sync();
    } catch (error) {
      throw this.wrap(error);
    }
  }

  vote(playerId: string | null, roundId: string, submissionId: string): void {
    this.requirePlayer(playerId);
    this.assertRound(roundId);
    try {
      this.requireMischief().vote(playerId!, submissionId);
      this.sync();
    } catch (error) {
      throw this.wrap(error);
    }
  }

  beliefVote(playerId: string | null, roundId: string, storyId: string, confidence: BeliefConfidence): void {
    this.requirePlayer(playerId);
    this.beliefAction((match) => match.vote(playerId, roundId, storyId, confidence));
  }

  doodleDraft(playerId: string | null, assignmentId: string, revision: number, artwork: unknown, text: string | undefined): void {
    this.requirePlayer(playerId);
    this.doodleAction((match) => match.saveDraft(playerId!, assignmentId, revision, artwork, text));
  }

  doodleSubmit(playerId: string | null, assignmentId: string, revision: number, artwork: unknown, text: string | undefined, blankConfirmed = false): void {
    this.requirePlayer(playerId);
    this.doodleAction((match) => match.submit(playerId!, assignmentId, revision, artwork, text, blankConfirmed));
  }

  doodleSkipChallenge(playerId: string | null, assignmentId: string): void {
    this.requirePlayer(playerId);
    this.doodleAction((match) => match.skipChallenge(playerId!, assignmentId));
  }

  doodleColour(playerId: string | null, assignmentId: string, colour: string): void {
    this.requirePlayer(playerId);
    this.doodleAction((match) => match.chooseColour(playerId!, assignmentId, colour));
  }

  doodleVote(playerId: string | null, category: AwardCategory, candidateId: string | null, lock = false): void {
    this.requirePlayer(playerId);
    this.doodleAction((match) => {
      match.vote(playerId!, category, candidateId);
      if (lock) match.lockVote(playerId!);
    });
  }

  doodleGallery() {
    return this.doodleMatch?.completedStories() ?? [];
  }

  private doodleAction(action: (match: DoodleMatch) => void): void {
    if (!this.doodleMatch) throw new PlayroomError('NO_GAME', 'No Lost in Doodle game is active.');
    try {
      action(this.doodleMatch);
      this.sync();
    } catch (error) {
      throw this.wrap(error);
    }
  }

  private beliefAction(action: (match: BeliefMatch) => void): void {
    if (!this.beliefMatch) throw new PlayroomError('NO_GAME', 'No Beyond Belief game is active.');
    try {
      action(this.beliefMatch);
      this.sync();
    } catch (error) {
      throw this.wrap(error);
    }
  }

  syncPlayers(): void {
    if (this.doodleMatch) {
      for (const player of this.session.listPlayers()) {
        this.doodleMatch.setPlayerConnected(player.id, player.connected);
      }
      this.sync();
      return;
    }
    if (this.beliefMatch) {
      const present = this.session.listPlayers();
      this.beliefMatch.syncPlayers(present);
      this.sync();
      return;
    }
    if (this.mischiefMatch) {
      for (const player of this.session.listPlayers()) {
        this.mischiefMatch.setPlayerConnected(player.id, player.connected);
      }
      this.sync();
      return;
    }
    if (!this.shakeMatch) {
      return;
    }
    for (const player of this.session.listPlayers()) {
      this.shakeMatch.setPlayerConnected(player.id, player.connected);
    }
    this.sync();
  }

  inspectShakeAnswer(): { questionId: string | null; prompt: string | null; choices: string[]; correctAnswer: string | null } | null {
    if (!this.shakeMatch) {
      return null;
    }
    const question = this.shakeMatch.currentReservedQuestion();
    const publicState = this.shakeMatch.getPublicState();
    return {
      questionId: publicState.questionId,
      prompt: publicState.prompt,
      choices: publicState.choices,
      correctAnswer: publicState.questionId ? question?.correctAnswer ?? null : null,
    };
  }

  playerView(playerId: string): PlayerGameplayView | null {
    if (this.doodleMatch) return this.doodleMatch.getPlayerView(playerId) as unknown as PlayerGameplayView;
    if (this.beliefMatch) return this.beliefMatch.getPlayerView(playerId);
    if (this.mischiefMatch) {
      return this.mischiefMatch.getPlayerView(playerId) as PlayerGameplayView;
    }
    return this.shakeMatch ? (this.shakeMatch.getPlayerView(playerId) as PlayerGameplayView) : null;
  }

  clear(): void {
    this.shakeMatch = null;
    this.mischiefMatch = null;
    this.beliefMatch = null;
    this.doodleMatch = null;
    this.recordedBestForMatch = false;
    this.session.setGameplay(null);
  }

  exitToMenu(): void {
    const phase = this.publicPhase();
    if (phase && phase !== 'complete' && phase !== 'aborted') {
      this.requireActive().abort();
    }
    this.clear();
    this.session.returnToMenu();
  }

  /** True when no game is running. The Lost in Doodle gallery is a finished game that players browse. */
  private gameEnded(): boolean {
    const phase = this.publicPhase();
    return !phase || phase === 'complete' || phase === 'aborted' || (this.doodleMatch !== null && phase === 'gallery');
  }

  private rematch(): void {
    if (!this.publicPhase() || !this.gameEnded()) {
      throw new PlayroomError('GAME_IN_PROGRESS', 'Finish or stop the current game before a rematch.');
    }
    this.session.enterLobby();
    this.start();
  }

  private start(): void {
    const state = this.session.getPublicState();
    if (!this.gameEnded()) {
      throw new PlayroomError('GAME_IN_PROGRESS', 'A game is already running.');
    }
    if (state.screen !== 'lobby') {
      throw new PlayroomError('NOT_IN_LOBBY', 'Open the lobby before starting.');
    }
    if (state.selectedGameId === 'word-mischief') {
      this.startWordMischief();
      return;
    }
    if (state.selectedGameId === 'beyond-belief') {
      this.startBeyondBelief();
      return;
    }
    if (state.selectedGameId === 'lost-in-doodle') {
      this.startLostInDoodle();
      return;
    }
    this.startShakeIt();
  }

  private startShakeIt(): void {
    const state = this.session.getPublicState();
    if (state.selectedGameId !== 'shake-it' || !state.gameConfig) {
      throw new PlayroomError('NO_GAME_SELECTED', 'Configure Shake It! before starting.');
    }
    const participants = state.players.filter((player) => player.connected);
    if (participants.length < 1) {
      throw new PlayroomError('NOT_ENOUGH_PLAYERS', 'Shake It! needs at least one connected player.');
    }
    const config = shakeItConfigSchema.parse(state.gameConfig);
    const eligible = this.platform.eligibleTrivia(config);
    if (eligible.length < config.questionQuantity) {
      throw new PlayroomError(
        'INSUFFICIENT_CONTENT',
        `Shake It! needs ${config.questionQuantity} eligible questions and only ${eligible.length} are available.`,
      );
    }
    const seed = matchContentSeed(state.sessionId, 'shake', this.testMode);
    let reserved;
    try {
      reserved = reserveQuestions(eligible, config.questionQuantity, seed, {
        quantity: config.questionQuantity,
        seed,
        category: config.category,
        difficulty: config.difficulty,
        questionFormat: config.questionFormat,
        packId: config.quizPack,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'INSUFFICIENT_CONTENT';
      if (message.startsWith('INSUFFICIENT_DISTRIBUTION')) {
        throw new PlayroomError(
          'INSUFFICIENT_CONTENT',
          'There are not enough approved questions for the requested difficulty mix. Change the pack, difficulty or question count.',
        );
      }
      throw new PlayroomError(
        'INSUFFICIENT_CONTENT',
        `Shake It! needs ${config.questionQuantity} eligible questions and only ${eligible.length} are available.`,
      );
    }
    this.platform.markQuestionsUsed(reserved.map((question) => question.id));
    for (const question of reserved) {
      recordQuestionPlayed(this.platform.db, question.id, config.quizPack);
    }
    recordReservationLog(this.platform.db, {
      id: `${state.sessionId}-${Date.now()}`,
      packId: config.quizPack,
      requested: {
        quantity: config.questionQuantity,
        difficulty: config.difficulty,
        packId: config.quizPack,
        category: config.category,
      },
      actual: describeReservation(reserved),
    });
    this.shakeMatch = new ShakeItMatch(
      config,
      reserved,
      participants.map((player) => ({
        id: player.id,
        displayName: player.displayName,
        connected: player.connected,
      })),
      Date.now,
    );
    this.mischiefMatch = null;
    this.beliefMatch = null;
    this.doodleMatch = null;
    this.recordedBestForMatch = false;
    this.shakeMatch.start();
    this.session.enterPlaying();
    this.sync();
  }

  private startWordMischief(): void {
    const state = this.session.getPublicState();
    if (!state.gameConfig) {
      throw new PlayroomError('NO_GAME_SELECTED', 'Configure Word Mischief before starting.');
    }
    const participants = state.players.filter((player) => player.connected);
    if (participants.length < 1) {
      throw new PlayroomError('NOT_ENOUGH_PLAYERS', 'Word Mischief needs at least one connected player.');
    }
    const config = wordMischiefConfigSchema.parse(state.gameConfig);
    const context = this.platform.wordMischiefPromptContext(config, participants, `${state.sessionId}:prompts`);
    const vocabularyPreferences = config.vocabularyProfile === 'match'
      ? context.preferences
      : { ...context.preferences, profileId: config.vocabularyProfile };
    const ageProblem = ageEligibilityProblem(participants, context.profiles, [context.preferences, vocabularyPreferences]);
    if (ageProblem) {
      throw new PlayroomError('AGE_RESTRICTED', ageProblem);
    }
    const reserved = reservePrompts(context, config.roundCount);
    if (reserved.length < config.roundCount) {
      throw new PlayroomError(
        'INSUFFICIENT_CONTENT',
        `Word Mischief needs ${config.roundCount} eligible prompts and only ${reserved.length} are available.`,
      );
    }
    this.platform.markQuestionsUsed(reserved.map((prompt) => prompt.id));
    const wordAllowed = (word: string) => customWordAllowed(word, vocabularyPreferences);
    const householdNames = householdWordTiles(context.profiles).filter(wordAllowed);
    this.mischiefMatch = new WordMischiefMatch(
      config,
      reserved,
      participants.map((player) => ({
        id: player.id,
        displayName: player.displayName,
        connected: player.connected,
        householdProfileId: player.householdProfileId,
      })),
      {
        preferences: context.preferences,
        vocabularyPreferences,
        householdNames: config.personalisation === 'on' ? householdNames : [],
        customVocabulary: context.customVocabulary.filter(wordAllowed),
        seed: matchContentSeed(state.sessionId, 'mischief', this.testMode),
      },
    );
    this.shakeMatch = null;
    this.beliefMatch = null;
    this.doodleMatch = null;
    this.mischiefMatch.start();
    this.session.enterPlaying();
    this.sync();
  }

  private startBeyondBelief(): void {
    const state = this.session.getPublicState();
    if (!state.gameConfig) throw new PlayroomError('NO_GAME_SELECTED', 'Configure Beyond Belief before starting.');
    const participants = state.players.filter((player) => player.connected);
    if (!participants.length) throw new PlayroomError('NOT_ENOUGH_PLAYERS', 'Beyond Belief needs at least one connected player.');
    const config = beliefConfigSchema.parse(state.gameConfig);
    const count = beliefRoundCount(config, participants.length);
    const reserved = this.platform.eligibleBelief(config, participants).slice(0, count);
    if (reserved.length < count) {
      throw new PlayroomError('INSUFFICIENT_CONTENT', `This match needs ${count} approved cases; ${reserved.length} match the settings. Broaden the filters or choose a shorter Quick Match.`);
    }
    const match = new BeliefMatch(config, reserved, participants, createToken(24), Date.now, (id) => this.platform.markBeliefUsed(id));
    this.shakeMatch = null;
    this.mischiefMatch = null;
    this.doodleMatch = null;
    this.beliefMatch = match;
    this.session.enterPlaying();
    this.sync();
  }

  private startLostInDoodle(): void {
    const state = this.session.getPublicState();
    if (!state.gameConfig) throw new PlayroomError('NO_GAME_SELECTED', 'Configure Lost in Doodle before starting.');
    const participants = state.players.filter((player) => player.connected);
    if (participants.length === 2) {
      throw new PlayroomError('NOT_ENOUGH_PLAYERS', 'Lost in Doodle needs one player for practice, or at least three for a party game.');
    }
    if (participants.length < 1 || participants.length > 12) {
      throw new PlayroomError('NOT_ENOUGH_PLAYERS', 'Lost in Doodle needs one player for practice, or three to twelve players.');
    }
    const config = doodleConfigSchema.parse(state.gameConfig);
    const needed = doodlePromptNeed(config, participants.length);
    const reserved = reserveDoodlePrompts(this.platform.doodlePromptContext(config, participants, `${state.sessionId}:doodle`), needed);
    if (reserved.length < needed) {
      throw new PlayroomError(
        'INSUFFICIENT_CONTENT',
        `Lost in Doodle needs ${needed} opening prompts and only ${reserved.length} match. Choose another pack.`,
      );
    }
    this.doodleMatch = new DoodleMatch(
      config,
      reserved,
      participants.map((player) => ({
        id: player.id,
        displayName: player.displayName,
        connected: player.connected,
        householdProfileId: player.householdProfileId,
      })),
      matchContentSeed(state.sessionId, 'doodle', this.testMode),
    );
    this.shakeMatch = null;
    this.mischiefMatch = null;
    this.beliefMatch = null;
    this.doodleMatch.start();
    this.session.enterPlaying();
    this.sync();
  }

  private sync(): void {
    if (this.doodleMatch) {
      const publicState = this.doodleMatch.getPublicState() as unknown as PublicGameplayState;
      this.session.setGameplay(publicState);
      if (
        this.doodleMatch.config.galleryPersistence === 'private'
        && (publicState.phase === 'gallery' || publicState.phase === 'complete')
        && publicState.doodle?.gallery.length
      ) {
        this.platform.saveDoodleGallery(this.session.getPublicState().sessionId, publicState.doodle.gallery, 'private');
      }
      return;
    }
    if (this.beliefMatch) {
      this.session.setGameplay(this.beliefMatch.getPublicState());
      return;
    }
    if (this.mischiefMatch) {
      this.session.setGameplay(this.mischiefMatch.getPublicState() as PublicGameplayState);
      return;
    }
    if (!this.shakeMatch) {
      this.session.setGameplay(null);
      return;
    }
    const publicState = this.shakeMatch.getPublicState() as PublicGameplayState;
    if (publicState.phase === 'complete' && publicState.mode === 'solo' && publicState.soloPerformance && !this.recordedBestForMatch) {
      const performance = publicState.soloPerformance;
      const recorded = recordPersonalBest(this.platform.db, {
        identityKey: this.session.playerIdentityKey(performance.playerId),
        questionCount: publicState.questionCount,
        scoringKey: scoringKey(this.shakeMatch.config),
        score: performance.score,
        accuracy: performance.accuracy,
        averageReactionMs: performance.averageReactionMs,
        correctCount: performance.correct,
      });
      publicState.soloPerformance = {
        ...performance,
        personalBest: {
          score: recorded.record.score,
          accuracy: recorded.record.accuracy,
          averageReactionMs: recorded.record.averageReactionMs,
          isNewBest: recorded.isNewBest,
        },
      };
      this.recordedBestForMatch = true;
    }
    this.session.setGameplay({ ...publicState, gameId: 'shake-it' });
  }

  private publicPhase(): string | null {
    return this.doodleMatch?.getPublicState().phase ?? this.beliefMatch?.getPublicState().phase ?? this.mischiefMatch?.getPublicState().phase ?? this.shakeMatch?.getPublicState().phase ?? null;
  }

  private requireActive(): { pause: () => void; resume: () => void; advance: () => void; abort: () => void; setAudio: (volume: number, muted: boolean) => void } {
    if (this.doodleMatch) return this.doodleMatch;
    if (this.beliefMatch) return this.beliefMatch;
    if (this.mischiefMatch) {
      return this.mischiefMatch;
    }
    return this.requireShake();
  }

  private requireShake(): ShakeItMatch {
    if (!this.shakeMatch) {
      throw new PlayroomError('NO_GAME', 'No Shake It! game is active.');
    }
    return this.shakeMatch;
  }

  private requireMischief(): WordMischiefMatch {
    if (!this.mischiefMatch) {
      throw new PlayroomError('NO_GAME', 'No Word Mischief game is active.');
    }
    return this.mischiefMatch;
  }

  private requirePlayer(playerId: string | null): asserts playerId is string {
    if (!playerId) {
      throw new PlayroomError('UNAUTHENTICATED', 'Only joined players can play.');
    }
  }

  private assertRound(roundId: string): void {
    const current = this.mischiefMatch?.getPublicState().questionId;
    if (current && current !== roundId) {
      throw new PlayroomError('STALE_ROUND', 'That round is no longer active.');
    }
  }

  private wrap(error: unknown): PlayroomError {
    if (error instanceof ShakeItError || error instanceof WordMischiefError || error instanceof BeliefError || error instanceof DoodleError) {
      return new PlayroomError(error.code, error.message);
    }
    if (error instanceof PlayroomError) {
      return error;
    }
    return new PlayroomError('GAME_ERROR', 'The game could not complete that action.');
  }
}

export type { PublicShakeItState, PlayerShakeItView, PublicWordMischiefState, PlayerWordMischiefView };

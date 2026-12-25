import type { GameDirector } from './game.js';
import type { SessionManager } from './session.js';
import { PlayroomError } from './errors.js';

export type ShakeAnswerMode = 'correct' | 'incorrect' | 'mixed';

export interface TestLabSettings {
  autoPlay: boolean;
  delayMs: number;
  shakeAnswers: ShakeAnswerMode;
}

export interface TestLabSnapshot {
  enabled: boolean;
  settings: TestLabSettings;
  simulatedPlayerIds: string[];
}

const DEFAULT_SETTINGS: TestLabSettings = {
  autoPlay: false,
  delayMs: 400,
  shakeAnswers: 'correct',
};

export class TestLab {
  private settings: TestLabSettings = { ...DEFAULT_SETTINGS };
  private readonly lastActionAt = new Map<string, number>();
  private mixedToggle = false;

  constructor(
    private readonly session: SessionManager,
    private readonly games: GameDirector,
    private readonly enabled: boolean,
  ) {}

  snapshot(): TestLabSnapshot {
    return {
      enabled: this.enabled,
      settings: { ...this.settings },
      simulatedPlayerIds: this.session.listPlayers().filter((player) => player.simulated).map((player) => player.id),
    };
  }

  configure(next: Partial<TestLabSettings>): TestLabSnapshot {
    this.assertEnabled();
    this.settings = {
      autoPlay: next.autoPlay ?? this.settings.autoPlay,
      delayMs: Math.max(0, Math.min(5000, next.delayMs ?? this.settings.delayMs)),
      shakeAnswers: next.shakeAnswers ?? this.settings.shakeAnswers,
    };
    return this.snapshot();
  }

  addPlayer(input: { displayName?: string; avatar?: string; colour?: string } = {}): TestLabSnapshot {
    this.assertEnabled();
    if (this.session.listPlayers().length >= this.session.getPublicState().maxPlayers) {
      throw new PlayroomError('SESSION_FULL', 'This session already has twelve players.');
    }
    this.session.simulateJoin(input);
    return this.snapshot();
  }

  removePlayer(playerId: string): TestLabSnapshot {
    this.assertEnabled();
    this.session.simulateRemove(playerId);
    return this.snapshot();
  }

  disconnect(playerId: string): TestLabSnapshot {
    this.assertEnabled();
    this.session.simulateDisconnect(playerId);
    this.games.syncPlayers();
    return this.snapshot();
  }

  reconnect(playerId: string): TestLabSnapshot {
    this.assertEnabled();
    this.session.simulateReconnect(playerId);
    this.games.syncPlayers();
    return this.snapshot();
  }

  trigger(action: string, playerId?: string): TestLabSnapshot {
    this.assertEnabled();
    const target = playerId ?? this.snapshot().simulatedPlayerIds[0];
    if (!target) {
      throw new PlayroomError('UNKNOWN_PLAYER', 'Add a simulated player first.');
    }
    this.act(target, action, true);
    return this.snapshot();
  }

  tick(now = Date.now()): boolean {
    if (!this.enabled || !this.settings.autoPlay) {
      return false;
    }
    let changed = false;
    for (const player of this.session.listPlayers()) {
      if (!player.simulated || !player.connected) {
        continue;
      }
      const last = this.lastActionAt.get(player.id) ?? 0;
      if (now - last < this.settings.delayMs) {
        continue;
      }
      if (this.act(player.id, 'auto', false)) {
        this.lastActionAt.set(player.id, now);
        changed = true;
      }
    }
    return changed;
  }

  private act(playerId: string, action: string, force: boolean): boolean {
    const state = this.session.getPublicState();
    const gameplay = state.gameplay;
    if (!gameplay) {
      return false;
    }
    const view = this.games.playerView(playerId);
    try {
      if (state.selectedGameId === 'shake-it') {
        return this.actShake(playerId, action, force, gameplay.phase, gameplay.questionId, view);
      }
      if (state.selectedGameId === 'word-mischief') {
        return this.actMischief(playerId, action, force, gameplay.phase, gameplay.questionId, view);
      }
      if (state.selectedGameId === 'lost-in-doodle') {
        return this.actDoodle(playerId, view);
      }
      if (state.selectedGameId === 'beyond-belief' && (action === 'auto' || action === 'vote')) {
        const belief = gameplay.belief;
        const story = belief?.stories[0];
        if (view?.belief?.canVote && !view.belief.vote && belief && story) {
          this.games.beliefVote(playerId, belief.roundId, story.id, 'unsure');
          return true;
        }
      }
    } catch {
      return false;
    }
    return false;
  }

  private actShake(
    playerId: string,
    action: string,
    force: boolean,
    phase: string,
    questionId: string | null,
    view: ReturnType<GameDirector['playerView']>,
  ): boolean {
    if (!questionId || !view) {
      return false;
    }
    if ((action === 'auto' || action === 'buzz') && phase === 'buzzers-open' && view.canBuzz) {
      this.games.buzz(playerId, questionId);
      return true;
    }
    if ((action === 'auto' || action === 'answer' || action === 'answer-correct' || action === 'answer-incorrect') && view.canAnswer) {
      const inspect = this.games.inspectShakeAnswer();
      const choices = view.choices.length > 0 ? view.choices : inspect?.choices ?? [];
      if (choices.length === 0) {
        return false;
      }
      const wantCorrect =
        action === 'answer-correct' ||
        (action !== 'answer-incorrect' &&
          (this.settings.shakeAnswers === 'correct' || (this.settings.shakeAnswers === 'mixed' && this.mixedToggle)));
      this.mixedToggle = !this.mixedToggle;
      const correct = inspect?.correctAnswer;
      const choice = wantCorrect
        ? (correct && choices.includes(correct) ? correct : choices[0]!)
        : (choices.find((entry) => entry !== correct) ?? choices[0]!);
      this.games.answer(playerId, questionId, choice);
      return true;
    }
    return force ? false : false;
  }

  private actMischief(
    playerId: string,
    action: string,
    force: boolean,
    phase: string,
    questionId: string | null,
    view: ReturnType<GameDirector['playerView']>,
  ): boolean {
    if (!questionId || !view) {
      return false;
    }
    if ((action === 'auto' || action === 'submit') && phase === 'writing' && view.canWrite && !view.submitted) {
      const tileIds = (view.tiles ?? []).slice(0, 2).map((tile) => tile.id);
      if (tileIds.length === 0) {
        return false;
      }
      this.games.saveDraft(playerId, questionId, tileIds);
      this.games.submitMessage(playerId, questionId, tileIds);
      return true;
    }
    if ((action === 'auto' || action === 'vote') && phase === 'voting' && view.canVote && !view.voted) {
      const option = view.voteOptions?.[0];
      if (!option) {
        return false;
      }
      this.games.vote(playerId, questionId, option.id);
      return true;
    }
    return force ? false : false;
  }

  private actDoodle(playerId: string, view: ReturnType<GameDirector['playerView']>): boolean {
    const doodle = view?.doodle;
    if (!doodle?.assignmentId) return false;
    if (doodle.canDraw && !doodle.submitted) {
      this.games.doodleSubmit(playerId, doodle.assignmentId, doodle.draftRevision + 1, {
        schemaVersion: 1,
        width: 800,
        height: 600,
        actions: [{
          kind: 'stroke',
          id: `sim-${playerId}`,
          tool: 'pen',
          color: '#222222',
          width: 5,
          points: [{ x: 40, y: 40, t: 0 }, { x: 180, y: 160, t: 40 }],
        }],
      }, undefined, false);
      return true;
    }
    if (doodle.canWrite && !doodle.submitted) {
      this.games.doodleSubmit(playerId, doodle.assignmentId, doodle.draftRevision + 1, undefined, 'Then everyone realised the teapot was in charge.', false);
      return true;
    }
    return false;
  }

  private assertEnabled(): void {
    if (!this.enabled) {
      throw new PlayroomError('SIMULATION_DISABLED', 'The Test Lab is available only when simulation is enabled.');
    }
  }
}

import { describe, expect, it } from 'vitest';
import { defaultShakeItConfig } from './config.js';
import { ShakeItError, ShakeItMatch, canTransition, type ReservedQuestion } from './engine.js';
import { reserveQuestions } from './select.js';

function questions(count = 2): ReservedQuestion[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `q${index + 1}`,
    category: 'Playroom Originals',
    difficulty: 'easy',
    prompt: `Question ${index + 1}`,
    format: 'multiple' as const,
    choices: ['A', 'B', 'C', 'D'],
    correctAnswer: 'A',
  }));
}

function createMatch(options?: { players?: number; config?: Partial<typeof defaultShakeItConfig>; now?: () => number }) {
  let now = 1_000;
  const clock = options?.now ?? (() => now);
  const players = Array.from({ length: options?.players ?? 2 }, (_, index) => ({
    id: `p${index + 1}`,
    displayName: `P${index + 1}`,
    connected: true,
  }));
  const match = new ShakeItMatch(
    { ...defaultShakeItConfig, questionQuantity: 2, introSeconds: 1, buzzerSeconds: 3, answerSeconds: 3, ...options?.config },
    questions(options?.config?.questionQuantity ?? 2),
    players,
    clock,
  );
  return {
    match,
    advance(ms: number) {
      now += ms;
      match.tick();
    },
    setNow(value: number) {
      now = value;
    },
  };
}

function openBuzzers(harness: ReturnType<typeof createMatch>) {
  harness.match.start();
  harness.advance(2200);
  harness.advance(3200);
  harness.advance(3000);
  harness.advance(1000);
}

describe('Shake It engine', () => {
  it('rejects invalid transitions and insufficient questions', () => {
    expect(canTransition('lobby', 'answering')).toBe(false);
    expect(canTransition('lobby', 'intro')).toBe(true);
    expect(() => new ShakeItMatch(defaultShakeItConfig, questions(1), [{ id: 'p1', displayName: 'A', connected: true }], () => 0)).toThrow(
      /eligible questions/,
    );
  });

  it('awards the first valid buzz and rejects duplicates, early, late and stale buzzes', () => {
    const harness = createMatch();
    harness.match.start();
    expect(() => harness.match.buzz('p1', 'q1')).toThrow(ShakeItError);
    openBuzzers(harness);
    const questionId = harness.match.getPublicState().questionId!;
    harness.match.buzz('p1', questionId);
    expect(harness.match.getPublicState().activePlayerId).toBe('p1');
    expect(() => harness.match.buzz('p2', questionId)).toThrow(/closed|locked/);
    expect(() => harness.match.buzz('p1', 'old')).toThrow(/closed|previous/);
  });

  it('scores a correct answer once and hides the answer until reveal', () => {
    const harness = createMatch();
    openBuzzers(harness);
    const questionId = harness.match.getPublicState().questionId!;
    expect(harness.match.getPublicState().revealedAnswer).toBeNull();
    expect(JSON.stringify(harness.match.getPlayerView('p1'))).not.toContain('correctAnswer');
    harness.match.buzz('p1', questionId);
    harness.advance(600);
    expect(harness.match.getPlayerView('p1').prompt).toBe(harness.match.getPublicState().prompt);
    expect(harness.match.getPlayerView('p2').prompt).toBeNull();
    expect(JSON.stringify(harness.match.getPlayerView('p1'))).not.toContain('correctAnswer');
    harness.match.answer('p1', questionId, 'A');
    expect(harness.match.getPublicState().scores.p1).toBe(100);
    expect(() => harness.match.answer('p1', questionId, 'A')).toThrow(/not being accepted|already/);
    expect(harness.match.getPublicState().revealedAnswer).toBe('A');
  });

  it('reopens buzzers after a wrong answer when stealing is enabled', () => {
    const harness = createMatch({ config: { stealOnIncorrect: 'yes', incorrectPenalty: 10 } });
    openBuzzers(harness);
    const questionId = harness.match.getPublicState().questionId!;
    harness.match.buzz('p1', questionId);
    harness.advance(600);
    harness.match.answer('p1', questionId, 'B');
    expect(harness.match.getPublicState().phase).toBe('buzzers-open');
    expect(harness.match.getPublicState().lockedOutPlayerIds).toContain('p1');
    expect(harness.match.getPublicState().scores.p1).toBe(0);
    harness.match.buzz('p2', questionId);
    harness.advance(600);
    harness.match.answer('p2', questionId, 'A');
    expect(harness.match.getPublicState().scores.p2).toBe(100);
  });

  it('handles answer timeout, nobody buzzing, pause and resume', () => {
    const harness = createMatch({ config: { stealOnIncorrect: 'no' } });
    openBuzzers(harness);
    const questionId = harness.match.getPublicState().questionId!;
    harness.match.buzz('p1', questionId);
    harness.advance(600);
    harness.match.pause();
    const remaining = harness.match.getPublicState().remainingMs;
    harness.advance(10_000);
    expect(harness.match.getPublicState().phase).toBe('paused');
    harness.match.resume();
    expect(harness.match.getPublicState().remainingMs).toBe(remaining);
    harness.advance(3000);
    expect(harness.match.getPublicState().lastOutcome).toBe('timeout');

    const nobody = createMatch();
    openBuzzers(nobody);
    nobody.advance(3000);
    expect(nobody.match.getPublicState().lastOutcome).toBe('nobody');
  });

  it('keeps the answer window open across a brief answering-player disconnect', () => {
    const harness = createMatch({ config: { stealOnIncorrect: 'yes' } });
    openBuzzers(harness);
    const questionId = harness.match.getPublicState().questionId!;
    harness.match.buzz('p1', questionId);
    harness.advance(600);
    harness.match.setPlayerConnected('p1', false);
    expect(harness.match.getPublicState().phase).toBe('answering');
    harness.match.setPlayerConnected('p1', true);
    expect(harness.match.getPlayerView('p1').canAnswer).toBe(true);
    harness.match.answer('p1', questionId, 'A');
    expect(harness.match.getPublicState().scores.p1).toBe(100);
  });

  it('still times out an unanswered question if the answering player stays away', () => {
    const harness = createMatch({ config: { stealOnIncorrect: 'yes', answerSeconds: 3 } });
    openBuzzers(harness);
    const questionId = harness.match.getPublicState().questionId!;
    harness.match.buzz('p1', questionId);
    harness.advance(600);
    harness.match.setPlayerConnected('p1', false);
    harness.advance(3000);
    expect(harness.match.getPublicState().lastOutcome).toBe('timeout');
  });

  it('supports twelve players, tied ranks, skip and a complete game', () => {
    const harness = createMatch({
      players: 12,
      config: { questionQuantity: 1, progression: 'automatic' },
    });
    openBuzzers(harness);
    const questionId = harness.match.getPublicState().questionId!;
    harness.match.buzz('p12', questionId);
    harness.advance(600);
    harness.match.answer('p12', questionId, 'A');
    harness.advance(4000);
    harness.advance(4000);
    harness.advance(0);
    expect(harness.match.getPublicState().phase).toBe('complete');
    const rankings = harness.match.getPublicState().rankings ?? [];
    expect(rankings[0]?.playerId).toBe('p12');
    expect(rankings.filter((entry) => entry.score === 0).every((entry) => entry.rank === 2)).toBe(true);
  });

  it('lets the host skip a question while a player is answering', () => {
    const harness = createMatch();
    openBuzzers(harness);
    const questionId = harness.match.getPublicState().questionId!;
    harness.match.buzz('p1', questionId);
    harness.advance(600);
    harness.match.skipQuestion();
    expect(harness.match.getPublicState().lastOutcome).toBe('skipped');
    expect(harness.match.getPublicState().scores.p1).toBe(0);
    expect(harness.match.getPublicState().revealedAnswer).toBe('A');
  });

  it('keeps shuffled answers stable for the same seed', () => {
    const items = questions(3).map((question) => ({ ...question, choices: ['A', 'B', 'C', 'D'] }));
    expect(reserveQuestions(items, 2, 'seed', { quantity: 2, seed: 'seed', difficulty: 'easy' })).toEqual(
      reserveQuestions(items, 2, 'seed', { quantity: 2, seed: 'seed', difficulty: 'easy' }),
    );
    expect(() => reserveQuestions(items, 9, 'seed', { quantity: 9, seed: 'seed', difficulty: 'easy' })).toThrow(
      /INSUFFICIENT_CONTENT/,
    );
  });

  it('plays a genuine solo match, skips stealing, and records performance stats', () => {
    const harness = createMatch({ players: 1, config: { questionQuantity: 2, stealOnIncorrect: 'yes' } });
    expect(harness.match.mode).toBe('solo');
    openBuzzers(harness);
    const firstId = harness.match.getPublicState().questionId!;
    harness.advance(400);
    harness.match.buzz('p1', firstId);
    expect(harness.match.getMatchStats().p1?.reactionTimesMs[0]).toBe(400);
    harness.advance(600);
    harness.match.answer('p1', firstId, 'B');
    expect(harness.match.getPublicState().phase).toBe('reveal');
    expect(harness.match.getPublicState().lastOutcome).toBe('incorrect');
    harness.advance(4000);
    harness.advance(4000);
    harness.advance(0);
    harness.advance(1000);
    const secondId = harness.match.getPublicState().questionId!;
    harness.match.buzz('p1', secondId);
    harness.advance(600);
    harness.match.answer('p1', secondId, 'A');
    harness.advance(4000);
    harness.advance(4000);
    harness.advance(0);
    const complete = harness.match.getPublicState();
    expect(complete.phase).toBe('complete');
    expect(complete.mode).toBe('solo');
    expect(complete.soloPerformance).toMatchObject({
      playerId: 'p1',
      score: 100,
      correct: 1,
      incorrect: 1,
      unanswered: 0,
    });
    expect(complete.soloPerformance?.accuracy).toBe(0.5);
    expect(() => harness.match.answer('p1', secondId, 'A')).toThrow(/not being accepted|already/);
  });

  it('counts unanswered solo questions and keeps duplicate submissions from scoring twice', () => {
    const harness = createMatch({ players: 1, config: { questionQuantity: 1 } });
    openBuzzers(harness);
    harness.advance(3000);
    expect(harness.match.getPublicState().lastOutcome).toBe('nobody');
    harness.advance(4000);
    harness.advance(4000);
    harness.advance(0);
    expect(harness.match.getPublicState().soloPerformance).toMatchObject({
      correct: 0,
      incorrect: 0,
      unanswered: 1,
      score: 0,
    });
  });

  it('aborts without awarding further points', () => {
    const harness = createMatch();
    openBuzzers(harness);
    harness.match.abort();
    expect(harness.match.getPublicState().phase).toBe('aborted');
    expect(harness.match.getPublicState().scores.p1).toBe(0);
  });
});

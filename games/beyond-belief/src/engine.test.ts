import { describe, expect, it } from 'vitest';
import { beliefConfigSchema, defaultBeliefConfig } from './config.js';
import {
  BeliefMatch,
  investigatorPoints,
  storytellerPoints,
  type BeliefPlayer,
  type BeliefRoundPack,
} from './engine.js';

function dossier(title: string, narrative: string) {
  return {
    title,
    narrative,
    details: ['A dated record names the place.', 'A second account repeats the same sequence.'],
    responses: [{ question: 'Where did it happen?', answer: 'In the named town.' }],
    caveat: 'The surviving notes do not give a minute-by-minute account.',
  };
}

function pack(id: string): BeliefRoundPack {
  return {
    id,
    subject: 'Unlikely records',
    category: 'history',
    difficulty: 'easy',
    factual: dossier(`True ${id}`, `This verified account belongs to ${id} and can be read aloud.`),
    fictional: [
      dossier(`Fiction A ${id}`, `This invented account belongs to ${id} and is written to sound plausible.`),
      dossier(`Fiction B ${id}`, `This second invented account belongs to ${id} and is also written to sound plausible.`),
    ],
    evidence: {
      explanation: 'A contemporaneous source records the verified event.',
      date: '1931',
      location: 'York',
      sources: [{ name: 'Archive note', url: 'https://example.test/record' }],
    },
  };
}

function players(count: number): BeliefPlayer[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `p${index + 1}`,
    connected: true,
    householdProfileId: null,
  }));
}

function match(count: number, extras: Record<string, string | number> = {}, now = { value: 1_000 }) {
  const config = beliefConfigSchema.parse({
    ...defaultBeliefConfig,
    roundCount: 1,
    rotation: 'quick',
    progression: 'manual',
    editableVotes: 'off',
    ...extras,
  });
  return {
    now,
    game: new BeliefMatch(config, [pack('case-1')], players(count), 'test-seed', () => now.value),
  };
}

function openVoting(game: BeliefMatch) {
  while (!['voting', 'complete', 'aborted'].includes(game.getPublicState().phase)) {
    game.advance();
  }
}

function finishTimed(game: BeliefMatch, now: { value: number }) {
  while (['voting', 'vote-lock'].includes(game.getPublicState().phase)) {
    now.value += (game.getPublicState().remainingMs ?? 0) + 1;
    game.tick();
  }
}

describe('Beyond Belief scoring', () => {
  it('uses the documented confidence table and caps storyteller rewards', () => {
    const config = defaultBeliefConfig;
    expect(investigatorPoints(config, true, 'unsure')).toBe(100);
    expect(investigatorPoints(config, false, 'unsure')).toBe(0);
    expect(investigatorPoints(config, true, 'confident')).toBe(200);
    expect(investigatorPoints(config, false, 'confident')).toBe(-50);
    expect(investigatorPoints(config, true, 'certain')).toBe(300);
    expect(investigatorPoints(config, false, 'certain')).toBe(-100);
    expect(investigatorPoints({ ...config, confidence: 'off' }, true, 'certain')).toBe(100);
    expect(storytellerPoints(300, 2, 4)).toBe(150);
    expect(storytellerPoints(300, 0, 0)).toBe(0);
  });
});

describe('Beyond Belief match engine', () => {
  it('keeps dossiers and the true story private until the reveal', () => {
    const { game } = match(3);
    openVoting(game);
    const publicState = game.getPublicState();
    const payload = JSON.stringify(publicState);
    expect(publicState.belief?.truth).toBeUndefined();
    expect(publicState.belief?.stories.every((story) => story.invented === undefined)).toBe(true);
    expect(payload).not.toContain('verified account');
    expect(payload).not.toContain('https://example.test/record');
    const views = ['p1', 'p2', 'p3'].map((id) => game.getPlayerView(id));
    const storytellers = views.filter((view) => view.belief?.dossier);
    const investigators = views.filter((view) => view.belief?.role === 'investigator');
    expect(storytellers).toHaveLength(2);
    expect(investigators).toHaveLength(1);
    expect(investigators[0]?.belief?.dossier).toBeUndefined();
    expect(investigators[0]?.belief?.canVote).toBe(true);
    expect(storytellers.every((view) => view.belief?.canVote === false)).toBe(true);
    const factual = storytellers.find((view) => view.belief?.role === 'factual');
    const fictional = storytellers.find((view) => view.belief?.role === 'fictional');
    expect(factual?.belief?.dossier?.factual).toBe(true);
    expect(fictional?.belief?.dossier?.factual).toBe(false);
    expect(JSON.stringify(investigators[0])).not.toContain(factual!.belief!.dossier!.narrative);
  });

  it('awards exact investigator and storyteller scores from a locked ballot', () => {
    const { game, now } = match(3);
    openVoting(game);
    expect(game.getPublicState().belief?.truth?.sources).toBeUndefined();
    const investigator = ['p1', 'p2', 'p3'].find((id) => game.getPlayerView(id).belief?.role === 'investigator')!;
    const truth = game.getPublicState().belief!.stories.find((story) =>
      game.getPlayerView(['p1', 'p2', 'p3'].find((id) => game.getPlayerView(id).belief?.role === 'factual')!).belief?.dossier?.title === story.title,
    )!;
    game.vote(investigator, game.getPublicState().belief!.roundId, truth.id, 'certain');
    finishTimed(game, now);
    while (game.getPublicState().phase !== 'scoring') game.advance();
    const scores = game.getPublicState().scores;
    expect(scores[investigator]).toBe(300);
    const factualId = ['p1', 'p2', 'p3'].find((id) => game.getPlayerView(id).belief?.role === 'factual')!;
    const fictionalId = ['p1', 'p2', 'p3'].find((id) => game.getPlayerView(id).belief?.role === 'fictional')!;
    expect(scores[factualId]).toBe(300);
    expect(scores[fictionalId]).toBe(0);
    expect(game.getPublicState().phase).toBe('scoring');
    game.advance();
    expect(game.getPublicState().belief?.truth?.sources?.[0]?.url).toBe('https://example.test/record');
  });

  it('gives every three-player seat each role across a balanced match', () => {
    const now = { value: 1_000 };
    const config = beliefConfigSchema.parse({ ...defaultBeliefConfig, rotation: 'balanced', progression: 'manual', editableVotes: 'off' });
    const game = new BeliefMatch(config, [pack('a'), pack('b'), pack('c')], players(3), 'rotate', () => now.value);
    const seen = { p1: new Set<string>(), p2: new Set<string>(), p3: new Set<string>() };
    for (let round = 0; round < 3; round += 1) {
      openVoting(game);
      for (const id of ['p1', 'p2', 'p3'] as const) seen[id].add(game.getPlayerView(id).belief!.role);
      const investigator = ['p1', 'p2', 'p3'].find((id) => game.getPlayerView(id).belief?.canVote)!;
      const story = game.getPublicState().belief!.stories[0]!;
      game.vote(investigator, game.getPublicState().belief!.roundId, story.id, 'unsure');
      finishTimed(game, now);
      while (!['leaderboard', 'complete'].includes(game.getPublicState().phase)) game.advance();
      if (round < 2) game.advance();
    }
    game.advance();
    expect(game.getPublicState().phase).toBe('complete');
    expect(Object.values(seen).map((roles) => [...roles].sort())).toEqual([
      ['factual', 'fictional', 'investigator'],
      ['factual', 'fictional', 'investigator'],
      ['factual', 'fictional', 'investigator'],
    ]);
    expect(game.getPublicState().belief?.comparable).toBe(true);
    expect(game.getPublicState().rankings).toHaveLength(3);
  });

  it('runs solo practice without inventing extra players or storytelling scores', () => {
    const { game, now } = match(1);
    openVoting(game);
    const state = game.getPublicState();
    expect(state.mode).toBe('solo');
    expect(state.belief?.practice).toBe(true);
    expect(state.belief?.stories).toHaveLength(3);
    expect(state.belief?.stories.every((story) => story.playerId === null && story.summary)).toBe(true);
    expect(game.getPlayerView('p1').belief?.canVote).toBe(true);
    const truthTitle = pack('case-1').factual.title;
    const truth = state.belief!.stories.find((story) => story.title === truthTitle)!;
    game.vote('p1', state.belief!.roundId, truth.id, 'confident');
    finishTimed(game, now);
    while (game.getPublicState().phase !== 'complete') game.advance();
    expect(game.getPublicState().scores.p1).toBe(200);
    expect(game.getPublicState().soloPerformance).toMatchObject({ correct: 1, incorrect: 0, unanswered: 0, score: 200 });
  });

  it('restores a reconnecting storyteller without exposing another dossier', () => {
    const { game, now } = match(4);
    openVoting(game);
    const storyteller = ['p1', 'p2', 'p3', 'p4'].find((id) => game.getPlayerView(id).belief?.dossier)!;
    const other = ['p1', 'p2', 'p3', 'p4'].find((id) => id !== storyteller)!;
    const before = game.getPlayerView(storyteller).belief?.dossier;
    game.setPlayerConnected(storyteller, false);
    expect(game.getPlayerView(storyteller).belief?.dossier).toBeUndefined();
    expect(JSON.stringify(game.getPlayerView(other))).not.toContain(before!.narrative);
    expect(() => game.skip()).toThrow(/20 seconds/);
    now.value += 21_000;
    game.setPlayerConnected(storyteller, true);
    expect(game.getPlayerView(storyteller).belief?.dossier?.narrative).toBe(before!.narrative);
  });

  it('supports twelve investigators and storytellers without leaking votes early', () => {
    const { game } = match(12);
    openVoting(game);
    const state = game.getPublicState();
    expect(state.belief?.stories).toHaveLength(3);
    expect(state.belief?.eligibleVotes).toBe(9);
    const voters = players(12).map((player) => player.id).filter((id) => game.getPlayerView(id).belief?.canVote);
    expect(voters).toHaveLength(9);
    game.vote(voters[0]!, state.belief!.roundId, state.belief!.stories[0]!.id, 'unsure');
    expect(game.getPublicState().belief?.votesIn).toBe(1);
    expect(game.getPublicState().belief?.tallies).toBeUndefined();
    expect(game.getPlayerView(voters[1]!).belief?.vote).toBeUndefined();
  });

  it('keeps voting and vote lock on the timer', () => {
    const { game, now } = match(3);
    openVoting(game);
    expect(() => game.advance()).toThrow(/timer ends/);
    expect(game.getPublicState().phase).toBe('voting');
    now.value += (game.getPublicState().remainingMs ?? 0) + 1;
    game.tick();
    expect(game.getPublicState().phase).toBe('vote-lock');
    expect(() => game.advance()).toThrow(/timer ends/);
    finishTimed(game, now);
    expect(game.getPublicState().phase).toBe('truth');
  });
});

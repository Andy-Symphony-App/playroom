import { describe, expect, it } from 'vitest';
import type { PublicGame, PublicSessionState } from '@playroom/shared';
import { isLocked, MAX_LOCK_MS, MIN_LOCK_MS } from './action-lock';
import { hostAdvanceLabel, hostView, playMode, startBlockedReason } from './controller';
import { draftText, moveTile, pruneDraft, tileStyle } from './mischief-draft';

const game = { id: 'shake-it', name: 'Shake It!', availability: 'available', minPlayers: 1 } as PublicGame;

function state(partial: Record<string, unknown> = {}): PublicSessionState {
  return {
    selectedGameId: 'shake-it',
    players: [{ connected: true }],
    gameConfig: { questionQuantity: 5 },
    matchingContentCount: 10,
    gameplay: null,
    ...partial,
  } as unknown as PublicSessionState;
}

describe('controller flow', () => {
  it('maps server screens to the host steps', () => {
    expect(hostView('welcome')).toBe('choose');
    expect(hostView('category')).toBe('choose');
    expect(hostView('game-info')).toBe('intro');
    expect(hostView('game-config')).toBe('settings');
    expect(hostView('lobby')).toBe('lobby');
  });

  it('names the play mode per game', () => {
    expect(playMode('shake-it', 1)).toBe('Solo');
    expect(playMode('shake-it', 2)).toBe('Multiplayer');
    expect(playMode('word-mischief', 2)).toBe('Creative');
    expect(playMode('word-mischief', 3)).toBe('Competitive');
    expect(playMode('beyond-belief', 2)).toBe('Practice');
    expect(playMode('beyond-belief', 3)).toBe('Panel');
    expect(playMode('lost-in-doodle', 1)).toBe('Practice');
    expect(playMode('lost-in-doodle', 3)).toBe('Party');
  });

  it('explains why starting is unavailable', () => {
    expect(startBlockedReason(state(), game, 'connected')).toBe('');
    expect(startBlockedReason(state(), game, 'reconnecting')).toMatch(/Reconnecting/);
    expect(startBlockedReason(state({ matchingContentCount: 2 }), game, 'connected')).toMatch(/only 2 match/);
    expect(startBlockedReason(state({ players: [{ connected: false }] }), game, 'connected')).toMatch(/at least 1/);
  });

  it('uses the connected roster to count cases for a balanced panel', () => {
    const belief = { ...game, id: 'beyond-belief', name: 'Beyond Belief' };
    const selected = {
      selectedGameId: belief.id,
      gameConfig: { roundCount: 6, rotation: 'balanced' },
      matchingContentCount: 3,
      players: [{ connected: true }, { connected: false }, { connected: true }, { connected: true }],
    };
    expect(startBlockedReason(state(selected), belief, 'connected')).toBe('');
    expect(startBlockedReason(state({ ...selected, matchingContentCount: 2 }), belief, 'connected')).toContain('Needs 3 cases');
    expect(startBlockedReason(state({ ...selected, players: selected.players.slice(0, 3) }), belief, 'connected')).toContain('Needs 6 cases');
  });

  it('offers the host a next step only when progression is manual', () => {
    const reveal = { phase: 'reveal', progression: 'manual', paused: false, currentSubmissionIndex: 0, submissionCount: 3 };
    const mischief = (gameplay: object, players = 3) =>
      state({ selectedGameId: 'word-mischief', gameplay, players: Array(players).fill({ connected: true }) });
    expect(hostAdvanceLabel(mischief(reveal))).toBe('Next message');
    expect(hostAdvanceLabel(mischief({ ...reveal, currentSubmissionIndex: 2 }))).toBe('Start voting');
    expect(hostAdvanceLabel(mischief({ ...reveal, currentSubmissionIndex: 2 }, 2))).toBe('Show who wrote them');
    expect(hostAdvanceLabel(mischief({ ...reveal, progression: 'automatic' }))).toBeNull();
    expect(hostAdvanceLabel(mischief({ ...reveal, phase: 'writing' }))).toBeNull();
    expect(hostAdvanceLabel(mischief({ ...reveal, phase: 'leaderboard', roundNumber: 2, roundCount: 2 }))).toBe('Finish game');
  });
});

describe('duplicate action lock', () => {
  it('blocks a double tap, then releases once state moves on', () => {
    expect(isLocked(null, 'a', 'a', 0)).toBe(false);
    expect(isLocked(0, 'a', 'b', MIN_LOCK_MS - 1)).toBe(true);
    expect(isLocked(0, 'a', 'a', MIN_LOCK_MS)).toBe(true);
    expect(isLocked(0, 'a', 'b', MIN_LOCK_MS)).toBe(false);
    expect(isLocked(0, 'a', 'a', MAX_LOCK_MS)).toBe(false);
  });
});

describe('word mischief draft', () => {
  const tiles = [
    { id: '1', value: 'soggy', category: 'adjective' },
    { id: '2', value: 'pigeon', category: 'noun' },
  ];

  it('moves a selected word without leaving the message', () => {
    expect(moveTile(['1', '2'], 1, -1)).toEqual({ draft: ['2', '1'], index: 0 });
    expect(moveTile(['1', '2'], 0, -1)).toEqual({ draft: ['1', '2'], index: 0 });
  });

  it('builds the locked message and drops redrawn words', () => {
    expect(draftText(['1', '2', '!'], tiles)).toBe('soggy pigeon!');
    expect(pruneDraft(['1', 'gone', '.'], tiles)).toEqual(['1', '.']);
  });

  it('gives a tile the same paper style every time', () => {
    expect(tileStyle('round:player:7')).toBe(tileStyle('round:player:7'));
    expect(tileStyle('abc')).toBeLessThan(6);
  });
});

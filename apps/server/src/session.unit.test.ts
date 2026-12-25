import { describe, expect, it } from 'vitest';
import { PlayroomError } from './errors.js';
import { SessionManager } from './session.js';

function createSession(now = () => 1_000, hostGraceMs = 5_000) {
  return new SessionManager({
    maxPlayers: 12,
    hostGraceMs,
    advertisedBaseUrl: 'http://192.168.1.20:3000',
    now,
  });
}

function join(session: SessionManager, name: string, socketId: string) {
  return session.joinPlayer({ displayName: name, avatar: 'comet', colour: '#f5c542' }, socketId);
}

describe('SessionManager', () => {
  it('assigns the first registered player as host', () => {
    const session = createSession();
    const first = join(session, 'Ada', 'socket-1');
    const second = join(session, 'Bea', 'socket-2');
    const state = session.getPublicState();
    expect(state.host.playerId).toBe(first.playerId);
    expect(state.players.find((player) => player.id === first.playerId)?.isHost).toBe(true);
    expect(state.players.find((player) => player.id === second.playerId)?.isHost).toBe(false);
    expect(session.isHostSocket('socket-1')).toBe(true);
    expect(session.isHostSocket('socket-2')).toBe(false);
    expect(state.screen).toBe('main-menu');
  });

  it('keeps a single host when two players register in sequence', () => {
    const session = createSession();
    join(session, 'Ada', 'socket-1');
    join(session, 'Bea', 'socket-2');
    expect(session.getPublicState().players.filter((player) => player.isHost)).toHaveLength(1);
  });

  it('rejects host commands from players without host permission', () => {
    const session = createSession();
    join(session, 'Ada', 'socket-1');
    join(session, 'Bea', 'socket-2');
    expect(() => session.applyHostCommand('socket-2', { type: 'navigate.main-menu' })).toThrow(/current host/);
  });

  it('lets a player reconnect with the same identity and host permission', () => {
    const session = createSession();
    const joined = join(session, 'Ada', 'socket-1');
    session.markPlayerDisconnected('socket-1');
    expect(session.getPublicState().players[0]?.connected).toBe(false);
    expect(session.getPublicState().host.connected).toBe(false);

    const resumed = session.resumePlayer(joined.sessionId, joined.playerId, joined.reconnectToken, 'socket-2');
    expect(resumed.credentials.playerId).toBe(joined.playerId);
    expect(session.getPublicState().players[0]?.connected).toBe(true);
    expect(session.getPublicState().players[0]?.isHost).toBe(true);
    expect(session.isHostSocket('socket-2')).toBe(true);
  });

  it('transfers hosting without changing player identity', () => {
    const session = createSession();
    const host = join(session, 'Ada', 'socket-1');
    const next = join(session, 'Bea', 'socket-2');
    session.transferHost('socket-1', next.playerId);
    const state = session.getPublicState();
    expect(state.host.playerId).toBe(next.playerId);
    expect(state.players.find((player) => player.id === host.playerId)?.isHost).toBe(false);
    expect(state.players.find((player) => player.id === next.playerId)?.displayName).toBe('Bea');
    expect(session.isHostSocket('socket-1')).toBe(false);
    expect(session.isHostSocket('socket-2')).toBe(true);
    expect(state.host.notice).toContain('Bea');
  });

  it('keeps hosting during a short disconnection and reassigns after the grace period', () => {
    let now = 1_000;
    const session = createSession(() => now, 5_000);
    const host = join(session, 'Ada', 'socket-1');
    const next = join(session, 'Bea', 'socket-2');
    session.markPlayerDisconnected('socket-1');
    expect(session.getPublicState().host.playerId).toBe(host.playerId);
    now = 4_000;
    expect(session.tickHost()).toBe(false);
    expect(session.getPublicState().host.playerId).toBe(host.playerId);
    now = 7_000;
    expect(session.tickHost()).toBe(true);
    expect(session.getPublicState().host.playerId).toBe(next.playerId);
    expect(session.getPublicState().players.find((player) => player.id === host.playerId)?.isHost).toBe(false);
  });

  it('does not reassign hosting if the host reconnects during the grace period', () => {
    let now = 1_000;
    const session = createSession(() => now, 5_000);
    const host = join(session, 'Ada', 'socket-1');
    join(session, 'Bea', 'socket-2');
    session.markPlayerDisconnected('socket-1');
    now = 3_000;
    session.resumePlayer(host.sessionId, host.playerId, host.reconnectToken, 'socket-3');
    now = 10_000;
    expect(session.tickHost()).toBe(false);
    expect(session.getPublicState().host.playerId).toBe(host.playerId);
  });

  it('lets the operator reassign host responsibility', () => {
    const session = createSession();
    join(session, 'Ada', 'socket-1');
    const next = join(session, 'Bea', 'socket-2');
    session.assignHostByOperator(next.playerId);
    expect(session.getPublicState().host.playerId).toBe(next.playerId);
    expect(session.isHostSocket('socket-2')).toBe(true);
  });

  it('invalidates credentials when the session is reset', () => {
    const session = createSession();
    const player = join(session, 'Ada', 'player-socket');
    session.reset();
    expect(() =>
      session.resumePlayer(player.sessionId, player.playerId, player.reconnectToken, 'player-socket'),
    ).toThrow(/no longer active|invalid/);
  });

  it('supports twelve players and rejects a thirteenth', () => {
    const session = createSession();
    for (let index = 0; index < 12; index += 1) {
      join(session, `P${index + 1}`, `socket-${index}`);
    }
    expect(session.getPublicState().players).toHaveLength(12);
    expect(session.getPublicState().players.filter((player) => player.isHost)).toHaveLength(1);
    expect(() => join(session, 'P13', 'socket-13')).toThrow(/already has 12 players/);
  });

  it('migrates geometric avatars and accepts a custom emoji', () => {
    const session = createSession();
    const first = session.joinPlayer({ displayName: 'Ada', avatar: 'comet', colour: '#f5c542' }, 'socket-1');
    session.joinPlayer({ displayName: 'Bea', avatar: '🦊', colour: '#ff4d8d' }, 'socket-2');
    expect(session.getPublicState().players[0]?.avatar).toBe('☄️');
    session.updatePlayer('socket-1', { displayName: 'Ada', avatar: '👩🏽', colour: '#3ee0c5' });
    expect(session.getPublicState().players.find((player) => player.id === first.playerId)?.avatar).toBe('👩🏽');
    session.joinPlayer({ displayName: 'Cara', avatar: '🦊', colour: '#ff4d8d' }, 'socket-3');
    expect(session.getPublicState().players.filter((player) => player.avatar === '🦊')).toHaveLength(2);
  });

  it('lets a player edit their profile between games', () => {
    const session = createSession();
    join(session, 'Ada', 'socket-1');
    join(session, 'Bea', 'socket-2');
    session.updatePlayer('socket-1', { displayName: 'Ada Lovelace', avatar: 'spark', colour: '#3ee0c5' });
    expect(session.getPublicState().players[0]?.displayName).toBe('Ada Lovelace');
    expect(() =>
      session.updatePlayer('socket-1', { displayName: 'bea', avatar: 'spark', colour: '#3ee0c5' }),
    ).toThrow(/already in use/);
  });

  it('simulates disconnect and reconnect in development', () => {
    const session = new SessionManager({
      maxPlayers: 12,
      advertisedBaseUrl: 'http://192.168.1.20:3000',
      simulationEnabled: true,
    });
    const simulated = session.simulateJoin({ displayName: 'Sim 1' });
    session.simulateDisconnect(simulated.playerId);
    expect(session.getPublicState().players[0]?.connected).toBe(false);
    session.simulateReconnect(simulated.playerId);
    expect(session.getPublicState().players[0]?.connected).toBe(true);
    expect(session.getPublicState().players[0]?.simulated).toBe(true);
    expect(session.getPublicState().players[0]?.isHost).toBe(true);
  });

  it('keeps host navigation on the server', () => {
    const session = createSession();
    join(session, 'Ada', 'host-socket');
    session.applyHostCommand('host-socket', { type: 'navigate.main-menu' });
    session.applyHostCommand('host-socket', { type: 'navigate.category', category: 'quiz' });
    session.applyHostCommand('host-socket', { type: 'navigate.game', gameId: 'shake-it' });
    expect(session.getPublicState().screen).toBe('game-info');
    expect(session.getPublicState().selectedGameId).toBe('shake-it');
  });

  it('does not expose reconnect tokens in public state', () => {
    const session = createSession();
    const joined = join(session, 'Ada', 'socket-1');
    const publicText = JSON.stringify(session.getPublicState());
    expect(publicText).not.toContain(joined.reconnectToken);
    expect(publicText).not.toContain('reconnectToken');
  });

  it('refuses to kick the current host', () => {
    const session = createSession();
    const host = join(session, 'Ada', 'socket-1');
    join(session, 'Bea', 'socket-2');
    expect(() => session.applyHostCommand('socket-1', { type: 'player.kick', playerId: host.playerId })).toThrow(
      PlayroomError,
    );
  });
});

describe('SessionManager lobby navigation', () => {
  function atShakeInfo() {
    const session = createSession();
    join(session, 'Ada', 'socket-1');
    session.applyHostCommand('socket-1', { type: 'navigate.game', gameId: 'shake-it' });
    return session;
  }

  it('applies settings and opens the lobby in one command', () => {
    const session = atShakeInfo();
    session.applyHostCommand('socket-1', { type: 'navigate.config' });
    const config = { ...session.getPublicState().gameConfig!, questionQuantity: 3 };
    session.applyHostCommand('socket-1', { type: 'navigate.lobby', config });
    expect(session.getPublicState().screen).toBe('lobby');
    expect(session.getPublicState().gameConfig?.questionQuantity).toBe(3);
  });

  it('stays on settings when a value is invalid', () => {
    const session = atShakeInfo();
    session.applyHostCommand('socket-1', { type: 'navigate.config' });
    const config = { ...session.getPublicState().gameConfig!, questionQuantity: 999 };
    expect(() => session.applyHostCommand('socket-1', { type: 'navigate.lobby', config })).toThrow(/Check the game settings/);
    expect(session.getPublicState().screen).toBe('game-config');
    expect(session.getPublicState().gameConfig?.questionQuantity).not.toBe(999);
  });

  it('refuses settings from a player who is not the host', () => {
    const session = atShakeInfo();
    join(session, 'Bea', 'socket-2');
    expect(() => session.applyHostCommand('socket-2', { type: 'navigate.lobby', config: {} })).toThrow(/current host/);
    expect(session.getPublicState().screen).toBe('game-info');
  });
});

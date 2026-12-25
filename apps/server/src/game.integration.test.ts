import { ClientEvents, ServerEvents } from '@playroom/shared';
import { io as ioc, type Socket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import { startPlayroomServer, type PlayroomServer } from './app.js';

let server: PlayroomServer | undefined;
const sockets: Socket[] = [];

interface GameState {
  screen: string;
  gameplay: {
    phase: string;
    questionId: string | null;
    revealedAnswer: string | null;
    choices: string[];
    scores: Record<string, number>;
  } | null;
}

async function start() {
  server = await startPlayroomServer({
    host: '127.0.0.1',
    port: 0,
    publicPort: 7420,
    isProduction: false,
    advertisedUrlOverride: 'http://127.0.0.1:7420',
    databasePath: ':memory:',
    simulationEnabled: true,
  });
  const address = server.app.server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Server did not bind a TCP port.');
  }
  return `http://127.0.0.1:${address.port}`;
}

function connect(url: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = ioc(url, { transports: ['websocket'], forceNew: true });
    sockets.push(socket);
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', reject);
  });
}

function once<T>(socket: Socket, event: string): Promise<T> {
  return new Promise((resolve) => {
    socket.once(event, (payload: T) => resolve(payload));
  });
}

function waitForState(socket: Socket, predicate: (state: GameState) => boolean) {
  return new Promise<GameState>((resolve) => {
    const onState = (state: GameState) => {
      if (predicate(state)) {
        socket.off(ServerEvents.stateSync, onState);
        resolve(state);
      }
    };
    socket.on(ServerEvents.stateSync, onState);
  });
}

async function joinHost(url: string) {
  const host = await connect(url);
  const joined = once(host, ServerEvents.playerJoined);
  host.emit(ClientEvents.playerJoin, { displayName: 'Host', avatar: 'halo', colour: '#ff4d8d' });
  await joined;
  return host;
}

async function configureShortGame(host: Socket, extras: Record<string, string | number> = {}) {
  host.emit(ClientEvents.hostCommand, { type: 'navigate.category', category: 'quiz' });
  host.emit(ClientEvents.hostCommand, { type: 'navigate.game', gameId: 'shake-it' });
  host.emit(ClientEvents.hostCommand, { type: 'navigate.config' });
  host.emit(ClientEvents.hostCommand, {
    type: 'config.update',
    config: {
      questionQuantity: 1,
      category: 'any',
      difficulty: 'mixed',
      questionFormat: 'mixed',
      contentProfile: 'all-ages',
      introSeconds: 1,
      buzzerSeconds: 8,
      answerSeconds: 8,
      pointsCorrect: 100,
      incorrectPenalty: 0,
      stealOnIncorrect: 'yes',
      progression: 'automatic',
      ...extras,
    },
  });
  host.emit(ClientEvents.hostCommand, { type: 'navigate.lobby' });
}

afterEach(async () => {
  for (const socket of sockets) {
    socket.close();
  }
  sockets.length = 0;
  await server?.close();
  server = undefined;
});

describe('Shake It gameplay integration', () => {
  it('plays a complete offline game with a participating host and hides answers until reveal', async () => {
    const url = await start();
    const host = await joinHost(url);

    const player = await connect(url);
    const joined = once(player, ServerEvents.playerJoined);
    player.emit(ClientEvents.playerJoin, { displayName: 'Ada', avatar: 'comet', colour: '#f5c542' });
    await joined;

    await configureShortGame(host);
    const privateViews: Array<{ choices: string[]; canAnswer: boolean; prompt: string | null }> = [];
    player.on(ServerEvents.gamePrivate, (view: { choices: string[]; canAnswer: boolean; prompt: string | null } | null) => {
      if (view) {
        privateViews.push(view);
      }
    });

    const open = waitForState(player, (state) => state.gameplay?.phase === 'buzzers-open');
    host.emit(ClientEvents.hostCommand, { type: 'game.start' });
    const buzzState = await open;
    expect(JSON.stringify(buzzState)).not.toContain('correctAnswer');
    expect(buzzState.gameplay?.revealedAnswer).toBeNull();
    const publicDuringPlay = await fetch(`${url}/api/public-state`);
    expect(await publicDuringPlay.text()).not.toContain('correctAnswer');

    const answering = waitForState(player, (state) => state.gameplay?.phase === 'answering');
    player.emit(ClientEvents.gameBuzz, { questionId: buzzState.gameplay?.questionId });
    const answerState = await answering;
    expect(answerState.gameplay?.revealedAnswer).toBeNull();
    const latestPrivate = privateViews.at(-1);
    expect(latestPrivate?.canAnswer).toBe(true);
    expect(latestPrivate?.prompt).toBeTruthy();
    expect(JSON.stringify(latestPrivate)).not.toContain('correctAnswer');
    const choice = latestPrivate?.choices[0] ?? answerState.gameplay?.choices[0];
    player.emit(ClientEvents.gameAnswer, { questionId: answerState.gameplay?.questionId, choice });

    const complete = await waitForState(player, (state) => state.gameplay?.phase === 'complete');
    expect(complete.gameplay?.phase).toBe('complete');

    host.emit(ClientEvents.hostCommand, { type: 'game.return-menu' });
    const menu = await waitForState(player, (state) => state.screen === 'main-menu');
    expect(menu.screen).toBe('main-menu');
  }, 40000);

  it('plays a complete solo game and rematches without rejoining', async () => {
    const url = await start();
    const host = await joinHost(url);
    await configureShortGame(host);
    const open = waitForState(host, (state) => state.gameplay?.phase === 'buzzers-open');
    host.emit(ClientEvents.hostCommand, { type: 'game.start' });
    const buzzState = await open;
    expect(buzzState.gameplay?.phase).toBe('buzzers-open');
    const answering = waitForState(host, (state) => state.gameplay?.phase === 'answering');
    host.emit(ClientEvents.gameBuzz, { questionId: buzzState.gameplay?.questionId });
    const answerState = await answering;
    host.emit(ClientEvents.gameAnswer, {
      questionId: answerState.gameplay?.questionId,
      choice: answerState.gameplay?.choices[0],
    });
    const complete = await waitForState(host, (state) => state.gameplay?.phase === 'complete');
    expect(complete.gameplay?.phase).toBe('complete');

    const reopen = waitForState(host, (state) => state.gameplay?.phase === 'buzzers-open');
    host.emit(ClientEvents.hostCommand, { type: 'game.rematch' });
    const rematch = await reopen;
    expect(rematch.gameplay?.phase).toBe('buzzers-open');
  }, 40000);

  it('rejects player host commands, unauthenticated buzzes, and insufficient content', async () => {
    const url = await start();
    const player = await connect(url);
    const errorPromise = once<{ code: string }>(player, ServerEvents.error);
    player.emit(ClientEvents.hostCommand, { type: 'game.start' });
    expect((await errorPromise).code).toBe('HOST_UNAUTHORISED');

    const buzzError = once<{ code: string }>(player, ServerEvents.error);
    player.emit(ClientEvents.gameBuzz, { questionId: 'q1' });
    expect((await buzzError).code).toBe('UNAUTHENTICATED');

    const host = await joinHost(url);
    const other = await connect(url);
    const joined = once(other, ServerEvents.playerJoined);
    other.emit(ClientEvents.playerJoin, { displayName: 'Bea', avatar: 'nova', colour: '#3ee0c5' });
    await joined;
    await configureShortGame(host, { questionQuantity: 30, category: 'Space', difficulty: 'expert' });
    const startError = once<{ code: string }>(host, ServerEvents.error);
    host.emit(ClientEvents.hostCommand, { type: 'game.start' });
    expect((await startError).code).toBe('INSUFFICIENT_CONTENT');
  });

  it('restores gameplay after a player reconnects and supports twelve players', async () => {
    const url = await start();
    const host = await joinHost(url);
    const players: Array<{ socket: Socket; creds: { sessionId: string; playerId: string; reconnectToken: string } }> = [];
    for (let index = 0; index < 11; index += 1) {
      const socket = await connect(url);
      const joined = once<{ sessionId: string; playerId: string; reconnectToken: string }>(socket, ServerEvents.playerJoined);
      socket.emit(ClientEvents.playerJoin, {
        displayName: `P${index + 1}`,
        avatar: 'comet',
        colour: '#f5c542',
      });
      players.push({ socket, creds: await joined });
    }

    await configureShortGame(host);
    const first = players[0]!;
    const open = waitForState(first.socket, (state) => state.gameplay?.phase === 'buzzers-open');
    host.emit(ClientEvents.hostCommand, { type: 'game.start' });
    const buzzState = await open;
    first.socket.close();

    const resumed = await connect(url);
    const restored = once(resumed, ServerEvents.playerJoined);
    resumed.emit(ClientEvents.hello, {
      role: 'player',
      sessionId: first.creds.sessionId,
      playerId: first.creds.playerId,
      reconnectToken: first.creds.reconnectToken,
    });
    await restored;
    const restoredState = await waitForState(resumed, (state) => state.gameplay?.phase === 'buzzers-open');
    expect(restoredState.gameplay?.questionId).toBe(buzzState.gameplay?.questionId);

    const answering = waitForState(resumed, (state) => state.gameplay?.phase === 'answering');
    resumed.emit(ClientEvents.gameBuzz, { questionId: restoredState.gameplay?.questionId });
    await answering;
  }, 40000);
});

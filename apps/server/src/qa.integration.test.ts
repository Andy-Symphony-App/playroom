import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ClientEvents, ServerEvents } from '@playroom/shared';
import { io as ioc, type Socket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import { startPlayroomServer, type PlayroomServer } from './app.js';

let server: PlayroomServer | undefined;
const sockets: Socket[] = [];

async function start(databasePath = ':memory:') {
  server = await startPlayroomServer({
    host: '127.0.0.1',
    port: 0,
    publicPort: 4177,
    isProduction: false,
    advertisedUrlOverride: 'http://127.0.0.1:4177',
    databasePath,
    backupDir: mkdtempSync(path.join(tmpdir(), 'playroom-qa-backup-')),
    simulationEnabled: true,
    testMode: true,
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

function waitForState(socket: Socket, predicate: (state: { gameplay: { phase: string; questionId: string | null; scores: Record<string, number>; revealedAnswer?: string | null; mode?: string } | null; screen: string; host: { playerId: string | null }; players: unknown[] }) => boolean) {
  return new Promise<{ gameplay: { phase: string; questionId: string | null; scores: Record<string, number>; revealedAnswer?: string | null; mode?: string } | null; screen: string; host: { playerId: string | null }; players: unknown[] }>((resolve) => {
    const onState = (state: { gameplay: { phase: string; questionId: string | null; scores: Record<string, number>; revealedAnswer?: string | null; mode?: string } | null; screen: string; host: { playerId: string | null }; players: unknown[] }) => {
      if (predicate(state)) {
        socket.off(ServerEvents.stateSync, onState);
        resolve(state);
      }
    };
    socket.on(ServerEvents.stateSync, onState);
  });
}

async function join(url: string, displayName: string) {
  const socket = await connect(url);
  const joined = once<{ playerId: string; sessionId: string; reconnectToken: string }>(socket, ServerEvents.playerJoined);
  socket.emit(ClientEvents.playerJoin, { displayName, avatar: '🦊', colour: '#f5c542' });
  return { socket, creds: await joined };
}

afterEach(async () => {
  for (const socket of sockets) {
    socket.close();
  }
  sockets.length = 0;
  await server?.close();
  server = undefined;
});

describe('QA protocol coverage', () => {
  it('scores exact Shake It! points, rejects duplicates, and hides answers', async () => {
    const url = await start();
    const host = await join(url, 'Host');
    const ada = await join(url, 'Ada');
    host.socket.emit(ClientEvents.hostCommand, { type: 'navigate.category', category: 'quiz' });
    host.socket.emit(ClientEvents.hostCommand, { type: 'navigate.game', gameId: 'shake-it' });
    host.socket.emit(ClientEvents.hostCommand, { type: 'navigate.config' });
    host.socket.emit(ClientEvents.hostCommand, {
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
      },
    });
    host.socket.emit(ClientEvents.hostCommand, { type: 'navigate.lobby' });
    const open = waitForState(host.socket, (state) => state.gameplay?.phase === 'buzzers-open');
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.start' });
    const buzzState = await open;
    const inspect = (await fetch(`${url}/api/test/inspect`).then((response) => response.json())) as {
      shake: { correctAnswer: string; choices: string[] };
    };
    expect(buzzState.gameplay?.revealedAnswer ?? null).toBeNull();
    expect(JSON.stringify(buzzState)).not.toContain('correctAnswer');
    expect(inspect.shake.choices).toContain(inspect.shake.correctAnswer);
    ada.socket.emit(ClientEvents.gameBuzz, { questionId: buzzState.gameplay?.questionId });
    ada.socket.emit(ClientEvents.gameBuzz, { questionId: buzzState.gameplay?.questionId });
    await waitForState(ada.socket, (state) => state.gameplay?.phase === 'answering');
    ada.socket.emit(ClientEvents.gameAnswer, { questionId: buzzState.gameplay?.questionId, choice: inspect.shake.correctAnswer });
    const complete = await waitForState(ada.socket, (state) => state.gameplay?.phase === 'complete');
    expect(complete.gameplay?.scores[ada.creds.playerId]).toBe(100);
    expect(complete.gameplay?.scores[host.creds.playerId]).toBe(0);
  }, 40000);

  it('lets simulated test-lab players submit normal Word Mischief actions', async () => {
    const url = await start();
    const operator = await connect(url);
    const operatorReady = once(operator, ServerEvents.operatorSync);
    operator.emit(ClientEvents.hello, { role: 'operator' });
    await operatorReady;
    const host = await join(url, 'Human');
    operator.emit(ClientEvents.operatorTestLab, { action: 'add', displayName: 'Bot Ada', avatar: '🤖', colour: '#7aa2ff' });
    operator.emit(ClientEvents.operatorTestLab, { action: 'add', displayName: 'Bot Bea', avatar: '🐼', colour: '#3ee0c5' });
    await waitForState(host.socket, (state) => state.players.length === 3);
    host.socket.emit(ClientEvents.hostCommand, { type: 'navigate.category', category: 'party' });
    host.socket.emit(ClientEvents.hostCommand, { type: 'navigate.game', gameId: 'word-mischief' });
    host.socket.emit(ClientEvents.hostCommand, { type: 'navigate.config' });
    host.socket.emit(ClientEvents.hostCommand, {
      type: 'config.update',
      config: {
        roundCount: 1,
        writingSeconds: 15,
        contentProfile: 'all-ages',
        personalisation: 'off',
        wordAllowance: 45,
        redrawAllowance: 1,
        votingSeconds: 10,
        pointsPerVote: 100,
        winnerBonus: 100,
        progression: 'automatic',
        promptRestriction: 'generic',
      },
    });
    host.socket.emit(ClientEvents.hostCommand, { type: 'navigate.lobby' });
    const intro = waitForState(host.socket, (state) => state.gameplay?.phase === 'intro');
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.start' });
    await intro;
    const writing = await waitForState(host.socket, (state) => state.gameplay?.phase === 'writing');
    const inspect = (await fetch(`${url}/api/test/inspect`).then((response) => response.json())) as {
      players: Array<{ id: string; displayName: string; view: { tiles?: Array<{ id: string; category: string }> } | null }>;
    };
    const human = inspect.players.find((player) => player.displayName === 'Human');
    const adjective = human?.view?.tiles?.find((tile) => tile.category === 'adjective');
    expect(adjective).toBeDefined();
    host.socket.emit(ClientEvents.gameSubmit, {
      roundId: writing.gameplay?.questionId,
      tileIds: ['connector:I', 'connector:was', adjective!.id],
    });
    operator.emit(ClientEvents.operatorTestLab, { action: 'configure', autoPlay: true, delayMs: 0, shakeAnswers: 'correct' });
    const voting = await waitForState(host.socket, (state) => state.gameplay?.phase === 'voting');
    expect(voting.gameplay?.phase).toBe('voting');
  }, 40000);

  it('returns stale credentials after a restart of an isolated database', async () => {
    const databasePath = path.join(mkdtempSync(path.join(tmpdir(), 'playroom-qa-')), 'test.sqlite');
    const url = await start(databasePath);
    const host = await join(url, 'Riley');
    await server?.close();
    server = undefined;
    const restarted = await start(databasePath);
    const resumed = await connect(restarted);
    const error = once<{ code: string }>(resumed, ServerEvents.error);
    resumed.emit(ClientEvents.hello, {
      role: 'player',
      sessionId: host.creds.sessionId,
      playerId: host.creds.playerId,
      reconnectToken: host.creds.reconnectToken,
    });
    expect((await error).code).toMatch(/SESSION_EXPIRED|PLAYER_UNAUTHORISED/);
  }, 40000);
});

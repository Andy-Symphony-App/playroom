import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ClientEvents, ServerEvents } from '@playroom/shared';
import { io as ioc, type Socket } from 'socket.io-client';
import { describe, expect, it } from 'vitest';
import { startPlayroomServer } from './app.js';

const soakEnabled = process.env.PLAYROOM_SOAK === '1';

describe.skipIf(!soakEnabled)('multi-match soak', () => {
  it('runs repeated isolated matches without leaking players or matches', async () => {
    const started = Date.now();
    const startHeap = process.memoryUsage().heapUsed;
    const server = await startPlayroomServer({
      host: '127.0.0.1',
      port: 0,
      publicPort: 4177,
      isProduction: false,
      advertisedUrlOverride: 'http://127.0.0.1:4177',
      databasePath: ':memory:',
      backupDir: mkdtempSync(path.join(tmpdir(), 'playroom-soak-')),
      simulationEnabled: true,
      testMode: true,
    });
    const address = server.app.server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Server did not bind a TCP port.');
    }
    const url = `http://127.0.0.1:${address.port}`;
    const sockets: Socket[] = [];
    const connect = () =>
      new Promise<Socket>((resolve, reject) => {
        const socket = ioc(url, { transports: ['websocket'], forceNew: true });
        sockets.push(socket);
        socket.on('connect', () => resolve(socket));
        socket.on('connect_error', reject);
      });
    const once = <T,>(socket: Socket, event: string) =>
      new Promise<T>((resolve) => {
        socket.once(event, (payload: T) => resolve(payload));
      });
    const waitFor = (socket: Socket, phase: string) =>
      new Promise<void>((resolve) => {
        const onState = (state: { gameplay: { phase: string } | null }) => {
          if (state.gameplay?.phase === phase) {
            socket.off(ServerEvents.stateSync, onState);
            resolve();
          }
        };
        socket.on(ServerEvents.stateSync, onState);
      });

    const host = await connect();
    host.emit(ClientEvents.playerJoin, { displayName: 'Host', avatar: '🦊', colour: '#f5c542' });
    await once(host, ServerEvents.playerJoined);

    for (let match = 0; match < 3; match += 1) {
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
          buzzerSeconds: 5,
          answerSeconds: 5,
          pointsCorrect: 100,
          incorrectPenalty: 0,
          stealOnIncorrect: 'no',
          progression: 'automatic',
        },
      });
      host.emit(ClientEvents.hostCommand, { type: 'navigate.lobby' });
      const open = waitFor(host, 'buzzers-open');
      host.emit(ClientEvents.hostCommand, { type: 'game.start' });
      await open;
      const inspect = (await fetch(`${url}/api/test/inspect`).then((response) => response.json())) as {
        shake: { questionId: string; correctAnswer: string };
      };
      host.emit(ClientEvents.gameBuzz, { questionId: inspect.shake.questionId });
      await waitFor(host, 'answering');
      host.emit(ClientEvents.gameAnswer, { questionId: inspect.shake.questionId, choice: inspect.shake.correctAnswer });
      await waitFor(host, 'complete');
      host.emit(ClientEvents.hostCommand, { type: 'game.return-menu' });
    }

    const durationMs = Date.now() - started;
    const endHeap = process.memoryUsage().heapUsed;
    const report = {
      durationMs,
      startHeap,
      endHeap,
      heapDelta: endHeap - startHeap,
      matches: 3,
    };
    const reportDir = path.resolve('test-reports');
    mkdirSync(reportDir, { recursive: true });
    writeFileSync(path.join(reportDir, 'soak-resources.json'), JSON.stringify(report, null, 2));
    expect(server.session.getPublicState().players).toHaveLength(1);
    expect(server.session.getPublicState().gameplay).toBeNull();
    expect(endHeap - startHeap).toBeLessThan(80 * 1024 * 1024);

    for (const socket of sockets) {
      socket.close();
    }
    await server.close();
  }, 120000);
});

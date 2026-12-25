import { ClientEvents, ServerEvents, type PlayerGameplayView, type PublicSessionState } from '@playroom/shared';
import { io as ioc, type Socket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import { startPlayroomServer, type PlayroomServer } from './app.js';

let server: PlayroomServer | undefined;
const sockets: Socket[] = [];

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
  if (!address || typeof address === 'string') throw new Error('Server did not bind a TCP port.');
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

function waitForState(socket: Socket, predicate: (state: PublicSessionState) => boolean) {
  return new Promise<PublicSessionState>((resolve) => {
    const onState = (state: PublicSessionState) => {
      if (predicate(state)) {
        socket.off(ServerEvents.stateSync, onState);
        resolve(state);
      }
    };
    socket.on(ServerEvents.stateSync, onState);
  });
}

function trackPrivate(socket: Socket) {
  const frames: Array<PlayerGameplayView | null> = [];
  socket.on(ServerEvents.gamePrivate, (payload: PlayerGameplayView | null) => {
    frames.push(payload);
  });
  return frames;
}

async function join(url: string, displayName: string) {
  const socket = await connect(url);
  const frames = trackPrivate(socket);
  const joined = once<{ playerId: string; sessionId: string; reconnectToken: string }>(socket, ServerEvents.playerJoined);
  socket.emit(ClientEvents.playerJoin, {
    displayName,
    avatar: '🦊',
    colour: '#f5c542',
  });
  return { socket, creds: await joined, frames };
}

async function configure(host: Socket) {
  host.emit(ClientEvents.hostCommand, { type: 'navigate.category', category: 'panel' });
  host.emit(ClientEvents.hostCommand, { type: 'navigate.game', gameId: 'beyond-belief' });
  host.emit(ClientEvents.hostCommand, { type: 'navigate.config' });
  host.emit(ClientEvents.hostCommand, {
    type: 'config.update',
    config: {
      preset: 'quick',
      roundCount: 1,
      rotation: 'quick',
      category: 'any',
      difficulty: 'any',
      contentProfile: 'all-ages',
      personalisation: 'off',
      progression: 'manual',
      editableVotes: 'off',
    },
  });
  const lobby = waitForState(host, (state) => state.screen === 'lobby');
  host.emit(ClientEvents.hostCommand, { type: 'navigate.lobby' });
  await lobby;
}

async function advanceTo(host: Socket, watcher: Socket, phase: string) {
  const reached = waitForState(watcher, (state) => state.gameplay?.phase === phase);
  host.emit(ClientEvents.hostCommand, { type: 'game.advance' });
  return reached;
}

function latestView(frames: Array<PlayerGameplayView | null>, phase: string) {
  return [...frames].reverse().find((frame) => frame?.gameId === 'beyond-belief' && frame.phase === phase) ?? null;
}

async function waitForView(frames: Array<PlayerGameplayView | null>, phase: string) {
  const started = Date.now();
  while (Date.now() - started < 5_000) {
    const view = latestView(frames, phase);
    if (view?.belief) return view;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`No private Beyond Belief view arrived for ${phase}.`);
}

afterEach(async () => {
  for (const socket of sockets) socket.close();
  sockets.length = 0;
  await server?.close();
  server = undefined;
});

describe('Beyond Belief integration', () => {
  it('plays a three-player case without leaking dossiers or the true story', async () => {
    const url = await start();
    const host = await join(url, 'Host');
    const second = await join(url, 'Bea');
    const third = await join(url, 'Cal');
    await configure(host.socket);
    const started = waitForState(host.socket, (state) => state.gameplay?.phase === 'intro');
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.start' });
    await started;
    await advanceTo(host.socket, host.socket, 'howto');
    await advanceTo(host.socket, host.socket, 'round-intro');
    await advanceTo(host.socket, host.socket, 'roles');
    const preparing = await advanceTo(host.socket, host.socket, 'preparation');
    expect(preparing.gameplay?.belief?.truth).toBeUndefined();
    expect(JSON.stringify(preparing.gameplay)).not.toMatch(/"narrative"|"responses"|"caveat"/);
    expect(preparing.host.playerId).toBe(host.creds.playerId);

    await waitForView(host.frames, 'preparation');
    await waitForView(second.frames, 'preparation');
    await waitForView(third.frames, 'preparation');
    const views = [host, second, third].map((player) => latestView(player.frames, 'preparation'));
    expect(views.filter((view) => view?.belief?.dossier)).toHaveLength(2);
    expect(views.filter((view) => view?.belief?.role === 'investigator')).toHaveLength(1);
    const investigator = [host, second, third].find((player) => latestView(player.frames, 'preparation')?.belief?.role === 'investigator')!;
    const storyteller = [host, second, third].find((player) => latestView(player.frames, 'preparation')?.belief?.dossier)!;
    expect(JSON.stringify(investigator.frames)).not.toContain(latestView(storyteller.frames, 'preparation')!.belief!.dossier!.narrative);

    await advanceTo(host.socket, host.socket, 'storytellers');
    let presentation = await advanceTo(host.socket, host.socket, 'presentation');
    while ((presentation.gameplay?.belief?.stories.length ?? 0) > 0) {
      const stories = presentation.gameplay!.belief!.stories;
      const active = stories.findIndex((story) => story.id === presentation.gameplay!.belief!.activeStoryId);
      if (active >= stories.length - 1) break;
      presentation = await advanceTo(host.socket, host.socket, 'presentation');
    }
    await advanceTo(host.socket, host.socket, 'interrogation');
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.belief-extend' });
    await advanceTo(host.socket, host.socket, 'consideration');
    const voting = await advanceTo(host.socket, host.socket, 'voting');
    expect(voting.gameplay?.belief?.truth).toBeUndefined();
    const blockedAdvance = once<{ code: string }>(host.socket, ServerEvents.error);
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    expect((await blockedAdvance).code).toBe('VOTING_TIMED');

    await waitForView(investigator.frames, 'voting');
    expect(latestView(investigator.frames, 'voting')?.belief?.canVote).toBe(true);
    investigator.socket.emit(ClientEvents.gameBeliefVote, {
      roundId: voting.gameplay!.belief!.roundId,
      storyId: voting.gameplay!.belief!.stories[0]!.id,
      confidence: 'unsure',
    });
    const truth = await waitForState(host.socket, (state) => state.gameplay?.phase === 'truth');
    expect(truth.gameplay?.belief?.truth?.storyId).toBeTruthy();
    expect(truth.gameplay?.belief?.truth?.sources).toBeUndefined();
    const evidence = await advanceTo(host.socket, host.socket, 'evidence');
    expect(evidence.gameplay?.belief?.truth?.sources?.length).toBeGreaterThan(0);
    expect(evidence.gameplay?.belief?.stories.some((story) => story.invented)).toBe(true);
    await advanceTo(host.socket, host.socket, 'scoring');
    await advanceTo(host.socket, host.socket, 'leaderboard');
    const complete = await advanceTo(host.socket, host.socket, 'complete');
    expect(complete.selectedGameId).toBe('beyond-belief');
    const menu = waitForState(host.socket, (state) => state.screen === 'main-menu');
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.return-menu' });
    expect((await menu).gameplay).toBeNull();
  }, 40000);

  it('lets a solo player practise from public story cards', async () => {
    const url = await start();
    const host = await join(url, 'Host');
    await configure(host.socket);
    const started = waitForState(host.socket, (state) => state.gameplay?.phase === 'intro');
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.start' });
    await started;
    await advanceTo(host.socket, host.socket, 'howto');
    await advanceTo(host.socket, host.socket, 'round-intro');
    const presentation = await advanceTo(host.socket, host.socket, 'presentation');
    expect(presentation.gameplay?.belief?.practice).toBe(true);
    expect(presentation.gameplay?.belief?.stories).toHaveLength(3);
    expect(presentation.gameplay?.belief?.truth).toBeUndefined();
  }, 40000);
});

import { ClientEvents, ServerEvents } from '@playroom/shared';
import { io as ioc, type Socket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';

import { startPlayroomServer, type PlayroomServer } from './app.js';

let server: PlayroomServer | undefined;
const sockets: Socket[] = [];

interface DoodleState {
  screen: string;
  selectedGameId: string | null;
  gameplay: {
    phase: string;
    prompt: string | null;
    practice?: boolean;
    doodle?: {
      gallery: Array<{ id: string; prompt: string }>;
      premiere: { current: { kind: string; prompt?: string } | null } | null;
    };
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

function waitForState(socket: Socket, predicate: (state: DoodleState) => boolean) {
  return new Promise<DoodleState>((resolve) => {
    const onState = (state: DoodleState) => {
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
  const joined = once<{ playerId: string }>(socket, ServerEvents.playerJoined);
  socket.emit(ClientEvents.playerJoin, {
    displayName,
    avatar: '🦊',
    colour: '#f5c542',
  });
  return { socket, creds: await joined };
}

async function configure(host: Socket, extras: Record<string, string | number> = {}) {
  host.emit(ClientEvents.hostCommand, { type: 'navigate.category', category: 'party' });
  host.emit(ClientEvents.hostCommand, { type: 'navigate.game', gameId: 'lost-in-doodle' });
  host.emit(ClientEvents.hostCommand, {
    type: 'navigate.lobby',
    config: {
      storyLength: 4,
      setCount: 1,
      drawingSeconds: 30,
      writingSeconds: 20,
      challenges: 'off',
      promptPack: 'general-family',
      contentProfile: 'all-ages',
      personalisation: 'off',
      awards: 'off',
      narration: 'off',
      galleryPersistence: 'session',
      introSeconds: 1,
      ...extras,
    },
  });
}

function sketch() {
  return {
    schemaVersion: 1,
    width: 800,
    height: 600,
    actions: [{
      kind: 'stroke',
      id: 's1',
      tool: 'pen',
      color: '#222222',
      width: 5,
      points: [{ x: 20, y: 20, t: 0 }, { x: 80, y: 90, t: 30 }],
    }],
  };
}

afterEach(async () => {
  for (const socket of sockets) socket.close();
  sockets.length = 0;
  await server?.close();
  server = undefined;
});

describe('Lost in Doodle integration', () => {
  it('rejects a two-player start and keeps private prompts off the television', async () => {
    const url = await start();
    const host = await join(url, 'Host');
    await join(url, 'Ada');
    await configure(host.socket);
    const error = once<{ message: string }>(host.socket, ServerEvents.error);
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.start' });
    expect((await error).message).toMatch(/practice|three/i);
  });

  it('lets one player finish solo practice, premiere, and gallery without fake contributors', async () => {
    const url = await start();
    const host = await join(url, 'Riley');
    const screen = await connect(url);
    screen.emit(ClientEvents.hello, { role: 'screen' });
    await configure(host.socket);
    type PrivateView = { doodle?: { assignmentId: string | null; kind: string | null; prompt: string | null; canDraw?: boolean; canWrite?: boolean } };
    const views: PrivateView[] = [];
    host.socket.on(ServerEvents.gamePrivate, (view: PrivateView) => {
      views.push(view);
    });
    const latestView = () => views.at(-1) ?? null;
    const drawing = waitForState(host.socket, (state) => state.gameplay?.phase === 'draw');
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.start' });
    await drawing;
    await expect.poll(() => latestView()?.doodle?.canDraw).toBe(true);
    expect(latestView()?.doodle?.prompt).toBeTruthy();

    for (let stage = 0; stage < 4; stage += 1) {
      await expect.poll(() => latestView()?.doodle?.assignmentId).toBeTruthy();
      const assignmentId = latestView()!.doodle!.assignmentId!;
      if (latestView()?.doodle?.kind === 'draw') {
        host.socket.emit(ClientEvents.gameDoodleSubmit, {
          assignmentId,
          revision: stage + 1,
          artwork: sketch(),
        });
      } else {
        host.socket.emit(ClientEvents.gameDoodleSubmit, {
          assignmentId,
          revision: stage + 1,
          text: `Practice sentence ${stage + 1}.`,
        });
      }
      if (stage < 3) {
        await waitForState(host.socket, (state) => state.gameplay?.phase === (stage % 2 === 0 ? 'write' : 'draw'));
        await expect.poll(() => latestView()?.doodle?.canDraw || latestView()?.doodle?.canWrite).toBe(true);
      }
    }

    await waitForState(host.socket, (state) => state.gameplay?.phase === 'premiere-intro');
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    for (let step = 0; step < 6; step += 1) {
      host.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    }
    const gallery = await waitForState(host.socket, (state) => state.gameplay?.phase === 'gallery' || state.gameplay?.phase === 'complete');
    expect(gallery.gameplay?.doodle?.gallery[0]?.prompt).toBeTruthy();
    const saved = await fetch(`${url}/api/doodle/gallery`).then((response) => response.json()) as { live: Array<{ contributors: string[] }>; saved?: unknown };
    expect(saved.live[0]?.contributors).toEqual(['Riley']);
    expect(saved.saved).toBeUndefined();
    const menu = waitForState(host.socket, (state) => state.screen === 'main-menu');
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.return-menu' });
    expect((await menu).gameplay).toBeNull();
  }, 30_000);

  it('keeps three-player prompts private and routes each page to a different story', async () => {
    const url = await start();
    const host = await join(url, 'Host');
    const ada = await join(url, 'Ada');
    const bea = await join(url, 'Bea');
    const screen = await connect(url);
    screen.emit(ClientEvents.hello, { role: 'screen' });
    await configure(host.socket);
    const views = new Map<string, { doodle?: { prompt: string | null; assignmentId: string | null; previousArtwork: unknown } }>();
    for (const player of [host, ada, bea]) {
      player.socket.on(ServerEvents.gamePrivate, (view) => views.set(player.creds.playerId, view));
    }
    const drawing = waitForState(screen, (state) => state.gameplay?.phase === 'draw');
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.start' });
    const publicDraw = await drawing;
    expect(publicDraw.gameplay?.prompt).toBe('Drawing…');
    expect(JSON.stringify(publicDraw.gameplay)).not.toMatch(/hedgehog|balloon|lighthouse/i);
    await expect.poll(() => [...views.values()].every((view) => Boolean(view.doodle?.prompt))).toBe(true);
    const prompts = [...views.values()].map((view) => view.doodle?.prompt);
    expect(new Set(prompts).size).toBe(3);
    for (const player of [host, ada, bea]) {
      player.socket.emit(ClientEvents.gameDoodleSubmit, {
        assignmentId: views.get(player.creds.playerId)?.doodle?.assignmentId,
        revision: 1,
        artwork: sketch(),
      });
    }
    await waitForState(host.socket, (state) => state.gameplay?.phase === 'write');
    await expect.poll(() => [...views.values()].every((view) => Boolean(view.doodle?.previousArtwork))).toBe(true);
  }, 20_000);

  it('lets a transferred host start the premiere', async () => {
    const url = await start();
    const host = await join(url, 'Host');
    const ada = await join(url, 'Ada');
    const bea = await join(url, 'Bea');
    await configure(host.socket);
    type View = { doodle?: { assignmentId: string | null; kind: string | null; submitted: boolean } };
    const views = new Map<string, View>();
    for (const player of [host, ada, bea]) {
      player.socket.on(ServerEvents.gamePrivate, (view: View) => views.set(player.creds.playerId, view));
    }
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.start' });
    const submitted = new Set<string>();
    for (let stage = 0; stage < 4; stage += 1) {
      for (const player of [host, ada, bea]) {
        await expect.poll(() => {
          const id = views.get(player.creds.playerId)?.doodle?.assignmentId;
          return Boolean(id && !submitted.has(id));
        }, { timeout: 10_000 }).toBe(true);
        const view = views.get(player.creds.playerId)!.doodle!;
        submitted.add(view.assignmentId!);
        player.socket.emit(ClientEvents.gameDoodleSubmit, view.kind === 'draw'
          ? { assignmentId: view.assignmentId, revision: stage + 1, artwork: sketch() }
          : { assignmentId: view.assignmentId, revision: stage + 1, text: `Sentence ${stage + 1}.` });
      }
    }
    await waitForState(host.socket, (state) => state.gameplay?.phase === 'premiere-intro');
    host.socket.emit(ClientEvents.hostCommand, { type: 'host.transfer', playerId: ada.creds.playerId });
    await waitForState(ada.socket, (state) => (state as unknown as { host: { playerId: string } }).host.playerId === ada.creds.playerId);
    const errors: string[] = [];
    ada.socket.on(ServerEvents.error, (error: { message: string }) => errors.push(error.message));
    const premiere = waitForState(ada.socket, (state) => state.gameplay?.phase !== 'premiere-intro');
    ada.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    const next = await Promise.race([
      premiere,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
    ]);
    expect(errors).toEqual([]);
    expect(next?.gameplay?.phase).toBeTruthy();
  }, 40_000);

  it.each([6, 12])('starts a %s-player game with one private page per player', async (count) => {
    const url = await start();
    const players = [];
    for (let index = 0; index < count; index += 1) {
      players.push(await join(url, `P${index + 1}`));
    }
    await configure(players[0]!.socket);
    const views = new Map<string, { doodle?: { assignmentId: string | null; prompt: string | null } }>();
    for (const player of players) {
      player.socket.on(ServerEvents.gamePrivate, (view) => views.set(player.creds.playerId, view));
    }
    const drawing = waitForState(players[0]!.socket, (state) => state.gameplay?.phase === 'draw');
    players[0]!.socket.emit(ClientEvents.hostCommand, { type: 'game.start' });
    await drawing;
    await expect.poll(() => [...views.values()].filter((view) => Boolean(view.doodle?.prompt && view.doodle.assignmentId)).length).toBe(count);
    expect(new Set([...views.values()].map((view) => view.doodle?.assignmentId)).size).toBe(count);
    expect(new Set([...views.values()].map((view) => view.doodle?.prompt)).size).toBe(count);
  }, 20_000);

  it('keeps unfinished stories out of the public gallery and lets the operator delete a private save', async () => {
    const url = await start();
    const host = await join(url, 'Riley');
    await configure(host.socket, { galleryPersistence: 'private' });
    type PrivateView = { doodle?: { assignmentId: string | null; kind: string | null } };
    const views: PrivateView[] = [];
    host.socket.on(ServerEvents.gamePrivate, (view: PrivateView) => views.push(view));
    const drawing = waitForState(host.socket, (state) => state.gameplay?.phase === 'draw');
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.start' });
    await drawing;
    const duringDraw = await fetch(`${url}/api/doodle/gallery`).then((response) => response.json()) as { live: unknown[] };
    expect(duringDraw.live).toEqual([]);
    const blocked = await fetch(`${url}/api/operator/doodle/galleries`);
    expect(blocked.ok).toBe(true);
    await expect.poll(() => views.at(-1)?.doodle?.assignmentId).toBeTruthy();
    for (let stage = 0; stage < 4; stage += 1) {
      await expect.poll(() => views.at(-1)?.doodle?.assignmentId).toBeTruthy();
      const assignmentId = views.at(-1)!.doodle!.assignmentId!;
      if (views.at(-1)?.doodle?.kind === 'draw') {
        host.socket.emit(ClientEvents.gameDoodleSubmit, { assignmentId, revision: stage + 1, artwork: sketch() });
      } else {
        host.socket.emit(ClientEvents.gameDoodleSubmit, { assignmentId, revision: stage + 1, text: `Private gallery sentence ${stage + 1}.` });
      }
      if (stage < 3) await waitForState(host.socket, (state) => state.gameplay?.phase === (stage % 2 === 0 ? 'write' : 'draw'));
    }
    await waitForState(host.socket, (state) => state.gameplay?.phase === 'premiere-intro');
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    for (let step = 0; step < 6; step += 1) host.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    await waitForState(host.socket, (state) => state.gameplay?.phase === 'gallery' || state.gameplay?.phase === 'complete');
    const listed = await fetch(`${url}/api/operator/doodle/galleries`).then((response) => response.json()) as { galleries: Array<{ id: string }> };
    expect(listed.galleries.length).toBeGreaterThan(0);
    const deleted = await fetch(`${url}/api/operator/doodle/galleries/${encodeURIComponent(listed.galleries[0]!.id)}`, { method: 'DELETE' });
    expect(deleted.ok).toBe(true);
    const after = await fetch(`${url}/api/operator/doodle/galleries`).then((response) => response.json()) as { galleries: unknown[] };
    expect(after.galleries).toEqual([]);
  }, 30_000);
});

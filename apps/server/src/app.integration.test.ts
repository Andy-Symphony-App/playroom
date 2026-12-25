import { ClientEvents, ServerEvents } from '@playroom/shared';
import { io as ioc, type Socket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import { startPlayroomServer, type PlayroomServer } from './app.js';

let server: PlayroomServer | undefined;
const sockets: Socket[] = [];

async function start() {
  server = await startPlayroomServer({
    host: '127.0.0.1',
    port: 0,
    publicPort: 3000,
    isProduction: false,
    advertisedUrlOverride: 'http://127.0.0.1:3000',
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

function connectAndSync<T>(url: string): Promise<{ socket: Socket; state: T }> {
  return new Promise((resolve, reject) => {
    const socket = ioc(url, { transports: ['websocket'], forceNew: true });
    sockets.push(socket);
    let connected = false;
    let state: T | undefined;
    const maybeResolve = () => {
      if (connected && state !== undefined) {
        resolve({ socket, state });
      }
    };
    socket.on('connect', () => {
      connected = true;
      maybeResolve();
    });
    socket.on(ServerEvents.stateSync, (payload: T) => {
      state = payload;
      maybeResolve();
    });
    socket.on('connect_error', reject);
  });
}

function once<T>(socket: Socket, event: string): Promise<T> {
  return new Promise((resolve) => {
    socket.once(event, (payload: T) => resolve(payload));
  });
}

async function waitForPublic<T>(url: string, predicate: (state: T) => boolean): Promise<T> {
  const started = Date.now();
  while (Date.now() - started < 6_000) {
    const response = await fetch(`${url}/api/public-state`);
    const state = (await response.json()) as T;
    if (predicate(state)) {
      return state;
    }
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
  throw new Error('Timed out waiting for public state.');
}

function waitForOperatorSync(
  socket: Socket,
  predicate: (payload: { diagnostics: { sessionSummary: { televisionDisplays: number } } }) => boolean,
) {
  return new Promise<{ diagnostics: { sessionSummary: { televisionDisplays: number } } }>((resolve) => {
    const onSync = (payload: { diagnostics: { sessionSummary: { televisionDisplays: number } } }) => {
      if (predicate(payload)) {
        socket.off(ServerEvents.operatorSync, onSync);
        resolve(payload);
      }
    };
    socket.on(ServerEvents.operatorSync, onSync);
  });
}

afterEach(async () => {
  for (const socket of sockets) {
    socket.close();
  }
  sockets.length = 0;
  await server?.close();
  server = undefined;
});

describe('Playroom server integration', () => {
  it('assigns the first player as host and blocks later players from host commands', async () => {
    const url = await start();
    const host = await connect(url);
    const hostJoined = once<{ playerId: string }>(host, ServerEvents.playerJoined);
    host.emit(ClientEvents.playerJoin, {
      displayName: 'Host',
      avatar: 'halo',
      colour: '#ff4d8d',
    });
    const hostCreds = await hostJoined;

    const player = await connect(url);
    const joined = once(player, ServerEvents.playerJoined);
    player.emit(ClientEvents.playerJoin, {
      displayName: 'Grace',
      avatar: 'spark',
      colour: '#3ee0c5',
    });
    await joined;

    const unauthorisedPromise = once<{ code: string }>(player, ServerEvents.error);
    player.emit(ClientEvents.hostCommand, { type: 'navigate.main-menu' });
    const unauthorised = await unauthorisedPromise;
    expect(unauthorised.code).toBe('HOST_UNAUTHORISED');

    const hostState = once<{ screen: string; host: { playerId: string | null } }>(host, ServerEvents.stateSync);
    host.emit(ClientEvents.hostCommand, { type: 'navigate.main-menu' });
    const nextState = await hostState;
    expect(nextState.host.playerId).toBe(hostCreds.playerId);

    const screen = await connectAndSync<{
      screen: string;
      players: Array<{ displayName: string; isHost: boolean }>;
      host: { playerId: string | null };
    }>(url);
    expect(screen.state.players[0]?.displayName).toBe('Host');
    expect(screen.state.players.filter((entry) => entry.isHost)).toHaveLength(1);
    expect(screen.state.screen).toBe('main-menu');
    expect(JSON.stringify(screen.state)).not.toContain('reconnectToken');
  });

  it('assigns only one host when two players join at the same time', async () => {
    const url = await start();
    const first = await connect(url);
    const second = await connect(url);
    const firstJoined = once<{ playerId: string }>(first, ServerEvents.playerJoined);
    const secondJoined = once<{ playerId: string }>(second, ServerEvents.playerJoined);
    first.emit(ClientEvents.playerJoin, { displayName: 'Ada', avatar: 'comet', colour: '#f5c542' });
    second.emit(ClientEvents.playerJoin, { displayName: 'Bea', avatar: 'nova', colour: '#ff4d8d' });
    await Promise.all([firstJoined, secondJoined]);

    const screen = await connectAndSync<{ players: Array<{ isHost: boolean }>; host: { playerId: string | null } }>(url);
    expect(screen.state.players).toHaveLength(2);
    expect(screen.state.players.filter((player) => player.isHost)).toHaveLength(1);
    expect(screen.state.host.playerId).toBeTruthy();
  });

  it('transfers hosting, restores it after refresh, and reassigns after an extended disconnect', async () => {
    server = await startPlayroomServer({
      host: '127.0.0.1',
      port: 0,
      publicPort: 3000,
      isProduction: false,
      advertisedUrlOverride: 'http://127.0.0.1:3000',
      databasePath: ':memory:',
      hostGraceMs: 2_500,
    });
    const address = server.app.server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Server did not bind a TCP port.');
    }
    const url = `http://127.0.0.1:${address.port}`;

    const host = await connect(url);
    const hostJoined = once<{ sessionId: string; playerId: string; reconnectToken: string }>(
      host,
      ServerEvents.playerJoined,
    );
    host.emit(ClientEvents.playerJoin, { displayName: 'Ada', avatar: 'comet', colour: '#f5c542' });
    const hostCreds = await hostJoined;

    const player = await connect(url);
    const playerJoined = once<{ playerId: string }>(player, ServerEvents.playerJoined);
    player.emit(ClientEvents.playerJoin, { displayName: 'Bea', avatar: 'nova', colour: '#ff4d8d' });
    const playerCreds = await playerJoined;

    host.emit(ClientEvents.hostCommand, { type: 'host.transfer', playerId: playerCreds.playerId });
    const transferred = await waitForPublic<{ host: { playerId: string | null } }>(
      url,
      (state) => state.host.playerId === playerCreds.playerId,
    );
    expect(transferred.host.playerId).toBe(playerCreds.playerId);

    const previousHostError = once<{ code: string }>(host, ServerEvents.error);
    host.emit(ClientEvents.hostCommand, { type: 'navigate.main-menu' });
    expect((await previousHostError).code).toBe('HOST_UNAUTHORISED');

    player.emit(ClientEvents.hostCommand, { type: 'host.transfer', playerId: hostCreds.playerId });
    const restoredHost = await waitForPublic<{ host: { playerId: string | null } }>(
      url,
      (state) => state.host.playerId === hostCreds.playerId,
    );
    expect(restoredHost.host.playerId).toBe(hostCreds.playerId);

    host.close();
    const resumed = await connect(url);
    const restored = once<{ playerId: string }>(resumed, ServerEvents.playerJoined);
    resumed.emit(ClientEvents.hello, {
      role: 'player',
      sessionId: hostCreds.sessionId,
      playerId: hostCreds.playerId,
      reconnectToken: hostCreds.reconnectToken,
    });
    expect((await restored).playerId).toBe(hostCreds.playerId);
    const afterRefresh = await waitForPublic<{ host: { playerId: string | null; connected: boolean } }>(
      url,
      (state) => state.host.playerId === hostCreds.playerId && state.host.connected,
    );
    expect(afterRefresh.host.playerId).toBe(hostCreds.playerId);

    resumed.close();
    const afterGrace = await waitForPublic<{ host: { playerId: string | null } }>(
      url,
      (state) => state.host.playerId === playerCreds.playerId,
    );
    expect(afterGrace.host.playerId).toBe(playerCreds.playerId);
  });

  it('lets an authorised operator leave a game and return to the menu', async () => {
    const url = await start();
    const host = await connect(url);
    const joined = once<{ playerId: string }>(host, ServerEvents.playerJoined);
    host.emit(ClientEvents.playerJoin, { displayName: 'Riley', avatar: 'comet', colour: '#f5c542' });
    await joined;
    host.emit(ClientEvents.hostCommand, { type: 'navigate.category', category: 'quiz' });
    host.emit(ClientEvents.hostCommand, { type: 'navigate.game', gameId: 'shake-it' });
    host.emit(ClientEvents.hostCommand, { type: 'navigate.config' });
    host.emit(ClientEvents.hostCommand, {
      type: 'config.update',
      config: {
        questionQuantity: 1,
        category: 'any',
        difficulty: 'easy',
        questionFormat: 'multiple',
        contentProfile: 'all-ages',
        quizPack: 'family-quiz',
        introSeconds: 1,
        buzzerSeconds: 8,
        answerSeconds: 8,
      },
    });
    host.emit(ClientEvents.hostCommand, { type: 'navigate.lobby' });
    host.emit(ClientEvents.hostCommand, { type: 'game.start' });
    await waitForPublic<{ screen: string }>(url, (state) => state.screen === 'playing');

    const guest = await connect(url);
    guest.emit(ClientEvents.hello, { role: 'player' });
    const denied = once<{ code: string }>(guest, ServerEvents.error);
    guest.emit(ClientEvents.operatorExitGame);
    expect((await denied).code).toBe('OPERATOR_UNAUTHORISED');

    const operator = await connect(url);
    operator.emit(ClientEvents.hello, { role: 'operator' });
    await once(operator, ServerEvents.operatorSync);
    operator.emit(ClientEvents.operatorExitGame);
    const menu = await waitForPublic<{ screen: string; players: unknown[]; selectedGameId: string | null }>(
      url,
      (state) => state.screen === 'main-menu',
    );
    expect(menu.players).toHaveLength(1);
    expect(menu.selectedGameId).toBeNull();
  });

  it('rejects stale credentials after a session reset and lets the next join become host', async () => {
    const url = await start();
    const player = await connect(url);
    const joined = once<{ sessionId: string; playerId: string; reconnectToken: string }>(
      player,
      ServerEvents.playerJoined,
    );
    player.emit(ClientEvents.playerJoin, {
      displayName: 'Riley',
      avatar: 'comet',
      colour: '#f5c542',
    });
    const creds = await joined;

    const operator = await connect(url);
    operator.emit(ClientEvents.hello, { role: 'operator' });
    await once(operator, ServerEvents.operatorSync);
    operator.emit(ClientEvents.operatorReset);
    await waitForPublic<{ sessionId: string; players: unknown[] }>(url, (state) => state.sessionId !== creds.sessionId);

    const stale = await connect(url);
    const expired = once<{ code: string; message: string }>(stale, ServerEvents.error);
    stale.emit(ClientEvents.playerResume, creds);
    const error = await expired;
    expect(error.code).toBe('SESSION_EXPIRED');
    expect(error.message).toMatch(/no longer active/);

    const rejoined = once<{ playerId: string }>(stale, ServerEvents.playerJoined);
    stale.emit(ClientEvents.playerJoin, {
      displayName: 'Riley',
      avatar: 'comet',
      colour: '#f5c542',
    });
    const next = await rejoined;
    const state = await waitForPublic<{ host: { playerId: string | null }; players: Array<{ id: string; isHost: boolean }> }>(
      url,
      (entry) => entry.players.length === 1,
    );
    expect(state.host.playerId).toBe(next.playerId);
    expect(state.players[0]?.isHost).toBe(true);
  });

  it('restores player identity after reconnect and TV refresh', async () => {
    const url = await start();
    const player = await connect(url);
    const joined = once<{ sessionId: string; playerId: string; reconnectToken: string }>(
      player,
      ServerEvents.playerJoined,
    );
    player.emit(ClientEvents.playerJoin, {
      displayName: 'Lin',
      avatar: 'tide',
      colour: '#7aa2ff',
    });
    const creds = await joined;
    player.close();

    const resumed = await connect(url);
    const restoredPromise = once<{ playerId: string }>(resumed, ServerEvents.playerJoined);
    resumed.emit(ClientEvents.hello, {
      role: 'player',
      sessionId: creds.sessionId,
      playerId: creds.playerId,
      reconnectToken: creds.reconnectToken,
    });
    const restored = await restoredPromise;
    expect(restored.playerId).toBe(creds.playerId);

    const screen = await connectAndSync<{ players: Array<{ id: string; displayName: string }> }>(url);
    expect(screen.state.players[0]?.id).toBe(creds.playerId);
    expect(screen.state.players[0]?.displayName).toBe('Lin');
  });

  it('serves built frontend assets in production', async () => {
    server = await startPlayroomServer({
      host: '127.0.0.1',
      port: 0,
      publicPort: 7420,
      isProduction: true,
      advertisedUrlOverride: 'http://127.0.0.1:7420',
      databasePath: ':memory:',
    });
    const address = server.app.server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Server did not bind a TCP port.');
    }
    const page = await fetch(`http://127.0.0.1:${address.port}/screen`);
    const html = await page.text();
    const asset = html.match(/\/assets\/index-[^"]+\.js/)?.[0];
    expect(asset).toBeTruthy();
    const script = await fetch(`http://127.0.0.1:${address.port}${asset}`);
    expect(script.headers.get('content-type') ?? '').toMatch(/javascript/);
    expect((await script.text()).length).toBeGreaterThan(1000);
  });

  it('supports twelve players, profile edits, and session reset', async () => {
    const url = await start();
    const players: Socket[] = [];
    for (let index = 0; index < 12; index += 1) {
      const socket = await connect(url);
      const joined = once(socket, ServerEvents.playerJoined);
      socket.emit(ClientEvents.playerJoin, {
        displayName: `Player${index + 1}`,
        avatar: 'comet',
        colour: '#f5c542',
      });
      await joined;
      players.push(socket);
    }

    const extra = await connect(url);
    const fullPromise = once<{ code: string }>(extra, ServerEvents.error);
    extra.emit(ClientEvents.playerJoin, {
      displayName: 'Overflow',
      avatar: 'nova',
      colour: '#ff4d8d',
    });
    expect((await fullPromise).code).toBe('SESSION_FULL');

    const first = players[0]!;
    first.emit(ClientEvents.playerUpdate, {
      displayName: 'PlayerOne',
      avatar: 'spark',
      colour: '#3ee0c5',
    });
    const screen = await connectAndSync<{ players: Array<{ displayName: string }> }>(url);
    expect(screen.state.players).toHaveLength(12);

    const operator = await connect(url);
    operator.emit(ClientEvents.hello, { role: 'operator' });
    operator.emit(ClientEvents.operatorReset);
    const resetScreen = await connectAndSync<{ players: unknown[]; sessionId: string }>(url);
    expect(resetScreen.state.players).toHaveLength(0);
  });

  it('counts television display browsers and clears them after disconnect', async () => {
    const url = await start();
    const operator = await connect(url);
    const firstSync = once<{ diagnostics: { sessionSummary: { televisionDisplays: number } } }>(
      operator,
      ServerEvents.operatorSync,
    );
    operator.emit(ClientEvents.hello, { role: 'operator' });
    expect((await firstSync).diagnostics.sessionSummary.televisionDisplays).toBe(0);

    const screenA = await connect(url);
    const afterFirst = waitForOperatorSync(operator, (payload) => payload.diagnostics.sessionSummary.televisionDisplays === 1);
    screenA.emit(ClientEvents.hello, { role: 'screen' });
    expect((await afterFirst).diagnostics.sessionSummary.televisionDisplays).toBe(1);

    const screenB = await connect(url);
    const afterSecond = waitForOperatorSync(operator, (payload) => payload.diagnostics.sessionSummary.televisionDisplays === 2);
    screenB.emit(ClientEvents.hello, { role: 'screen' });
    expect((await afterSecond).diagnostics.sessionSummary.televisionDisplays).toBe(2);

    const afterClose = waitForOperatorSync(operator, (payload) => payload.diagnostics.sessionSummary.televisionDisplays === 1);
    screenA.close();
    expect((await afterClose).diagnostics.sessionSummary.televisionDisplays).toBe(1);
  });

  it('lets the operator reassign host responsibility', async () => {
    const url = await start();
    const host = await connect(url);
    const hostJoined = once<{ playerId: string }>(host, ServerEvents.playerJoined);
    host.emit(ClientEvents.playerJoin, { displayName: 'Ada', avatar: 'comet', colour: '#f5c542' });
    await hostJoined;

    const player = await connect(url);
    const playerJoined = once<{ playerId: string }>(player, ServerEvents.playerJoined);
    player.emit(ClientEvents.playerJoin, { displayName: 'Bea', avatar: 'nova', colour: '#ff4d8d' });
    const playerCreds = await playerJoined;

    const operator = await connect(url);
    operator.emit(ClientEvents.hello, { role: 'operator' });
    await once(operator, ServerEvents.operatorSync);
    operator.emit(ClientEvents.operatorAssignHost, { playerId: playerCreds.playerId });

    const screen = await waitForPublic<{ host: { playerId: string | null }; players: Array<{ id: string; isHost: boolean }> }>(
      url,
      (state) => state.host.playerId === playerCreds.playerId,
    );
    expect(screen.host.playerId).toBe(playerCreds.playerId);
    expect(screen.players.find((entry) => entry.id === playerCreds.playerId)?.isHost).toBe(true);

    const unauthorised = once<{ code: string }>(host, ServerEvents.error);
    host.emit(ClientEvents.hostCommand, { type: 'navigate.main-menu' });
    expect((await unauthorised).code).toBe('HOST_UNAUTHORISED');
  });

  it('accepts emoji avatars, migrates geometric names, and rejects invalid custom emoji', async () => {
    const url = await start();
    const host = await connect(url);
    const hostJoined = once<{ playerId: string; sessionId: string; reconnectToken: string }>(
      host,
      ServerEvents.playerJoined,
    );
    host.emit(ClientEvents.playerJoin, { displayName: 'Ada', avatar: 'comet', colour: '#f5c542' });
    const hostCreds = await hostJoined;

    const player = await connect(url);
    const playerJoined = once(player, ServerEvents.playerJoined);
    player.emit(ClientEvents.playerJoin, { displayName: 'Bea', avatar: '👩🏽', colour: '#ff4d8d' });
    await playerJoined;

    const duplicate = await connect(url);
    const duplicateJoined = once(duplicate, ServerEvents.playerJoined);
    duplicate.emit(ClientEvents.playerJoin, { displayName: 'Cara', avatar: '👩🏽', colour: '#ff4d8d' });
    await duplicateJoined;

    const invalid = await connect(url);
    const invalidError = once<{ code: string }>(invalid, ServerEvents.error);
    invalid.emit(ClientEvents.playerJoin, { displayName: 'Drew', avatar: 'fox', colour: '#3ee0c5' });
    expect((await invalidError).code).toBe('INVALID_PAYLOAD');

    const state = await waitForPublic<{
      players: Array<{ id: string; displayName: string; avatar: string }>;
    }>(url, (entry) => entry.players.length === 3);
    expect(state.players.find((entry) => entry.displayName === 'Ada')?.avatar).toBe('☄️');
    expect(state.players.filter((entry) => entry.avatar === '👩🏽')).toHaveLength(2);

    const bea = state.players.find((entry) => entry.displayName === 'Bea');
    host.emit(ClientEvents.hostCommand, { type: 'host.transfer', playerId: bea!.id });
    await waitForPublic<{ host: { playerId: string | null } }>(url, (entry) => entry.host.playerId === bea!.id);

    const resumed = await connect(url);
    const resumedJoin = once(resumed, ServerEvents.playerJoined);
    resumed.emit(ClientEvents.playerResume, hostCreds);
    await resumedJoin;
    const afterResume = await waitForPublic<{ players: Array<{ displayName: string; avatar: string }> }>(
      url,
      (entry) => entry.players.some((player) => player.displayName === 'Ada' && player.avatar === '☄️'),
    );
    expect(afterResume.players.find((entry) => entry.displayName === 'Ada')?.avatar).toBe('☄️');
  });

  it('keeps household notes and correct answers off public endpoints', async () => {
    const url = await start();
    const created = await fetch(`${url}/api/operator/household/profiles`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Alex',
        avatar: 'comet',
        kind: 'person',
        privateNotes: 'secret family note',
      }),
    });
    expect(created.ok).toBe(true);

    const publicHousehold = await fetch(`${url}/api/household/public`);
    const publicPayload = (await publicHousehold.json()) as { profiles: Array<Record<string, unknown>> };
    expect(JSON.stringify(publicPayload)).not.toContain('secret family note');
    expect(publicPayload.profiles[0]?.privateNotes).toBeUndefined();

    const publicState = await fetch(`${url}/api/public-state`);
    const stateText = await publicState.text();
    expect(stateText).not.toContain('correctAnswer');
    expect(stateText).not.toContain('secret family note');
  });

  it('reports quiz pack availability and keeps bulk classification behind confirmation', async () => {
    const url = await start();
    const packsResponse = await fetch(`${url}/api/operator/quiz-packs`);
    expect(packsResponse.ok).toBe(true);
    const packsPayload = (await packsResponse.json()) as {
      packs: Array<{ id: string; eligibleCount: number; playable: boolean }>;
    };
    expect(packsPayload.packs.some((pack) => pack.id === 'family-quiz' && pack.playable)).toBe(true);

    const publicState = (await (await fetch(`${url}/api/public-state`)).json()) as {
      quizPacks: Array<{ id: string; playable: boolean }>;
    };
    expect(publicState.quizPacks.some((pack) => pack.id === 'family-quiz')).toBe(true);

    const library = (await (await fetch(`${url}/api/operator/content`)).json()) as {
      items: Array<{ id: string; contentType: string }>;
    };
    const question = library.items.find((item) => item.contentType === 'trivia-question');
    expect(question).toBeTruthy();

    const refused = await fetch(`${url}/api/operator/content/bulk-classify`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ids: [question!.id], difficulty: 'easy' }),
    });
    expect(refused.ok).toBe(false);

    const classified = await fetch(`${url}/api/operator/content/bulk-classify`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ids: [question!.id], difficulty: 'easy', confirm: true }),
    });
    expect(classified.ok).toBe(true);
  });
});

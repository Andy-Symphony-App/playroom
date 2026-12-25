import { ClientEvents, ServerEvents } from '@playroom/shared';
import { io as ioc, type Socket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import { startPlayroomServer, type PlayroomServer } from './app.js';

let server: PlayroomServer | undefined;
const sockets: Socket[] = [];

interface MischiefState {
  screen: string;
  selectedGameId: string | null;
  gameplay: {
    phase: string;
    questionId: string | null;
    prompt: string | null;
    submissions?: Array<{ id: string; text: string; authorId: string | null }>;
    scores: Record<string, number>;
    mode: string;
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

function waitForState(socket: Socket, predicate: (state: MischiefState) => boolean) {
  return new Promise<MischiefState>((resolve) => {
    const onState = (state: MischiefState) => {
      if (predicate(state)) {
        socket.off(ServerEvents.stateSync, onState);
        resolve(state);
      }
    };
    socket.on(ServerEvents.stateSync, onState);
  });
}

async function join(url: string, displayName: string, householdProfileId: string | null = null) {
  const socket = await connect(url);
  const joined = once<{ playerId: string; sessionId: string; reconnectToken: string }>(socket, ServerEvents.playerJoined);
  socket.emit(ClientEvents.playerJoin, {
    displayName,
    avatar: '🦊',
    colour: '#f5c542',
    householdProfileId,
  });
  return { socket, creds: await joined };
}

async function configure(host: Socket, extras: Record<string, string | number> = {}) {
  host.emit(ClientEvents.hostCommand, { type: 'navigate.category', category: 'party' });
  host.emit(ClientEvents.hostCommand, { type: 'navigate.game', gameId: 'word-mischief' });
  host.emit(ClientEvents.hostCommand, { type: 'navigate.config' });
  host.emit(ClientEvents.hostCommand, {
    type: 'config.update',
    config: {
      roundCount: 1,
      writingSeconds: 15,
      contentProfile: 'all-ages',
      personalisation: 'on',
      wordAllowance: 45,
      redrawAllowance: 1,
      votingSeconds: 10,
      pointsPerVote: 100,
      winnerBonus: 100,
      progression: 'manual',
      promptRestriction: 'any',
      ...extras,
    },
  });
  host.emit(ClientEvents.hostCommand, { type: 'navigate.lobby' });
}

function startWriting(host: Socket, watcher: Socket) {
  const writing = waitForState(watcher, (state) => state.gameplay?.phase === 'writing');
  host.emit(ClientEvents.hostCommand, { type: 'game.start' });
  return writing;
}

afterEach(async () => {
  for (const socket of sockets) {
    socket.close();
  }
  sockets.length = 0;
  await server?.close();
  server = undefined;
});

describe('Word Mischief integration', () => {
  it('plays a solo creative round without fabricating scores', async () => {
    const url = await start();
    const host = await join(url, 'Host');
    await configure(host.socket);
    const writing = await startWriting(host.socket, host.socket);
    expect(writing.gameplay?.mode).toBe('solo');
    const viewPromise = once<{ tiles: Array<{ id: string }>; questionId: string | null }>(host.socket, ServerEvents.gamePrivate);
    host.socket.emit(ClientEvents.gameDraft, { roundId: writing.gameplay?.questionId, tileIds: [] });
    const view = await viewPromise;
    host.socket.emit(ClientEvents.gameSubmit, { roundId: view.questionId, tileIds: [view.tiles[0]!.id] });
    const reveal = await waitForState(host.socket, (state) => state.gameplay?.phase === 'reveal');
    expect(reveal.gameplay?.submissions?.[0]?.authorId).toBeNull();
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    const complete = await waitForState(host.socket, (state) => state.gameplay?.phase === 'complete');
    expect(complete.gameplay?.scores[host.creds.playerId] ?? 0).toBe(0);
  }, 40000);

  it('rejects late submissions, self votes, and keeps authors private until reveal', async () => {
    const url = await start();
    const host = await join(url, 'Host');
    const second = await join(url, 'Bea');
    const third = await join(url, 'Cal');
    await configure(host.socket);
    const writing = await startWriting(host.socket, host.socket);
    const views = new Map<string, { tiles: Array<{ id: string }>; questionId: string | null }>();
    for (const player of [host, second, third]) {
      const view = await new Promise<{ tiles: Array<{ id: string }>; questionId: string | null }>((resolve) => {
        const onView = (payload: { tiles?: Array<{ id: string }>; questionId: string | null; phase?: string } | null) => {
          if (payload?.phase === 'writing' && payload.tiles && payload.tiles.length > 0) {
            player.socket.off(ServerEvents.gamePrivate, onView);
            resolve({ tiles: payload.tiles, questionId: payload.questionId });
          }
        };
        player.socket.on(ServerEvents.gamePrivate, onView);
        player.socket.emit(ClientEvents.gameDraft, { roundId: writing.gameplay?.questionId, tileIds: [] });
      });
      views.set(player.creds.playerId, view);
    }
    const hostView = views.get(host.creds.playerId)!;
    host.socket.emit(ClientEvents.gameSubmit, { roundId: hostView.questionId, tileIds: [hostView.tiles[0]!.id] });
    second.socket.emit(ClientEvents.gameSubmit, {
      roundId: views.get(second.creds.playerId)!.questionId,
      tileIds: [views.get(second.creds.playerId)!.tiles[0]!.id],
    });
    third.socket.emit(ClientEvents.gameSubmit, {
      roundId: views.get(third.creds.playerId)!.questionId,
      tileIds: [views.get(third.creds.playerId)!.tiles[0]!.id],
    });
    const reveal = await waitForState(host.socket, (state) => state.gameplay?.phase === 'reveal');
    expect(reveal.gameplay?.submissions?.[0]?.authorId).toBeNull();
    const late = once<{ code: string }>(host.socket, ServerEvents.error);
    host.socket.emit(ClientEvents.gameSubmit, { roundId: hostView.questionId, tileIds: [hostView.tiles[1]!.id] });
    expect((await late).code).toBe('WRITING_CLOSED');

    host.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    const privateViews: Array<{ voteOptions?: Array<{ id: string }> }> = [];
    host.socket.on(ServerEvents.gamePrivate, (view: { voteOptions?: Array<{ id: string }> } | null) => {
      if (view) {
        privateViews.push(view);
      }
    });
    const voting = await waitForState(host.socket, (state) => state.gameplay?.phase === 'voting');
    const voteView = privateViews.at(-1) ?? { voteOptions: [] };
    const voteOptions = voteView.voteOptions ?? [];
    const own = voting.gameplay?.submissions?.find((entry) => !voteOptions.some((option) => option.id === entry.id));
    const selfVote = once<{ code: string }>(host.socket, ServerEvents.error);
    host.socket.emit(ClientEvents.gameVote, { roundId: voting.gameplay?.questionId, submissionId: own?.id });
    expect((await selfVote).code).toBe('SELF_VOTE');
  }, 40000);

  it('ends a two-player round with both players voting for a favourite', async () => {
    const url = await start();
    const host = await join(url, 'Host');
    const second = await join(url, 'Bea');
    await configure(host.socket);
    const writing = await startWriting(host.socket, host.socket);
    expect(writing.gameplay?.mode).toBe('creative');
    type View = { tiles?: Array<{ id: string }>; questionId: string | null; phase?: string; voteOptions?: Array<{ id: string; mine?: boolean }> } | null;
    const latest = new Map<string, View>();
    for (const player of [host, second]) {
      player.socket.on(ServerEvents.gamePrivate, (view: View) => latest.set(player.creds.playerId, view));
    }
    for (const player of [host, second]) {
      const view = await new Promise<NonNullable<View>>((resolve) => {
        const check = (payload: View) => {
          if (payload?.phase === 'writing' && payload.tiles?.length) {
            player.socket.off(ServerEvents.gamePrivate, check);
            resolve(payload);
          }
        };
        player.socket.on(ServerEvents.gamePrivate, check);
        player.socket.emit(ClientEvents.gameDraft, { roundId: writing.gameplay?.questionId, tileIds: [] });
      });
      player.socket.emit(ClientEvents.gameSubmit, { roundId: view.questionId, tileIds: [view.tiles![0]!.id] });
    }
    await waitForState(host.socket, (state) => state.gameplay?.phase === 'reveal');
    const voting = waitForState(host.socket, (state) => state.gameplay?.phase === 'voting');
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    const votingState = await voting;
    await new Promise((resolve) => setTimeout(resolve, 100));
    const hostOptions = latest.get(host.creds.playerId)?.voteOptions ?? [];
    expect(hostOptions).toHaveLength(2);
    const hostAnswer = hostOptions.find((option) => option.mine)!;
    const scored = waitForState(host.socket, (state) => state.gameplay?.phase === 'author-reveal');
    host.socket.emit(ClientEvents.gameVote, { roundId: votingState.gameplay?.questionId, submissionId: hostAnswer.id });
    second.socket.emit(ClientEvents.gameVote, { roundId: votingState.gameplay?.questionId, submissionId: hostAnswer.id });
    const result = await scored;
    expect(result.gameplay?.scores[host.creds.playerId]).toBe(300);
    expect(result.gameplay?.scores[second.creds.playerId]).toBe(0);
  }, 40000);

  it('refuses After Dark for a linked child profile, then plays All Ages and rematches without rejoining', async () => {
    const url = await start();
    const created = await fetch(`${url}/api/operator/household/profiles`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Sam',
        avatar: '🦊',
        kind: 'person',
        ageClassification: 'child',
        personalisationConsent: true,
      }),
    });
    const profile = (await created.json()) as { id: string };
    const host = await join(url, 'Sam', profile.id);
    await configure(host.socket, { contentProfile: 'after-dark' });
    const refused = once<{ code: string; message: string }>(host.socket, ServerEvents.error);
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.start' });
    expect(await refused).toMatchObject({ code: 'AGE_RESTRICTED', message: expect.stringMatching(/child profile/) });

    await configure(host.socket, { contentProfile: 'all-ages', vocabularyProfile: 'family-unfiltered' });
    const wordsRefused = once<{ code: string }>(host.socket, ServerEvents.error);
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.start' });
    expect((await wordsRefused).code).toBe('AGE_RESTRICTED');

    await configure(host.socket, { contentProfile: 'all-ages', vocabularyProfile: 'match' });
    const writing = await startWriting(host.socket, host.socket);
    const view = once<{ tiles: Array<{ id: string }>; questionId: string | null }>(host.socket, ServerEvents.gamePrivate);
    host.socket.emit(ClientEvents.gameDraft, { roundId: writing.gameplay?.questionId, tileIds: [] });
    const tiles = await view;
    host.socket.emit(ClientEvents.gameSubmit, { roundId: tiles.questionId, tileIds: [tiles.tiles[0]!.id] });
    await waitForState(host.socket, (state) => state.gameplay?.phase === 'reveal');
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.skip' });
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.advance' });
    await waitForState(host.socket, (state) => state.gameplay?.phase === 'complete');
    const rematch = waitForState(host.socket, (state) => state.gameplay?.phase === 'intro' || state.gameplay?.phase === 'writing');
    host.socket.emit(ClientEvents.hostCommand, { type: 'game.rematch' });
    expect((await rematch).gameplay).toBeTruthy();
  }, 40000);
});

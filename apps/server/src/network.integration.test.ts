import { ClientEvents, ServerEvents } from '@playroom/shared';
import { io as ioc, type Socket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import { startPlayroomServer, type PlayroomServer } from './app.js';
import { decodeQrDataUrl } from './qr.js';

let server: PlayroomServer | undefined;
const sockets: Socket[] = [];

async function start(overrides: Record<string, unknown> = {}) {
  server = await startPlayroomServer({
    host: '127.0.0.1',
    port: 0,
    publicPort: 7420,
    isProduction: false,
    advertisedUrlOverride: 'http://127.0.0.1:7420',
    databasePath: ':memory:',
    simulationEnabled: true,
    ...overrides,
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

afterEach(async () => {
  for (const socket of sockets) {
    socket.close();
  }
  sockets.length = 0;
  await server?.close();
  server = undefined;
});

describe('network reliability integration', () => {
  it('starts without an internet-dependent advertised override and serves health', async () => {
    const url = await start({ advertisedUrlOverride: null });
    const health = await fetch(`${url}/api/health`);
    expect(health.ok).toBe(true);
    expect(server?.session.getAdvertisedBaseUrl()).toMatch(/^http:\/\//);
  });

  it('serves a public connection test without session secrets', async () => {
    const url = await start();
    const page = await fetch(`${url}/connect-test`);
    const html = await page.text();
    expect(page.ok).toBe(true);
    expect(html).toContain('Playroom connection test');
    expect(html).toContain('/play');
    expect(html).not.toContain('pair=');
    const diagnostic = await fetch(`${url}/api/connect-test`);
    const payload = (await diagnostic.json()) as Record<string, unknown>;
    expect(payload.connectTest).toBe(true);
    expect(payload.sessionId).toBeUndefined();
  });

  it('decodes the player joining QR to the advertised play route', async () => {
    const url = await start();
    const operator = await connect(url);
    const syncPromise = once<{
      diagnostics: { playerJoinUrl: string; connectTestUrl: string };
      playerQr: string | null;
      connectTestQr: string | null;
    }>(operator, ServerEvents.operatorSync);
    operator.emit(ClientEvents.hello, { role: 'operator' });
    const sync = await syncPromise;
    expect(sync.diagnostics.playerJoinUrl).toBe('http://127.0.0.1:7420/play');
    expect(decodeQrDataUrl(sync.playerQr ?? '')).toBe(sync.diagnostics.playerJoinUrl);
    expect(decodeQrDataUrl(sync.connectTestQr ?? '')).toBe(sync.diagnostics.connectTestUrl);

    const publicState = await fetch(`${url}/api/public-state`);
    const publicText = await publicState.text();
    expect(publicText).not.toContain('pair=');
    expect(publicText).not.toContain('reconnectToken');
    expect(publicText).not.toContain('hostToken');
  });

  it('regenerates QR codes after the advertised URL changes and keeps player identity', async () => {
    const url = await start();
    const player = await connect(url);
    const joined = once<{ playerId: string; sessionId: string; reconnectToken: string }>(
      player,
      ServerEvents.playerJoined,
    );
    player.emit(ClientEvents.playerJoin, {
      displayName: 'Ada',
      avatar: 'comet',
      colour: '#f5c542',
    });
    const creds = await joined;

    const operator = await connect(url);
    operator.emit(ClientEvents.hello, { role: 'operator' });
    await once(operator, ServerEvents.operatorSync);
    const updated = new Promise<{
      diagnostics: { playerJoinUrl: string; advertisedBaseUrl: string };
      playerQr: string | null;
    }>((resolve) => {
      const onSync = (payload: {
        diagnostics: { playerJoinUrl: string; advertisedBaseUrl: string };
        playerQr: string | null;
      }) => {
        if (payload.diagnostics.advertisedBaseUrl === 'http://192.168.10.20:7420') {
          operator.off(ServerEvents.operatorSync, onSync);
          resolve(payload);
        }
      };
      operator.on(ServerEvents.operatorSync, onSync);
    });
    operator.emit(ClientEvents.operatorSetNetwork, {
      mode: 'custom',
      advertisedBaseUrl: 'http://192.168.10.20:7420',
    });
    const sync = await updated;
    expect(sync.diagnostics.advertisedBaseUrl).toBe('http://192.168.10.20:7420');
    expect(sync.diagnostics.playerJoinUrl).toBe('http://192.168.10.20:7420/play');
    expect(decodeQrDataUrl(sync.playerQr ?? '')).toBe('http://192.168.10.20:7420/play');
    expect(server?.session.getPublicState().players[0]?.id).toBe(creds.playerId);
    expect(server?.session.getSessionId()).toBe(creds.sessionId);
  });

  it('cleans up a disconnected player socket without duplicating identity on resume', async () => {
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
    const restored = once<{ playerId: string }>(resumed, ServerEvents.playerJoined);
    resumed.emit(ClientEvents.hello, {
      role: 'player',
      sessionId: creds.sessionId,
      playerId: creds.playerId,
      reconnectToken: creds.reconnectToken,
    });
    expect((await restored).playerId).toBe(creds.playerId);
    expect(server?.session.listPlayers()).toHaveLength(1);
    expect(server?.session.listPlayers()[0]?.connected).toBe(true);
  });
});

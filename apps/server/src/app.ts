import { existsSync } from 'node:fs';
import path from 'node:path';
import fastifyStatic from '@fastify/static';
import { beliefConfigSchema } from '@playroom/beyond-belief';
import {
  ClientEvents,
  ServerEvents,
  advertisedUrlSchema,
  capabilityReportSchema,
  gameAnswerSchema,
  gameBeliefVoteSchema,
  gameDoodleColourSchema,
  gameDoodleDraftSchema,
  gameDoodleSkipChallengeSchema,
  gameDoodleSubmitSchema,
  gameDoodleVoteSchema,
  gameBuzzSchema,
  gameDraftSchema,
  gameRedrawSchema,
  gameSubmitSchema,
  gameVoteSchema,
  helloSchema,
  hostCommandSchema,
  networkSelectionSchema,
  operatorAssignHostSchema,
  playerJoinSchema,
  playerResumeSchema,
  playerUpdateSchema,
  type ClientRole,
  type OperatorDiagnostics,
} from '@playroom/shared';
import Fastify, { type FastifyInstance } from 'fastify';
import { Server as SocketServer, type Socket } from 'socket.io';
import { assertIsolatedTestConfig, loadConfig, type ServerConfig } from './config.js';
import { PlayroomError } from './errors.js';
import { GameDirector } from './game.js';
import { connectTestPage } from './connect-test.js';
import { isLoopbackAddress, isLoopbackUrl, listLanAddresses } from './network.js';
import { NetworkService } from './network-service.js';
import { registerOperatorRoutes } from './operator-routes.js';
import { PlatformServices } from './platform.js';
import { createQrDataUrl } from './qr.js';
import { SessionManager, roleFromUnknown } from './session.js';
import { TestLab } from './test-lab.js';
import { createToken, tokensEqual } from './tokens.js';

interface SocketData {
  role: ClientRole | 'unknown';
  operatorAuthorised: boolean;
}

export interface PlayroomServer {
  app: FastifyInstance;
  io: SocketServer;
  session: SessionManager;
  platform: PlatformServices;
  games: GameDirector;
  config: ServerConfig;
  operatorToken: string;
  startedAt: number;
  close: () => Promise<void>;
}

function emitError(socket: Socket, error: unknown): void {
  if (error instanceof PlayroomError) {
    socket.emit(ServerEvents.error, { code: error.code, message: error.message });
    return;
  }
  socket.emit(ServerEvents.error, {
    code: 'INTERNAL_ERROR',
    message: 'The server could not complete that request.',
  });
}

export async function createPlayroomServer(
  overrides: Partial<ServerConfig> = {},
): Promise<PlayroomServer> {
  const config = { ...loadConfig(), ...overrides };
  assertIsolatedTestConfig(config);
  const startedAt = Date.now();
  const operatorToken = createToken(24);
  const platform = new PlatformServices(config.databasePath, config.backupDir);
  const network = new NetworkService({
    publicPort: config.publicPort,
    advertisedUrlOverride: config.advertisedUrlOverride,
    database: platform.database,
  });
  const session = new SessionManager({
    maxPlayers: config.maxPlayers,
    hostGraceMs: config.hostGraceMs,
    advertisedBaseUrl: network.advertisedBaseUrl(),
    simulationEnabled: config.simulationEnabled,
    getContentProfile: () => platform.getPreferences().profileId,
    countMatchingContent: (gameConfig, players, gameId) => {
      if (gameId === 'lost-in-doodle') return platform.doodleMatchingCount(gameConfig, players);
      if (gameId !== 'beyond-belief') return platform.matchingCount(gameConfig, players);
      const parsed = beliefConfigSchema.safeParse(gameConfig);
      return parsed.success ? platform.eligibleBelief(parsed.data, players).length : null;
    },
    listQuizPacks: () => platform.quizPackAvailability(),
  });
  const games = new GameDirector(session, platform, config.testMode);
  const testLab = new TestLab(session, games, config.simulationEnabled);

  const app = Fastify({ logger: false });
  const io = new SocketServer(app.server, {
    cors: { origin: true },
  });

  const connectedClients = (): OperatorDiagnostics['connectedClients'] =>
    [...io.sockets.sockets.values()].map((socket) => ({
      id: socket.id,
      role: roleFromUnknown((socket.data as SocketData).role),
      connected: socket.connected,
    }));

  const sessionSummary = (): OperatorDiagnostics['sessionSummary'] => {
    const clients = [...io.sockets.sockets.values()];
    const players = session.listPlayers();
    return {
      registeredPlayers: players.length,
      connectedPlayers: players.filter((player) => player.connected).length,
      disconnectedPlayers: players.filter((player) => !player.connected).length,
      hostControllers: clients.filter((socket) => (socket.data as SocketData).role === 'host').length,
      televisionDisplays: clients.filter((socket) => (socket.data as SocketData).role === 'screen').length,
      operatorDashboards: clients.filter((socket) => (socket.data as SocketData).role === 'operator').length,
      unregisteredBrowsers: clients.filter((socket) => roleFromUnknown((socket.data as SocketData).role) === 'unknown')
        .length,
    };
  };

  const syncAdvertisedUrl = () => {
    session.setAdvertisedBaseUrl(network.advertisedBaseUrl());
  };

  const operatorPayload = async () => {
    const snapshot = network.snapshot();
    const advertised = snapshot.selection.advertisedBaseUrl;
    const lanQrAvailable = snapshot.selection.mode === 'local-only' || !isLoopbackUrl(advertised);
    const diagnostics = session.getOperatorDiagnostics({
      serverStartedAt: startedAt,
      bindHost: config.host,
      bindPort: config.port,
      publicPort: config.publicPort,
      detectedAddresses: listLanAddresses(snapshot.interfaces),
      connectedClients: connectedClients(),
      networkMode: snapshot.selection.mode,
      selectedInterface: snapshot.selection.iface,
      selectedInterfaceKind: snapshot.selection.selected?.kind ?? null,
      discoveredInterfaces: snapshot.interfaces.map((entry) => ({
        iface: entry.iface,
        address: entry.address,
        family: entry.family,
        kind: entry.kind,
        suitableForLan: entry.suitableForLan,
        exclusionReason: entry.exclusionReason,
      })),
      networkWarnings: snapshot.selection.warnings,
      lastNetworkChangeAt: snapshot.lastChangeAt,
      connectTestUrl: `${advertised}/connect-test`,
      lanQrAvailable,
      listeningOnLan: config.host === '0.0.0.0' || config.host === '::',
      advertisedAddressValid: lanQrAvailable,
      remoteClientObserved: snapshot.lastRemoteClientAt !== null,
      lastRemoteClientAt: snapshot.lastRemoteClientAt,
      lastRemoteClientAddress: snapshot.lastRemoteClientAddress,
      sessionSummary: sessionSummary(),
    });
    return {
      state: session.getPublicState(),
      diagnostics,
      playerQr: lanQrAvailable ? await createQrDataUrl(diagnostics.playerJoinUrl) : null,
      connectTestQr: lanQrAvailable ? await createQrDataUrl(diagnostics.connectTestUrl) : null,
      testLab: testLab.snapshot(),
    };
  };

  const broadcast = async () => {
    games.syncPlayers();
    const publicState = session.getPublicState();
    io.emit(ServerEvents.stateSync, publicState);
    for (const socket of io.sockets.sockets.values()) {
      const playerId = session.findPlayerIdBySocket(socket.id);
      if (playerId) {
        socket.emit(ServerEvents.gamePrivate, games.playerView(playerId));
      }
    }
    const payload = await operatorPayload();
    for (const socket of io.sockets.sockets.values()) {
      if ((socket.data as SocketData).operatorAuthorised) {
        socket.emit(ServerEvents.operatorSync, payload);
      }
    }
  };

  const authoriseOperator = (socket: Socket, token: string | undefined, ip: string | undefined) => {
    if (isLoopbackAddress(ip) || (token && tokensEqual(token, operatorToken))) {
      (socket.data as SocketData).operatorAuthorised = true;
      return true;
    }
    return false;
  };

  app.addHook('onRequest', async (request) => {
    network.noteRemoteClient(request.ip);
  });

  app.get('/api/health', async () => ({
    ok: true,
    localOnly: true,
    sessionId: session.getSessionId(),
    testIsolation: config.testMode,
    port: config.port,
    simulationEnabled: config.simulationEnabled,
  }));

  app.get('/api/test/inspect', async (request, reply) => {
    if (!config.testMode || !isLoopbackAddress(request.ip)) {
      return reply.code(404).send({ error: 'Not found' });
    }
    return {
      gameId: session.getPublicState().selectedGameId,
      shake: games.inspectShakeAnswer(),
      players: session.listPlayers().map((player) => ({
        id: player.id,
        displayName: player.displayName,
        simulated: player.simulated,
        view: games.playerView(player.id),
      })),
    };
  });

  app.get('/connect-test', async (_request, reply) => {
    return reply.type('text/html').send(connectTestPage());
  });

  app.get('/api/connect-test', async () => ({
    ok: true,
    localOnly: true,
    connectTest: true,
  }));

  app.get('/api/public-state', async () => session.getPublicState());

  app.get('/api/doodle/gallery', async () => ({
    live: games.doodleGallery(),
  }));

  app.get('/api/player-qr', async () => {
    const advertised = network.advertisedBaseUrl();
    const lanQrAvailable = network.snapshot().selection.mode === 'local-only' || !isLoopbackUrl(advertised);
    return {
      url: session.getPlayerJoinUrl(),
      qr: lanQrAvailable ? await createQrDataUrl(session.getPlayerJoinUrl()) : null,
      lanQrAvailable,
    };
  });

  registerOperatorRoutes(app, { platform, session, operatorToken });

  io.on('connection', (socket) => {
    network.noteRemoteClient(socket.handshake.address);
    socket.data = {
      role: 'unknown',
      operatorAuthorised: false,
    } satisfies SocketData;

    socket.emit(ServerEvents.stateSync, session.getPublicState());

    socket.on(ClientEvents.hello, async (raw) => {
      const parsed = helloSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'The hello payload is invalid.'));
        return;
      }

      const data = socket.data as SocketData;
      data.role = parsed.data.role;

      try {
        if (parsed.data.role === 'operator') {
          const ip = socket.handshake.address;
          if (!authoriseOperator(socket, parsed.data.operatorToken, ip)) {
            throw new PlayroomError(
              'OPERATOR_UNAUTHORISED',
              'Open the operator dashboard on the Mac, or supply the operator token.',
            );
          }
          socket.emit(ServerEvents.operatorSync, await operatorPayload());
        }

        if (
          (parsed.data.role === 'player' || parsed.data.role === 'host') &&
          parsed.data.playerId &&
          parsed.data.reconnectToken &&
          parsed.data.sessionId
        ) {
          const resumed = session.resumePlayer(
            parsed.data.sessionId,
            parsed.data.playerId,
            parsed.data.reconnectToken,
            socket.id,
          );
          if (resumed.previousSocketId && resumed.previousSocketId !== socket.id) {
            io.sockets.sockets.get(resumed.previousSocketId)?.disconnect(true);
          }
          socket.emit(ServerEvents.playerJoined, resumed.credentials);
        }

        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.hostCommand, async (raw) => {
      const parsed = hostCommandSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'The host command is invalid.'));
        return;
      }
      try {
        const kickedSocketId =
          parsed.data.type === 'player.kick' ? session.getPlayerSocketId(parsed.data.playerId) : null;
        if (!session.isHostSocket(socket.id)) {
          throw new PlayroomError('HOST_UNAUTHORISED', 'Only the current host can control the session.');
        }
        if (parsed.data.type.startsWith('game.') || parsed.data.type === 'content.flag') {
          games.handleHost(parsed.data);
        } else {
          session.applyHostCommand(socket.id, parsed.data);
        }
        if (kickedSocketId) {
          const kicked = io.sockets.sockets.get(kickedSocketId);
          kicked?.emit(ServerEvents.kicked);
          kicked?.disconnect(true);
        }
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.playerJoin, async (raw) => {
      const parsed = playerJoinSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(
          socket,
          new PlayroomError('INVALID_PAYLOAD', parsed.error.issues[0]?.message ?? 'Invalid player details.'),
        );
        return;
      }
      try {
        const credentials = session.joinPlayer(parsed.data, socket.id);
        (socket.data as SocketData).role = 'player';
        socket.emit(ServerEvents.playerJoined, credentials);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.playerUpdate, async (raw) => {
      const parsed = playerUpdateSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(
          socket,
          new PlayroomError('INVALID_PAYLOAD', parsed.error.issues[0]?.message ?? 'Invalid player details.'),
        );
        return;
      }
      try {
        session.updatePlayer(socket.id, parsed.data);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.playerResume, async (raw) => {
      const parsed = playerResumeSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'The player resume payload is invalid.'));
        return;
      }
      try {
        const resumed = session.resumePlayer(
          parsed.data.sessionId,
          parsed.data.playerId,
          parsed.data.reconnectToken,
          socket.id,
        );
        if (resumed.previousSocketId && resumed.previousSocketId !== socket.id) {
          io.sockets.sockets.get(resumed.previousSocketId)?.disconnect(true);
        }
        (socket.data as SocketData).role = 'player';
        socket.emit(ServerEvents.playerJoined, resumed.credentials);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.playerCapabilities, (raw) => {
      const parsed = capabilityReportSchema.safeParse(raw);
      const playerId = session.findPlayerIdBySocket(socket.id);
      if (!parsed.success || !playerId) {
        return;
      }
      session.setPlayerCapabilities(playerId, {
        secureContext: parsed.data.secureContext,
        capabilities: parsed.data.capabilities as never,
        userAgent: parsed.data.userAgent,
        collectedAt: parsed.data.collectedAt,
      });
    });

    socket.on(ClientEvents.operatorReset, async () => {
      if (!(socket.data as SocketData).operatorAuthorised) {
        emitError(socket, new PlayroomError('OPERATOR_UNAUTHORISED', 'Operator authorisation is required.'));
        return;
      }
      games.clear();
      session.reset();
      io.emit(ServerEvents.sessionReset, { sessionId: session.getSessionId() });
      await broadcast();
    });

    socket.on(ClientEvents.operatorExitGame, async () => {
      if (!(socket.data as SocketData).operatorAuthorised) {
        emitError(socket, new PlayroomError('OPERATOR_UNAUTHORISED', 'Operator authorisation is required.'));
        return;
      }
      games.exitToMenu();
      await broadcast();
    });

    socket.on(ClientEvents.operatorAssignHost, async (raw) => {
      if (!(socket.data as SocketData).operatorAuthorised) {
        emitError(socket, new PlayroomError('OPERATOR_UNAUTHORISED', 'Operator authorisation is required.'));
        return;
      }
      const parsed = operatorAssignHostSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'Choose a player to host.'));
        return;
      }
      try {
        session.assignHostByOperator(parsed.data.playerId);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.operatorSetAdvertisedUrl, async (raw) => {
      if (!(socket.data as SocketData).operatorAuthorised) {
        emitError(socket, new PlayroomError('OPERATOR_UNAUTHORISED', 'Operator authorisation is required.'));
        return;
      }
      const parsed = advertisedUrlSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'Enter a valid advertised URL.'));
        return;
      }
      try {
        network.setCustomUrl(parsed.data.advertisedBaseUrl);
        syncAdvertisedUrl();
        await broadcast();
      } catch (error) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', error instanceof Error ? error.message : 'Enter a valid advertised URL.'));
      }
    });

    socket.on(ClientEvents.operatorSetNetwork, async (raw) => {
      if (!(socket.data as SocketData).operatorAuthorised) {
        emitError(socket, new PlayroomError('OPERATOR_UNAUTHORISED', 'Operator authorisation is required.'));
        return;
      }
      const parsed = networkSelectionSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'Choose a valid network selection.'));
        return;
      }
      try {
        if (parsed.data.mode === 'automatic') {
          network.setAutomatic();
        } else if (parsed.data.mode === 'local-only') {
          network.setLocalOnly();
        } else if (parsed.data.mode === 'interface') {
          network.setInterface(parsed.data.iface);
        } else {
          network.setCustomUrl(parsed.data.advertisedBaseUrl);
        }
        syncAdvertisedUrl();
        await broadcast();
      } catch (error) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', error instanceof Error ? error.message : 'Choose a valid network selection.'));
      }
    });

    socket.on(ClientEvents.operatorSimulateJoin, async (raw) => {
      if (!(socket.data as SocketData).operatorAuthorised) {
        emitError(socket, new PlayroomError('OPERATOR_UNAUTHORISED', 'Operator authorisation is required.'));
        return;
      }
      try {
        session.simulateJoin(typeof raw === 'object' && raw ? (raw as never) : undefined);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.operatorSimulateDisconnect, async (raw) => {
      if (!(socket.data as SocketData).operatorAuthorised) {
        emitError(socket, new PlayroomError('OPERATOR_UNAUTHORISED', 'Operator authorisation is required.'));
        return;
      }
      try {
        const playerId = typeof raw === 'object' && raw && 'playerId' in raw ? String((raw as { playerId: string }).playerId) : '';
        session.simulateDisconnect(playerId);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.operatorSimulateReconnect, async (raw) => {
      if (!(socket.data as SocketData).operatorAuthorised) {
        emitError(socket, new PlayroomError('OPERATOR_UNAUTHORISED', 'Operator authorisation is required.'));
        return;
      }
      try {
        const playerId = typeof raw === 'object' && raw && 'playerId' in raw ? String((raw as { playerId: string }).playerId) : '';
        session.simulateReconnect(playerId);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.operatorTestLab, async (raw) => {
      if (!(socket.data as SocketData).operatorAuthorised) {
        emitError(socket, new PlayroomError('OPERATOR_UNAUTHORISED', 'Operator authorisation is required.'));
        return;
      }
      try {
        const payload = typeof raw === 'object' && raw ? (raw as Record<string, unknown>) : {};
        const action = String(payload.action ?? '');
        if (action === 'configure') {
          const next: { autoPlay?: boolean; delayMs?: number; shakeAnswers?: 'correct' | 'incorrect' | 'mixed' } = {};
          if (typeof payload.autoPlay === 'boolean') {
            next.autoPlay = payload.autoPlay;
          }
          if (typeof payload.delayMs === 'number') {
            next.delayMs = payload.delayMs;
          }
          if (payload.shakeAnswers === 'correct' || payload.shakeAnswers === 'incorrect' || payload.shakeAnswers === 'mixed') {
            next.shakeAnswers = payload.shakeAnswers;
          }
          testLab.configure(next);
        } else if (action === 'add') {
          const player: { displayName?: string; avatar?: string; colour?: string } = {};
          if (typeof payload.displayName === 'string') {
            player.displayName = payload.displayName;
          }
          if (typeof payload.avatar === 'string') {
            player.avatar = payload.avatar;
          }
          if (typeof payload.colour === 'string') {
            player.colour = payload.colour;
          }
          testLab.addPlayer(player);
        } else if (action === 'remove') {
          testLab.removePlayer(String(payload.playerId ?? ''));
        } else if (action === 'disconnect') {
          testLab.disconnect(String(payload.playerId ?? ''));
        } else if (action === 'reconnect') {
          testLab.reconnect(String(payload.playerId ?? ''));
        } else if (action === 'trigger') {
          testLab.trigger(String(payload.behaviour ?? 'auto'), typeof payload.playerId === 'string' ? payload.playerId : undefined);
        } else {
          throw new PlayroomError('INVALID_PAYLOAD', 'Choose a valid Test Lab action.');
        }
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.gameBuzz, async (raw) => {
      const parsed = gameBuzzSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'The buzz payload is invalid.'));
        return;
      }
      try {
        games.buzz(session.findPlayerIdBySocket(socket.id), parsed.data.questionId);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.gameAnswer, async (raw) => {
      const parsed = gameAnswerSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'The answer payload is invalid.'));
        return;
      }
      try {
        games.answer(session.findPlayerIdBySocket(socket.id), parsed.data.questionId, parsed.data.choice);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.gameDraft, async (raw) => {
      const parsed = gameDraftSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'The draft payload is invalid.'));
        return;
      }
      try {
        games.saveDraft(session.findPlayerIdBySocket(socket.id), parsed.data.roundId, parsed.data.tileIds);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.gameSubmit, async (raw) => {
      const parsed = gameSubmitSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'The submission payload is invalid.'));
        return;
      }
      try {
        games.submitMessage(session.findPlayerIdBySocket(socket.id), parsed.data.roundId, parsed.data.tileIds);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.gameRedraw, async (raw) => {
      const parsed = gameRedrawSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'The redraw payload is invalid.'));
        return;
      }
      try {
        games.redraw(session.findPlayerIdBySocket(socket.id), parsed.data.roundId, parsed.data.tileIds);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.gameVote, async (raw) => {
      const parsed = gameVoteSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'The vote payload is invalid.'));
        return;
      }
      try {
        games.vote(session.findPlayerIdBySocket(socket.id), parsed.data.roundId, parsed.data.submissionId);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.gameBeliefVote, async (raw) => {
      const parsed = gameBeliefVoteSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'Select a story and confidence for the current case.'));
        return;
      }
      try {
        games.beliefVote(session.findPlayerIdBySocket(socket.id), parsed.data.roundId, parsed.data.storyId, parsed.data.confidence);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.gameDoodleDraft, async (raw) => {
      const parsed = gameDoodleDraftSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'The drawing draft is invalid.'));
        return;
      }
      try {
        games.doodleDraft(session.findPlayerIdBySocket(socket.id), parsed.data.assignmentId, parsed.data.revision, parsed.data.artwork, parsed.data.text);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.gameDoodleSubmit, async (raw) => {
      const parsed = gameDoodleSubmitSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'The drawing or sentence could not be submitted.'));
        return;
      }
      try {
        games.doodleSubmit(
          session.findPlayerIdBySocket(socket.id),
          parsed.data.assignmentId,
          parsed.data.revision,
          parsed.data.artwork,
          parsed.data.text,
          parsed.data.blankConfirmed ?? false,
        );
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.gameDoodleSkipChallenge, async (raw) => {
      const parsed = gameDoodleSkipChallengeSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'That challenge could not be skipped.'));
        return;
      }
      try {
        games.doodleSkipChallenge(session.findPlayerIdBySocket(socket.id), parsed.data.assignmentId);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.gameDoodleColour, async (raw) => {
      const parsed = gameDoodleColourSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'Choose a colour from the drawing palette.'));
        return;
      }
      try {
        games.doodleColour(session.findPlayerIdBySocket(socket.id), parsed.data.assignmentId, parsed.data.colour);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on(ClientEvents.gameDoodleVote, async (raw) => {
      const parsed = gameDoodleVoteSchema.safeParse(raw);
      if (!parsed.success) {
        emitError(socket, new PlayroomError('INVALID_PAYLOAD', 'Choose an awards candidate or skip.'));
        return;
      }
      try {
        games.doodleVote(session.findPlayerIdBySocket(socket.id), parsed.data.category, parsed.data.candidateId, parsed.data.lock ?? false);
        await broadcast();
      } catch (error) {
        emitError(socket, error);
      }
    });

    socket.on('disconnect', async () => {
      session.markPlayerDisconnected(socket.id);
      await broadcast();
    });
  });

  const ticker = setInterval(() => {
    const gameChanged = games.tick();
    const hostChanged = session.tickHost();
    const labChanged = testLab.tick();
    if (gameChanged || hostChanged || labChanged) {
      void broadcast();
    }
  }, 200);

  network.start(() => {
    syncAdvertisedUrl();
    void broadcast();
  });

  if (config.isProduction) {
    if (!existsSync(config.webDistPath)) {
      throw new Error(`Production web build not found at ${config.webDistPath}`);
    }
    await app.register(fastifyStatic, {
      root: config.webDistPath,
    });
    app.setNotFoundHandler((request, reply) => {
      if (request.url.startsWith('/api') || request.url.startsWith('/socket.io')) {
        return reply.code(404).send({ error: 'Not found' });
      }
      return reply.sendFile('index.html');
    });
  }

  return {
    app,
    io,
    session,
    platform,
    games,
    config,
    operatorToken,
    startedAt,
    close: async () => {
      clearInterval(ticker);
      network.stop();
      io.close();
      await app.close();
      platform.close();
    },
  };
}

export async function startPlayroomServer(overrides: Partial<ServerConfig> = {}): Promise<PlayroomServer> {
  const server = await createPlayroomServer(overrides);
  await server.app.listen({ host: server.config.host, port: server.config.port });
  return server;
}

export function resolveWebDist(config: ServerConfig): string {
  return path.resolve(config.webDistPath);
}

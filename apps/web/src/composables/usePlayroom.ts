import { collectBrowserCapabilityReport } from '@playroom/device-input';
import {
  ClientEvents,
  ServerEvents,
  type BeliefConfidence,
  type ClientRole,
  type HostCommand,
  type PlayerCredentials,
  type PlayerGameplayView,
  type PlayerJoinPayload,
  type PublicSessionState,
} from '@playroom/shared';
import { io, type Socket } from 'socket.io-client';
import { onBeforeUnmount, onMounted } from 'vue';
import {
  clearPlayerCredentials,
  readOperatorToken,
  readPlayerCredentials,
  writePlayerCredentials,
} from '../lib/storage';
import { credentialsMatchSession, isStaleCredentialError } from '../lib/session-credentials';
import { useSessionStore } from '../stores/session';

interface OperatorSyncPayload {
  state: PublicSessionState;
  diagnostics: ReturnType<typeof useSessionStore>['diagnostics'];
  playerQr: string | null;
  connectTestQr?: string | null;
  testLab?: {
    enabled: boolean;
    settings: { autoPlay: boolean; delayMs: number; shakeAnswers: 'correct' | 'incorrect' | 'mixed' };
    simulatedPlayerIds: string[];
  };
}

export function usePlayroom(role: ClientRole) {
  const store = useSessionStore();
  let socket: Socket | null = null;
  let resumeAttempted = false;
  let resumeInFlight = false;

  function forgetPlayerCredentials() {
    clearPlayerCredentials();
    store.playerCredentials = null;
    store.playerGameView = null;
  }

  function resumeIfCurrentSession(sessionId: string) {
    const player = store.playerCredentials ?? readPlayerCredentials();
    if (!player) {
      return;
    }
    if (!credentialsMatchSession(player, sessionId)) {
      forgetPlayerCredentials();
      store.lastError = null;
      return;
    }
    resumeInFlight = true;
    socket?.emit(ClientEvents.playerResume, player);
  }

  function connect() {
    store.connection = 'reconnecting';
    socket = io({
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      store.connection = 'connected';
      store.lastError = null;
      socket?.emit(ClientEvents.hello, {
        role,
        operatorToken: readOperatorToken() ?? undefined,
      });

      if (role === 'player' || role === 'host') {
        socket?.emit(ClientEvents.playerCapabilities, collectBrowserCapabilityReport());
      }
    });

    socket.on('disconnect', () => {
      store.connection = 'reconnecting';
      resumeAttempted = false;
      resumeInFlight = false;
    });

    socket.on(ServerEvents.stateSync, (state: PublicSessionState) => {
      store.publicState = state;
      if ((role === 'player' || role === 'host') && !resumeAttempted) {
        resumeAttempted = true;
        resumeIfCurrentSession(state.sessionId);
      } else {
        const credentials = store.playerCredentials ?? readPlayerCredentials();
        if (credentials && !credentialsMatchSession(credentials, state.sessionId)) {
          forgetPlayerCredentials();
          store.lastError = null;
        }
      }
    });

    socket.on(ServerEvents.operatorSync, (payload: OperatorSyncPayload) => {
      store.publicState = payload.state;
      store.diagnostics = payload.diagnostics as typeof store.diagnostics;
      store.playerQr = payload.playerQr;
      store.connectTestQr = payload.connectTestQr ?? null;
      store.testLab = payload.testLab ?? null;
      const credentials = store.playerCredentials ?? readPlayerCredentials();
      if (credentials && !credentialsMatchSession(credentials, payload.state.sessionId)) {
        forgetPlayerCredentials();
      }
    });

    socket.on(ServerEvents.playerJoined, (credentials: PlayerCredentials) => {
      writePlayerCredentials(credentials);
      store.playerCredentials = credentials;
      resumeAttempted = true;
      resumeInFlight = false;
    });

    socket.on(ServerEvents.sessionReset, () => {
      forgetPlayerCredentials();
      store.lastError = null;
    });

    socket.on(ServerEvents.error, (payload: { code?: string; message: string }) => {
      if (isStaleCredentialError(payload.code, resumeInFlight)) {
        forgetPlayerCredentials();
        store.lastError = null;
        resumeInFlight = false;
        return;
      }
      store.lastError = payload.message;
    });

    socket.on(ServerEvents.kicked, () => {
      forgetPlayerCredentials();
    });

    socket.on(ServerEvents.gamePrivate, (view: PlayerGameplayView | null) => {
      store.playerGameView = view;
    });
  }

  onMounted(() => {
    store.playerCredentials = readPlayerCredentials();
    connect();
  });

  onBeforeUnmount(() => {
    socket?.close();
  });

  return {
    store,
    sendHostCommand(command: HostCommand) {
      socket?.emit(ClientEvents.hostCommand, command);
    },
    joinPlayer(payload: PlayerJoinPayload) {
      socket?.emit(ClientEvents.playerJoin, payload);
    },
    updatePlayer(payload: PlayerJoinPayload) {
      socket?.emit(ClientEvents.playerUpdate, payload);
    },
    simulateJoin() {
      socket?.emit(ClientEvents.operatorSimulateJoin, {});
    },
    simulateDisconnect(playerId: string) {
      socket?.emit(ClientEvents.operatorSimulateDisconnect, { playerId });
    },
    simulateReconnect(playerId: string) {
      socket?.emit(ClientEvents.operatorSimulateReconnect, { playerId });
    },
    testLab(payload: Record<string, unknown>) {
      socket?.emit(ClientEvents.operatorTestLab, payload);
    },
    buzz(questionId: string) {
      socket?.emit(ClientEvents.gameBuzz, { questionId });
    },
    answer(questionId: string, choice: string) {
      socket?.emit(ClientEvents.gameAnswer, { questionId, choice });
    },
    saveDraft(roundId: string, tileIds: string[]) {
      socket?.emit(ClientEvents.gameDraft, { roundId, tileIds });
    },
    submitMessage(roundId: string, tileIds: string[]) {
      socket?.emit(ClientEvents.gameSubmit, { roundId, tileIds });
    },
    redrawWords(roundId: string, tileIds?: string[]) {
      socket?.emit(ClientEvents.gameRedraw, tileIds?.length ? { roundId, tileIds } : { roundId });
    },
    voteSubmission(roundId: string, submissionId: string) {
      socket?.emit(ClientEvents.gameVote, { roundId, submissionId });
    },
    voteBelief(roundId: string, storyId: string, confidence: BeliefConfidence) {
      if (!socket?.connected) return;
      store.lastError = null;
      socket.emit(ClientEvents.gameBeliefVote, { roundId, storyId, confidence });
    },
    doodleDraft(payload: { assignmentId: string; revision: number; artwork?: unknown; text?: string }) {
      socket?.emit(ClientEvents.gameDoodleDraft, payload);
    },
    doodleSubmit(payload: { assignmentId: string; revision: number; artwork?: unknown; text?: string; blankConfirmed?: boolean }) {
      socket?.emit(ClientEvents.gameDoodleSubmit, payload);
    },
    doodleSkipChallenge(assignmentId: string) {
      socket?.emit(ClientEvents.gameDoodleSkipChallenge, { assignmentId });
    },
    doodleColour(assignmentId: string, colour: string) {
      socket?.emit(ClientEvents.gameDoodleColour, { assignmentId, colour });
    },
    doodleVote(category: string, candidateId: string | null, lock = false) {
      socket?.emit(ClientEvents.gameDoodleVote, { category, candidateId, lock });
    },
    resetSession() {
      socket?.emit(ClientEvents.operatorReset);
    },
    assignHost(playerId: string) {
      socket?.emit(ClientEvents.operatorAssignHost, { playerId });
    },
    setAdvertisedUrl(advertisedBaseUrl: string) {
      socket?.emit(ClientEvents.operatorSetAdvertisedUrl, { advertisedBaseUrl });
    },
    setNetwork(selection: { mode: 'automatic' } | { mode: 'local-only' } | { mode: 'interface'; iface: string } | { mode: 'custom'; advertisedBaseUrl: string }) {
      socket?.emit(ClientEvents.operatorSetNetwork, selection);
    },
  };
}

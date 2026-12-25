import { ClientEvents, ServerEvents, type PublicSessionState } from '@playroom/shared';
import { io, type Socket } from 'socket.io-client';
import { onBeforeUnmount, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { isDevExitShortcut, isTypingTarget } from '../lib/dev-exit';
import { readOperatorToken, readPlayerCredentials } from '../lib/storage';

function connectSocket(): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = io({ transports: ['websocket', 'polling'] });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
}

function waitFor<T>(socket: Socket, event: string, predicate: (payload: T) => boolean, timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error('Timed out waiting for Playroom.'));
    }, timeoutMs);
    const onEvent = (payload: T) => {
      if (!predicate(payload)) return;
      cleanup();
      resolve(payload);
    };
    const onError = (payload: { message?: string }) => {
      cleanup();
      reject(new Error(payload.message ?? 'Playroom rejected that request.'));
    };
    const cleanup = () => {
      window.clearTimeout(timer);
      socket.off(event, onEvent);
      socket.off(ServerEvents.error, onError);
    };
    socket.on(event, onEvent);
    socket.once(ServerEvents.error, onError);
  });
}

async function exitAsOperator(): Promise<void> {
  const socket = await connectSocket();
  try {
    const authorised = waitFor(socket, ServerEvents.operatorSync, () => true);
    socket.emit(ClientEvents.hello, {
      role: 'operator',
      operatorToken: readOperatorToken() ?? undefined,
    });
    await authorised;
    const menu = waitFor<PublicSessionState>(socket, ServerEvents.stateSync, (state) => state.screen === 'main-menu' || state.screen === 'welcome');
    socket.emit(ClientEvents.operatorExitGame);
    await menu;
  } finally {
    socket.close();
  }
}

async function exitAsHost(): Promise<void> {
  const credentials = readPlayerCredentials();
  if (!credentials) {
    throw new Error('No host session is available.');
  }
  const socket = await connectSocket();
  try {
    const joined = waitFor(socket, ServerEvents.playerJoined, () => true);
    socket.emit(ClientEvents.hello, {
      role: 'player',
      playerId: credentials.playerId,
      reconnectToken: credentials.reconnectToken,
      sessionId: credentials.sessionId,
    });
    await joined;
    const stopped = waitFor<PublicSessionState>(
      socket,
      ServerEvents.stateSync,
      (state) => state.screen !== 'playing' || state.gameplay?.phase === 'aborted' || state.gameplay?.phase === 'complete',
    );
    socket.emit(ClientEvents.hostCommand, { type: 'game.abort' });
    const current = await stopped;
    if (current.screen === 'main-menu' || current.screen === 'welcome') {
      return;
    }
    const menu = waitFor<PublicSessionState>(socket, ServerEvents.stateSync, (state) => state.screen === 'main-menu' || state.screen === 'welcome');
    socket.emit(ClientEvents.hostCommand, { type: 'game.return-menu' });
    await menu;
  } finally {
    socket.close();
  }
}

export function useDevExitShortcut(): void {
  const router = useRouter();
  let busy = false;

  async function onKeydown(event: KeyboardEvent) {
    if (!isDevExitShortcut(event) || isTypingTarget(event.target) || busy) {
      return;
    }
    event.preventDefault();
    busy = true;
    try {
      try {
        await exitAsOperator();
      } catch {
        await exitAsHost();
      }
      await router.push('/');
    } catch {
      // Keep the current page if the server cannot leave the game.
    } finally {
      busy = false;
    }
  }

  onMounted(() => {
    window.addEventListener('keydown', onKeydown);
  });
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeydown);
  });
}

import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type {
  ConnectionState,
  OperatorDiagnostics,
  PlayerCredentials,
  PlayerGameplayView,
  PublicSessionState,
} from '@playroom/shared';

export const useSessionStore = defineStore('session', () => {
  const publicState = ref<PublicSessionState | null>(null);
  const diagnostics = ref<OperatorDiagnostics | null>(null);
  const playerQr = ref<string | null>(null);
  const connectTestQr = ref<string | null>(null);
  const connection = ref<ConnectionState>('disconnected');
  const lastError = ref<string | null>(null);
  const playerCredentials = ref<PlayerCredentials | null>(null);
  const playerGameView = ref<PlayerGameplayView | null>(null);
  const testLab = ref<{
    enabled: boolean;
    settings: { autoPlay: boolean; delayMs: number; shakeAnswers: 'correct' | 'incorrect' | 'mixed' };
    simulatedPlayerIds: string[];
  } | null>(null);

  const selectedGame = computed(() =>
    publicState.value?.catalogue.find((game) => game.id === publicState.value?.selectedGameId) ?? null,
  );

  return {
    publicState,
    diagnostics,
    playerQr,
    connectTestQr,
    connection,
    lastError,
    playerCredentials,
    playerGameView,
    testLab,
    selectedGame,
  };
});

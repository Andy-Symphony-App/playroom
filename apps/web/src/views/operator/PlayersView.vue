<script setup lang="ts">
import { computed, ref } from 'vue';
import AvatarMark from '../../components/AvatarMark.vue';
import HostCrown from '../../components/HostCrown.vue';
import PrDialog from '../../components/ui/PrDialog.vue';
import PrEmpty from '../../components/ui/PrEmpty.vue';
import { useOperator } from '../../composables/useOperator';

const { store, resetSession, assignHost, simulateJoin, simulateDisconnect, simulateReconnect } = useOperator();
const confirmReset = ref(false);
const confirmAssignId = ref<string | null>(null);
const copied = ref('');

const players = computed(() => store.publicState?.players ?? []);
const hostPlayer = computed(() => players.value.find((player) => player.isHost) ?? null);
const assignTarget = computed(() => players.value.find((player) => player.id === confirmAssignId.value) ?? null);

async function copyUrl(value: string) {
  await navigator.clipboard.writeText(value);
  copied.value = value;
}

function confirmAndReset() {
  confirmReset.value = false;
  resetSession();
}

function confirmAndAssign() {
  if (!confirmAssignId.value) {
    return;
  }
  assignHost(confirmAssignId.value);
  confirmAssignId.value = null;
}
</script>

<template>
  <header class="row">
    <div>
      <h1 class="page-title">Players</h1>
      <p class="muted">Everyone joins with the same player QR. The first player becomes the host.</p>
    </div>
  </header>

  <section class="pr-card">
    <h2>Player joining</h2>
    <img v-if="store.playerQr" :src="store.playerQr" alt="Player joining QR code" />
    <p>Player connection URL</p>
    <code>{{ store.diagnostics?.playerJoinUrl }}</code>
    <button class="pr-btn secondary" type="button" @click="copyUrl(store.diagnostics?.playerJoinUrl ?? '')">Copy player URL</button>
  </section>
  <p v-if="copied" class="muted">Copied.</p>

  <section class="pr-card">
    <h2>Active session</h2>
    <p>
      {{ store.diagnostics?.sessionSummary.connectedPlayers ?? 0 }} connected of
      {{ store.diagnostics?.sessionSummary.registeredPlayers ?? 0 }} registered ·
      {{ hostPlayer ? `${hostPlayer.displayName} is hosting` : 'Waiting for the first player' }}
    </p>
    <PrEmpty v-if="players.length === 0" title="No players yet" body="Players appear here after they join from a phone." />
    <ul v-else class="players">
      <li v-for="player in players" :key="player.id">
        <AvatarMark
          :avatar="player.avatar"
          :colour="player.colour"
          :size="40"
          :host="player.isHost"
          :disconnected="!player.connected"
        />
        <div>
          <strong>
            {{ player.displayName }}
            <HostCrown v-if="player.isHost" />
          </strong>
          <p class="muted">
            {{ player.connected ? 'Connected' : 'Disconnected' }}
            <template v-if="player.isHost"> · Host</template>
            <template v-if="player.simulated"> · Simulated</template>
          </p>
        </div>
        <button
          v-if="!player.isHost"
          class="pr-btn secondary"
          type="button"
          @click="confirmAssignId = player.id"
        >
          Make host
        </button>
        <button
          v-if="player.simulated && player.connected"
          class="pr-btn secondary"
          type="button"
          @click="simulateDisconnect(player.id)"
        >
          Simulate disconnect
        </button>
        <button
          v-if="player.simulated && !player.connected"
          class="pr-btn secondary"
          type="button"
          @click="simulateReconnect(player.id)"
        >
          Simulate reconnect
        </button>
      </li>
    </ul>
    <button
      v-if="store.publicState?.simulationEnabled"
      class="pr-btn secondary"
      type="button"
      @click="simulateJoin"
    >
      Add simulated player
    </button>
  </section>

  <section class="pr-card">
    <h2>Session</h2>
    <p class="muted">Resetting the session is separate from everyday joining. Household and content stay on this Mac.</p>
    <button class="pr-btn danger" type="button" @click="confirmReset = true">Reset session</button>
  </section>

  <PrDialog
    :open="confirmReset"
    title="Reset this session?"
    confirm-label="Reset session"
    danger
    @cancel="confirmReset = false"
    @confirm="confirmAndReset"
  >
    <p>This clears players, hosting, and the current game. Household and content stay on this Mac.</p>
  </PrDialog>

  <PrDialog
    :open="Boolean(confirmAssignId)"
    :title="`Make ${assignTarget?.displayName ?? 'this player'} the host?`"
    confirm-label="Make host"
    @cancel="confirmAssignId = null"
    @confirm="confirmAndAssign"
  >
    <p>The current host stays in the game as a player. Hosting moves immediately.</p>
  </PrDialog>
</template>

<style scoped>
img {
  width: min(220px, 100%);
  background: #f4efe4;
  border-radius: 12px;
}

.players {
  list-style: none;
  padding: 0;
  display: grid;
  gap: 12px;
}

.players li {
  display: flex;
  gap: 12px;
  align-items: center;
}

.players strong {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

code {
  word-break: break-all;
  color: var(--muted);
}
</style>

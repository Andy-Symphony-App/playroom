<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import GameMark from '../../components/GameMark.vue';
import PrStatus from '../../components/ui/PrStatus.vue';
import { useOperator } from '../../composables/useOperator';
import { screenLabel, televisionStatusLabel } from '../../lib/labels';

const { store } = useOperator();

const players = computed(() => store.publicState?.players ?? []);
const connectedPlayers = computed(() => players.value.filter((player) => player.connected).length);
const playableGames = computed(() =>
  (store.publicState?.catalogue ?? []).filter((game) => game.availability === 'available'),
);
const networkReady = computed(() => Boolean(store.diagnostics?.lanQrAvailable && store.diagnostics.health.advertisedAddressValid));
const televisionDisplays = computed(() => store.diagnostics?.sessionSummary.televisionDisplays ?? 0);
const televisionConnected = computed(() => televisionDisplays.value > 0);
const gameInProgress = computed(() => store.publicState?.screen === 'playing');
const hostPlayer = computed(() => players.value.find((player) => player.isHost) ?? null);
const hostConnected = computed(() => Boolean(store.publicState?.host.connected));
const launchSteps = computed(() => [
  { label: 'Launch the television', done: televisionConnected.value },
  { label: 'Invite players', done: players.value.length > 0 },
  { label: 'Begin the game', done: gameInProgress.value || store.publicState?.screen === 'lobby' },
]);

function launchPlayroom() {
  window.open('/screen', 'playroom-screen');
}
</script>

<template>
  <section class="hero pr-card">
    <p class="muted">Games night</p>
    <h1 class="page-title display">Ready when you are</h1>
    <p>Launch the television, invite players, then begin. The first player to join becomes the host.</p>
    <div class="row">
      <button class="pr-btn" type="button" @click="launchPlayroom">Launch Playroom</button>
      <RouterLink class="pr-btn secondary" to="/operator/players">Invite players</RouterLink>
      <RouterLink class="pr-btn secondary" to="/operator/setup">Guided setup</RouterLink>
      <RouterLink v-if="gameInProgress" class="pr-btn secondary" to="/operator/players">Resume active game</RouterLink>
    </div>
  </section>

  <section class="pr-card">
    <h2>Tonight’s journey</h2>
    <ol class="checklist">
      <li v-for="step in launchSteps" :key="step.label" :class="{ done: step.done }">
        <strong>{{ step.done ? 'Done' : 'Next' }}</strong>
        {{ step.label }}
      </li>
    </ol>
  </section>

  <section class="stats">
    <article class="pr-card">
      <p class="muted">Network readiness</p>
      <PrStatus :tone="networkReady ? 'ok' : 'wait'" :label="networkReady ? 'Ready for phones' : 'Needs attention'" />
      <p class="muted">
        {{ networkReady ? 'A LAN joining address is available.' : 'Phones may not be able to join yet. Check setup or diagnostics.' }}
      </p>
    </article>
    <article class="pr-card">
      <p class="muted">Connections</p>
      <PrStatus :tone="televisionConnected ? 'ok' : 'wait'" :label="televisionStatusLabel(televisionDisplays)" />
      <p>{{ hostPlayer ? (hostConnected ? `${hostPlayer.displayName} is hosting` : `${hostPlayer.displayName} is hosting, phone disconnected`) : 'Waiting for the first player' }}</p>
      <p>{{ connectedPlayers }} of {{ players.length }} registered player{{ players.length === 1 ? '' : 's' }} connected</p>
      <p class="muted">Physical HDMI output is not verified from this page.</p>
    </article>
    <article class="pr-card">
      <p class="muted">Session</p>
      <strong>{{ screenLabel(store.publicState?.screen) }}</strong>
      <p>{{ players.length }} registered player{{ players.length === 1 ? '' : 's' }}</p>
    </article>
  </section>

  <section class="pr-card">
    <h2>Available games</h2>
    <div class="games">
      <article v-for="game in playableGames" :key="game.id" class="game">
        <GameMark :game-id="game.id" :category="game.category" :name="game.name" />
        <div>
          <strong>{{ game.name }}</strong>
          <p class="muted">{{ game.description }}</p>
        </div>
      </article>
    </div>
    <RouterLink to="/operator/games">Browse the full catalogue</RouterLink>
  </section>

  <section class="shortcuts">
    <RouterLink class="pr-card" to="/operator/household">
      <strong>Household</strong>
      <span class="muted">People, pets, and relationships</span>
    </RouterLink>
    <RouterLink class="pr-card" to="/operator/content">
      <strong>Content library</strong>
      <span class="muted">Questions, prompts, and imports</span>
    </RouterLink>
    <RouterLink class="pr-card" to="/operator/diagnostics">
      <strong>Diagnostics</strong>
      <span class="muted">Technical checks stay here</span>
    </RouterLink>
  </section>
</template>

<style scoped>
.hero h1 {
  font-size: clamp(2.4rem, 5vw, 4rem);
}

.stats,
.shortcuts,
.games,
.checklist {
  display: grid;
  gap: 16px;
}

.stats,
.shortcuts {
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
}

.checklist {
  padding: 0;
  list-style: none;
}

.checklist li {
  display: flex;
  gap: 12px;
  align-items: center;
}

.checklist .done {
  color: var(--ok);
}

.game {
  display: flex;
  gap: 12px;
  align-items: center;
}

.shortcuts a {
  color: inherit;
  text-decoration: none;
}
</style>

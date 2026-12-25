<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useOperator } from '../../composables/useOperator';
import { televisionStatusLabel } from '../../lib/labels';

const { store } = useOperator();
const step = ref(0);
const steps = [
  'Television',
  'Invite players',
  'Start a game',
];

const televisionDisplays = computed(() => store.diagnostics?.sessionSummary.televisionDisplays ?? 0);
const players = computed(() => store.publicState?.players ?? []);
const hostPlayer = computed(() => players.value.find((player) => player.isHost) ?? null);
const gameStarted = computed(() => ['lobby', 'playing'].includes(store.publicState?.screen ?? ''));

const completion = computed(() => [
  televisionDisplays.value > 0,
  players.value.length > 0,
  gameStarted.value,
]);

function launchPlayroom() {
  window.open('/screen', 'playroom-screen');
}
</script>

<template>
  <header>
    <h1 class="page-title">Guided setup</h1>
    <p class="muted">This walkthrough uses current Playroom status. Experienced users can skip it and use Quick launch.</p>
  </header>

  <ol class="steps">
    <li v-for="(label, index) in steps" :key="label" :class="{ active: step === index, done: completion[index] }">
      {{ completion[index] ? 'Done · ' : '' }}{{ label }}
    </li>
  </ol>

  <section v-if="step === 0" class="pr-card">
    <h2>Television display</h2>
    <p>Launch the television window, then move it to the HDMI display and use Full screen.</p>
    <p>{{ televisionStatusLabel(televisionDisplays) }}</p>
    <p class="muted">Physical HDMI output is not verified from this page.</p>
    <button class="pr-btn" type="button" @click="launchPlayroom">Launch Playroom</button>
  </section>

  <section v-else-if="step === 1" class="pr-card">
    <h2>Invite players</h2>
    <p>Everyone scans the television QR or opens the player URL. The first player to join becomes the host.</p>
    <p>{{ players.length }} player{{ players.length === 1 ? '' : 's' }} registered</p>
    <p>{{ hostPlayer ? `${hostPlayer.displayName} is hosting.` : 'Waiting for the first player.' }}</p>
    <RouterLink to="/operator/players">Open players</RouterLink>
  </section>

  <section v-else class="pr-card">
    <h2>Select and start a game</h2>
    <p>The host chooses Shake It! on their phone, checks the matching questions, and starts from the lobby.</p>
    <p>{{ gameStarted ? 'A game lobby or match is active.' : 'No game has been started yet.' }}</p>
  </section>

  <div class="row">
    <button class="pr-btn secondary" type="button" :disabled="step === 0" @click="step -= 1">Back</button>
    <button class="pr-btn" type="button" :disabled="step === steps.length - 1" @click="step += 1">Next</button>
    <RouterLink class="pr-btn secondary" to="/">Quick launch</RouterLink>
  </div>
</template>

<style scoped>
.steps {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  padding: 0;
  list-style: none;
}

.steps li {
  padding: 6px 10px;
  border-radius: 999px;
  background: var(--bg-soft);
}

.steps .active {
  background: var(--gold);
  color: var(--gold-ink);
}

.steps .done:not(.active) {
  color: var(--ok);
}
</style>

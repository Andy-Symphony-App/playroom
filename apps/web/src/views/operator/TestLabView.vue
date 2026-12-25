<script setup lang="ts">
import { computed, ref } from 'vue';
import AvatarMark from '../../components/AvatarMark.vue';
import { useOperator } from '../../composables/useOperator';

const { store, testLab } = useOperator();
const displayName = ref('Simulated guest');
const avatar = ref('🤖');
const colour = ref('#7aa2ff');
const delayMs = ref(400);
const shakeAnswers = ref<'correct' | 'incorrect' | 'mixed'>('correct');

const enabled = computed(() => Boolean(store.publicState?.simulationEnabled && store.testLab?.enabled));
const players = computed(() => (store.publicState?.players ?? []).filter((player) => player.simulated));
const autoPlay = computed(() => Boolean(store.testLab?.settings.autoPlay));

function uniqueName(base: string): string {
  const used = new Set((store.publicState?.players ?? []).map((player) => player.displayName.toLowerCase()));
  if (!used.has(base.toLowerCase())) {
    return base;
  }
  let index = 2;
  while (used.has(`${base} ${index}`.toLowerCase())) {
    index += 1;
  }
  return `${base} ${index}`;
}

function addPlayer() {
  const name = uniqueName(displayName.value.trim() || 'Simulated guest');
  displayName.value = name;
  testLab({
    action: 'add',
    displayName: name,
    avatar: avatar.value,
    colour: colour.value,
  });
}

function configure(auto: boolean) {
  testLab({
    action: 'configure',
    autoPlay: auto,
    delayMs: delayMs.value,
    shakeAnswers: shakeAnswers.value,
  });
}
</script>

<template>
  <header class="row">
    <div>
      <h1 class="page-title">Test Lab</h1>
      <p class="muted">Development-only simulated players. They use the same server-validated game actions as phones.</p>
    </div>
  </header>

  <section v-if="!enabled" class="pr-card">
    <h2>Unavailable</h2>
    <p>The Test Lab stays disabled in normal production operation.</p>
  </section>

  <template v-else>
    <section class="pr-card">
      <h2>Simulated players</h2>
      <p class="muted">A real phone can join this isolated session and play alongside these labelled players.</p>
      <label>
        Display name
        <input v-model="displayName" class="pr-field" />
      </label>
      <label>
        Emoji avatar
        <input v-model="avatar" class="pr-field" />
      </label>
      <label>
        Colour
        <input v-model="colour" class="pr-field" />
      </label>
      <button class="pr-btn" type="button" @click="addPlayer">Add simulated player</button>
      <ul class="players">
        <li v-for="player in players" :key="player.id">
          <AvatarMark :avatar="player.avatar" :colour="player.colour" :size="40" :host="player.isHost" :disconnected="!player.connected" />
          <div>
            <strong>{{ player.displayName }}</strong>
            <p class="muted">Simulated · {{ player.connected ? 'Connected' : 'Disconnected' }}</p>
          </div>
          <button class="pr-btn secondary" type="button" @click="testLab({ action: player.connected ? 'disconnect' : 'reconnect', playerId: player.id })">
            {{ player.connected ? 'Disconnect' : 'Reconnect' }}
          </button>
          <button class="pr-btn secondary" type="button" @click="testLab({ action: 'trigger', playerId: player.id, behaviour: 'auto' })">
            Play now
          </button>
          <button class="pr-btn secondary" type="button" :disabled="player.isHost" @click="testLab({ action: 'remove', playerId: player.id })">
            Remove
          </button>
        </li>
      </ul>
    </section>

    <section class="pr-card">
      <h2>Automated play</h2>
      <label>
        Response delay (ms)
        <input v-model.number="delayMs" class="pr-field" type="number" min="0" max="5000" />
      </label>
      <label>
        Shake It! answers
        <select v-model="shakeAnswers" class="pr-field">
          <option value="correct">Correct</option>
          <option value="incorrect">Incorrect</option>
          <option value="mixed">Mixed</option>
        </select>
      </label>
      <button class="pr-btn" type="button" @click="configure(!autoPlay)">
        {{ autoPlay ? 'Stop automated play' : 'Start automated play' }}
      </button>
      <p class="muted">Word Mischief bots submit two allocated tiles and vote for the first eligible message.</p>
    </section>
  </template>
</template>

<style scoped>
label {
  display: grid;
  gap: 6px;
  margin: 12px 0;
}

.players {
  list-style: none;
  padding: 0;
  display: grid;
  gap: 12px;
  margin-top: 16px;
}

.players li {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
}
</style>

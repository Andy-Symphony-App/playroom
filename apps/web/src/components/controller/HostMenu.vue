<script setup lang="ts">
import type { HostCommand, PublicSessionState } from '@playroom/shared';
import { computed, ref } from 'vue';
import { isFinished } from '../../lib/controller';
import PlayerList from './PlayerList.vue';
import SheetOverlay from './SheetOverlay.vue';

const props = defineProps<{ open: boolean; state: PublicSessionState; error?: string | null }>();
const emit = defineEmits<{
  command: [command: HostCommand];
  close: [];
  kick: [playerId: string];
  transfer: [playerId: string];
  abort: [];
}>();

const game = computed(() => (props.state.screen === 'playing' ? props.state.gameplay : null));
const running = computed(() => Boolean(game.value) && !isFinished(game.value?.phase));
const belief = computed(() => game.value?.gameId === 'beyond-belief' || props.state.selectedGameId === 'beyond-belief');
const doodle = computed(() => game.value?.gameId === 'lost-in-doodle' || props.state.selectedGameId === 'lost-in-doodle');
const canSkip = computed(() => doodle.value || !belief.value || Boolean(game.value?.belief?.roundId && !game.value.paused && game.value.phase !== 'vote-lock'));
const volume = ref(0.8);
const flagReason = ref<'incorrect-answer' | 'wrong-difficulty' | 'ambiguous-question' | 'outdated-question' | 'not-funny' | 'inappropriate-content' | 'repetitive-prompt' | 'other'>('other');
const muted = computed(() => game.value?.audioMuted ?? false);
const doodlePhase = computed(() => game.value?.phase);
const hideId = computed(() => game.value?.doodle?.premiere?.current?.contributionId ?? null);
const canHide = computed(() => doodle.value && doodlePhase.value === 'premiere-story' && Boolean(hideId.value) && !game.value?.doodle?.premiere?.current?.hidden);
const confirmHide = ref(false);

function sendAudio(nextMuted: boolean) {
  emit('command', { type: 'game.audio', volume: volume.value, muted: nextMuted });
}

function hidePage() {
  if (!hideId.value) return;
  if (!confirmHide.value) {
    confirmHide.value = true;
    return;
  }
  emit('command', { type: 'game.doodle-hide', contributionId: hideId.value });
  confirmHide.value = false;
}
</script>

<template>
  <SheetOverlay :open="open" :title="running ? 'Host controls' : 'Players and hosting'" @close="emit('close')">
    <template v-if="running && game">
      <p class="muted">Opening this does not pause the game.</p>
      <p v-if="error" class="ctl-error" role="alert">{{ error }}</p>
      <div class="pair">
        <button class="btn big" type="button" @click="emit('command', { type: game.paused ? 'game.resume' : 'game.pause' })">
          {{ game.paused ? 'Resume' : 'Pause' }}
        </button>
        <button v-if="canSkip" class="btn secondary big" type="button" @click="emit('command', { type: 'game.skip' })">
          {{ doodle ? 'Finish stage' : belief ? 'Skip case' : state.selectedGameId === 'word-mischief' ? 'Skip step' : 'Skip question' }}
        </button>
      </div>
      <label>
        Television volume
        <input v-model.number="volume" type="range" min="0" max="1" step="0.1" @change="sendAudio(muted)" />
      </label>
      <button class="btn secondary" type="button" @click="sendAudio(!muted)">
        {{ muted ? 'Unmute television' : 'Mute television' }}
      </button>
      <template v-if="doodle">
        <button v-if="doodlePhase === 'draw' || doodlePhase === 'write'" class="btn secondary" type="button" @click="emit('command', { type: 'game.doodle-extend', seconds: 15 })">Add 15 seconds</button>
        <button v-if="doodlePhase === 'premiere-story'" class="btn secondary" type="button" @click="emit('command', { type: 'game.doodle-previous' })">Previous reveal</button>
        <button v-if="doodlePhase === 'premiere-story'" class="btn secondary" type="button" @click="emit('command', { type: 'game.doodle-replay' })">Replay drawing</button>
        <button v-if="doodlePhase === 'premiere-story'" class="btn secondary" type="button" @click="emit('command', { type: 'game.doodle-skip-replay' })">Skip animation</button>
        <button
          v-if="canHide"
          class="btn secondary"
          type="button"
          @click="hidePage"
        >
          {{ confirmHide ? 'Confirm hide this page' : 'Hide this page' }}
        </button>
        <button v-if="doodlePhase === 'awards-vote' || doodlePhase === 'awards-results'" class="btn secondary" type="button" @click="emit('command', { type: 'game.doodle-skip-awards' })">Skip awards</button>
      </template>
      <label v-if="game.questionId && ['reveal', 'leaderboard', 'complete', 'author-reveal', 'round-score', 'truth', 'evidence', 'scoring'].includes(game.phase)">
        Flag this question or prompt
        <select v-model="flagReason" class="field">
          <option value="incorrect-answer">Incorrect answer</option>
          <option value="wrong-difficulty">Wrong difficulty</option>
          <option value="ambiguous-question">Ambiguous question</option>
          <option value="outdated-question">Outdated question</option>
          <option value="not-funny">Not funny</option>
          <option value="inappropriate-content">Inappropriate content</option>
          <option value="repetitive-prompt">Repetitive prompt</option>
          <option value="other">Other</option>
        </select>
        <button class="btn secondary" type="button" @click="emit('command', { type: 'content.flag', contentId: game.questionId, reason: flagReason })">
          Send flag for review
        </button>
      </label>
    </template>
    <h3>Players</h3>
    <PlayerList :players="state.players" manage @kick="emit('kick', $event)" @transfer="emit('transfer', $event)" />
    <button v-if="running" class="btn danger" type="button" @click="emit('abort')">End game</button>
  </SheetOverlay>
</template>

<style scoped>
.pair { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
label { display: grid; gap: 4px; }
input[type='range'] { min-height: 44px; }
</style>

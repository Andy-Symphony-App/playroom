<script setup lang="ts">
import type { PlayerGameplayView, PublicSessionState } from '@playroom/shared';
import { computed } from 'vue';
import { useActionLock } from '../composables/useActionLock';
import { useCountdown } from '../composables/useCountdown';
import ScreenLayout from './controller/ScreenLayout.vue';
import TimerBadge from './controller/TimerBadge.vue';

const props = defineProps<{
  state: PublicSessionState;
  view: PlayerGameplayView | null;
  playerId: string | null;
  error: string | null;
}>();

const emit = defineEmits<{
  buzz: [questionId: string];
  answer: [questionId: string, choice: string];
}>();

const game = computed(() => props.state.gameplay);
const seconds = useCountdown(() => game.value);
const activeName = computed(
  () => props.state.players.find((player) => player.id === game.value?.activePlayerId)?.displayName ?? 'Another player',
);
const stealOpen = computed(
  () =>
    game.value?.mode === 'multiplayer' &&
    game.value?.lastOutcome === 'incorrect' &&
    (game.value.phase === 'buzzers-open' || game.value.phase === 'buzzer-reopen'),
);
const stats = computed(() => props.view?.stats ?? game.value?.soloPerformance ?? null);
const intro = computed(() => ['intro', 'howto', 'countdown', 'question-intro'].includes(game.value?.phase ?? ''));
const canBuzz = computed(() => Boolean(!intro.value && props.view?.canBuzz && game.value?.questionId));
const canAnswer = computed(() => Boolean(!intro.value && !canBuzz.value && props.view?.canAnswer && game.value?.questionId));
const lock = useActionLock(
  () => `${game.value?.questionId}:${game.value?.phase}:${props.view?.canBuzz}:${props.view?.canAnswer}`,
  () => props.error,
);

function answer(choice: string) {
  lock.run(() => emit('answer', game.value!.questionId!, choice));
}
</script>

<template>
  <ScreenLayout v-if="game" class="player-game">
    <header class="hud">
      <span>Score {{ view?.score ?? game.scores[playerId ?? ''] ?? 0 }}</span>
      <span>Q {{ game.questionNumber }}/{{ game.questionCount }}</span>
      <TimerBadge :seconds="seconds" :paused="game.paused" />
    </header>

    <div v-if="intro" class="ctl-card ctl-center grow">
      <h2>{{ game.phase === 'howto' ? 'How to play' : 'Get ready' }}</h2>
      <p>Watch the television. Your buzzer opens after the countdown.</p>
    </div>

    <button v-else-if="canBuzz" class="buzzer grow" type="button" @click="emit('buzz', game.questionId!)">Buzz</button>

    <div v-else-if="canAnswer" class="ctl-card grow">
      <h2>Your answer</h2>
      <p v-if="view?.prompt" class="prompt">{{ view.prompt }}</p>
    </div>

    <div v-else-if="game.phase === 'complete'" class="ctl-card ctl-center grow">
      <h2>{{ game.mode === 'solo' ? 'Your performance' : `Final score ${view?.score ?? 0}` }}</h2>
      <template v-if="game.mode === 'solo' && stats">
        <p class="big-score">{{ view?.score ?? 0 }}</p>
        <p>{{ stats.correct }} correct · {{ stats.incorrect }} incorrect · {{ stats.unanswered }} unanswered</p>
        <p>Accuracy {{ Math.round(stats.accuracy * 100) }}%</p>
        <p>Average buzz {{ stats.averageReactionMs == null ? '—' : `${stats.averageReactionMs} ms` }}</p>
      </template>
      <p v-else-if="game.mode !== 'solo'">Look at the television for the winner.</p>
    </div>

    <div
      v-else
      class="ctl-card ctl-center grow"
      :class="{
        correct: view?.feedback === 'correct',
        wrong: view?.feedback === 'incorrect' || view?.feedback === 'timeout' || view?.lockedOut,
      }"
    >
      <h2 v-if="view?.feedback === 'correct'">Correct</h2>
      <h2 v-else-if="view?.feedback === 'incorrect'">Incorrect</h2>
      <h2 v-else-if="view?.feedback === 'timeout'">Time is up</h2>
      <h2 v-else-if="view?.lockedOut">Locked out</h2>
      <h2 v-else-if="game.phase === 'player-locked' && game.activePlayerId === playerId">Buzz accepted</h2>
      <h2 v-else-if="game.activePlayerId && game.activePlayerId !== playerId">{{ activeName }} is answering</h2>
      <h2 v-else-if="game.phase === 'answering' && game.activePlayerId === playerId">Answer submitted</h2>
      <h2 v-else-if="stealOpen">Steal chance</h2>
      <h2 v-else-if="game.phase === 'buzzers-open'">Buzz now</h2>
      <h2 v-else-if="game.phase === 'leaderboard'">Leaderboard</h2>
      <h2 v-else-if="game.phase === 'reveal'">Answer revealed</h2>
      <h2 v-else>Watch the television</h2>
      <p v-if="game.phase === 'reveal' && game.revealedAnswer" class="prompt">Answer: {{ game.revealedAnswer }}</p>
      <p v-if="game.phase === 'reveal' && game.revealedExplanation">{{ game.revealedExplanation }}</p>
      <p v-if="game.paused">The host paused the game.</p>
    </div>

    <template v-if="canAnswer || $slots.footer || error" #actions>
      <p v-if="error" class="ctl-error" role="alert">{{ error }}</p>
      <div v-if="canAnswer" class="answers">
        <button v-for="(choice, index) in view?.choices" :key="choice" class="btn answer" type="button" :disabled="lock.locked()" @click="answer(choice)">
          <em>{{ String.fromCharCode(65 + index) }}</em>
          {{ choice }}
        </button>
      </div>
      <slot name="footer" />
    </template>
  </ScreenLayout>
</template>

<style scoped>
.hud { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-weight: 700; color: var(--ctl-muted); }
.buzzer {
  min-height: 140px;
  border: 0;
  border-radius: 32px;
  background: var(--shake-yellow);
  color: #19122e;
  font-size: clamp(40px, 14vw, 84px);
  font-weight: 800;
  box-shadow: inset 0 -10px 0 rgba(0, 0, 0, 0.16);
}
.buzzer:active { transform: scale(0.98); }
.correct { outline: 3px solid var(--shake-mint); outline-offset: -3px; }
.wrong { outline: 3px solid var(--shake-pink); outline-offset: -3px; }
.prompt { font-size: 1.15rem; line-height: 1.35; }
.big-score { font-size: 3.5rem; font-weight: 800; color: var(--shake-yellow); line-height: 1; }
.answers { display: grid; gap: 8px; }
.ctl .answers .btn.answer {
  min-height: 52px;
  padding: 6px 14px;
  border-radius: 16px;
  display: flex;
  gap: 10px;
  align-items: center;
  text-align: left;
  line-height: 1.2;
  background: var(--shake-violet);
  color: white;
}
.answer em { font-style: normal; color: var(--shake-yellow); }

@media (orientation: landscape) and (max-height: 540px) {
  .answers { grid-template-columns: 1fr 1fr; }
}
</style>

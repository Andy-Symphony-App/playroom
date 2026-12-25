<script setup lang="ts">
import type { PublicSessionState } from '@playroom/shared';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import AvatarMark from './AvatarMark.vue';
import RankBoard from './RankBoard.vue';
import ShakeItMark from './ShakeItMark.vue';
import { playCue, unlockAudio } from '../lib/audio';

const props = defineProps<{
  state: PublicSessionState;
}>();

const now = ref(Date.now());
const windowMs = ref<number | null>(null);
let timer: number | undefined;

const game = computed(() => props.state.gameplay);
const players = computed(() => props.state.players);
const activePlayer = computed(() => players.value.find((player) => player.id === game.value?.activePlayerId) ?? null);
const remaining = computed(() => {
  if (!game.value) {
    return null;
  }
  if (game.value.paused) {
    return game.value.remainingMs;
  }
  if (game.value.deadlineAt) {
    return Math.max(0, game.value.deadlineAt - now.value);
  }
  return game.value.remainingMs;
});
const remainingSeconds = computed(() => (remaining.value === null ? null : Math.ceil(remaining.value / 1000)));
const progress = computed(() => {
  if (remaining.value === null || !windowMs.value) {
    return 0;
  }
  return Math.max(0, Math.min(1, remaining.value / windowMs.value));
});
const pointsCorrect = computed(() => Number(props.state.gameConfig?.pointsCorrect ?? 100));
const stealEnabled = computed(() => String(props.state.gameConfig?.stealOnIncorrect ?? 'yes') === 'yes');
const stealOpen = computed(
  () =>
    Boolean(game.value) &&
    game.value?.mode === 'multiplayer' &&
    stealEnabled.value &&
    game.value?.lastOutcome === 'incorrect' &&
    (game.value.phase === 'buzzers-open' || game.value.phase === 'buzzer-reopen'),
);
const solo = computed(() => game.value?.mode === 'solo');
const performance = computed(() => game.value?.soloPerformance ?? null);

watch(
  () => [game.value?.phase, game.value?.questionId, game.value?.deadlineAt, game.value?.paused] as const,
  () => {
    if (!game.value || game.value.paused) {
      return;
    }
    const next = remaining.value;
    if (next !== null && (windowMs.value === null || next > windowMs.value + 250)) {
      windowMs.value = next;
    }
  },
);

watch(
  () => game.value?.audioCue?.id,
  () => {
    playCue(game.value?.audioCue ?? null, game.value?.audioVolume ?? 0.8, game.value?.audioMuted ?? false);
  },
);

onMounted(() => {
  void unlockAudio();
  timer = window.setInterval(() => {
    now.value = Date.now();
  }, 200);
});

onUnmounted(() => {
  if (timer) {
    window.clearInterval(timer);
  }
});
</script>

<template>
  <section v-if="game" class="shake" :class="{ crowded: players.length > 6, solo }">
    <div v-if="game.phase === 'intro'" class="hero intro">
      <ShakeItMark />
      <p class="eyebrow">Shake It!</p>
      <h1 class="display">{{ solo ? 'Solo run' : 'Game on' }}</h1>
      <p class="lede">{{ solo ? 'One player. One phone. Beat your best.' : 'Buzz first. Answer fast. Steal if you can.' }}</p>
    </div>

    <div v-else-if="game.phase === 'howto'" class="hero howto">
      <p class="eyebrow">How to play</p>
      <h1 class="display">Watch. Buzz. Answer.</h1>
      <ol>
        <li>Read the question on this screen.</li>
        <li>Hit the buzzer on your phone.</li>
        <li>Choose the answer before time runs out.</li>
        <li v-if="!solo">A miss can reopen the buzzers for everyone else.</li>
        <li v-else>There is no steal. Your score is your performance.</li>
      </ol>
    </div>

    <div v-else-if="game.phase === 'countdown'" class="hero">
      <p class="eyebrow">{{ solo ? 'Solo' : 'Multiplayer' }}</p>
      <p class="count display">{{ remainingSeconds ?? '•' }}</p>
      <h1 class="display">Get ready</h1>
      <div class="intro-players">
        <article v-for="player in players" :key="player.id">
          <AvatarMark
            :avatar="player.avatar"
            :colour="player.colour"
            :size="players.length > 8 ? 64 : 96"
            :host="player.isHost"
            :disconnected="!player.connected"
          />
          <strong>{{ player.displayName }}</strong>
        </article>
      </div>
    </div>

    <div v-else-if="game.phase === 'complete' && solo && performance" class="hero performance">
      <p class="eyebrow">Solo performance</p>
      <h1 class="display">{{ players[0]?.displayName ?? 'Player' }}</h1>
      <p class="scoreline display">{{ performance.score }}</p>
      <dl>
        <div><dt>Correct</dt><dd>{{ performance.correct }}</dd></div>
        <div><dt>Incorrect</dt><dd>{{ performance.incorrect }}</dd></div>
        <div><dt>Unanswered</dt><dd>{{ performance.unanswered }}</dd></div>
        <div><dt>Accuracy</dt><dd>{{ Math.round(performance.accuracy * 100) }}%</dd></div>
        <div><dt>Average buzz</dt><dd>{{ performance.averageReactionMs === null ? '—' : `${performance.averageReactionMs} ms` }}</dd></div>
        <div>
          <dt>Personal best</dt>
          <dd>
            {{ performance.personalBest ? performance.personalBest.score : performance.score }}
            <span v-if="performance.personalBest?.isNewBest">New best</span>
          </dd>
        </div>
      </dl>
      <p class="lede">Start a rematch from the host phone.</p>
    </div>

    <RankBoard
      v-else-if="game.phase === 'leaderboard' || game.phase === 'complete'"
      :players="players"
      :rankings="game.rankings ?? []"
      :celebrate="game.phase === 'complete'"
      theme="shake"
    />

    <div v-else-if="game.phase === 'aborted'" class="hero">
      <h1 class="display">Game stopped</h1>
      <p class="lede">This round of Shake It! has ended.</p>
    </div>

    <div v-else class="play">
      <header class="meta">
        <span>Question {{ game.questionNumber }} / {{ game.questionCount }}</span>
        <span>{{ game.category }} · {{ game.difficulty }}</span>
        <span v-if="game.paused" class="paused">Paused</span>
        <span v-else-if="remainingSeconds !== null" class="timer-readout">{{ remainingSeconds }}s</span>
      </header>
      <div v-if="remaining !== null" class="timer" aria-hidden="true">
        <span :style="{ width: `${progress * 100}%` }" />
      </div>
      <p v-if="game.phase === 'question-intro'" class="announce">Question {{ game.questionNumber }}</p>
      <h1 class="prompt" :class="{ long: (game.prompt?.length ?? 0) > 90 }">{{ game.prompt }}</h1>
      <div v-if="game.choices.length" class="choices" :class="{ bool: game.format === 'boolean' }">
        <article
          v-for="(choice, index) in game.choices"
          :key="choice"
          :class="{
            correct: game.revealedAnswer === choice,
            locked: Boolean(game.revealedAnswer) && game.revealedAnswer !== choice,
          }"
        >
          <em>{{ String.fromCharCode(65 + index) }}</em>
          <span>{{ choice }}</span>
        </article>
      </div>

      <p v-if="stealOpen" class="announce steal">Steal. Buzzers are open again</p>
      <p v-else-if="game.phase === 'buzzers-open'" class="announce open">Buzzers open</p>
      <p v-else-if="game.phase === 'answering' && activePlayer" class="announce buzz">
        <AvatarMark :avatar="activePlayer.avatar" :colour="activePlayer.colour" :size="48" :host="activePlayer.isHost" active />
        {{ activePlayer.displayName }} is answering
      </p>
      <p v-else-if="activePlayer && !game.revealedAnswer" class="announce buzz">
        <AvatarMark :avatar="activePlayer.avatar" :colour="activePlayer.colour" :size="48" :host="activePlayer.isHost" active />
        {{ activePlayer.displayName }} buzzed first
      </p>

      <div v-if="game.revealedAnswer" class="reveal-card" :class="game.lastOutcome ?? 'reveal'">
        <p v-if="game.lastOutcome === 'correct'" class="announce">
          <AvatarMark
            v-if="activePlayer"
            :avatar="activePlayer.avatar"
            :colour="activePlayer.colour"
            :size="48"
            :host="activePlayer.isHost"
            winner
          />
          Correct · {{ activePlayer?.displayName ?? 'Player' }} · +{{ pointsCorrect }}
        </p>
        <p v-else-if="game.lastOutcome === 'incorrect'" class="announce">
          <AvatarMark
            v-if="activePlayer"
            :avatar="activePlayer.avatar"
            :colour="activePlayer.colour"
            :size="48"
            :host="activePlayer.isHost"
          />
          Incorrect · {{ activePlayer?.displayName ?? 'Player' }}
        </p>
        <p v-else-if="game.lastOutcome === 'timeout'" class="announce">Time is up</p>
        <p v-else-if="game.lastOutcome === 'nobody'" class="announce">No buzz</p>
        <p v-else-if="game.lastOutcome === 'skipped'" class="announce">Question skipped</p>
        <p class="answer">Answer: {{ game.revealedAnswer }}</p>
        <p v-if="game.revealedExplanation" class="lede">{{ game.revealedExplanation }}</p>
      </div>

      <div class="scores">
        <article
          v-for="player in players"
          :key="player.id"
          :class="{
            active: player.id === game.activePlayerId,
            locked: game.lockedOutPlayerIds.includes(player.id),
          }"
        >
          <AvatarMark
            :avatar="player.avatar"
            :colour="player.colour"
            :size="players.length > 8 ? 36 : 48"
            :host="player.isHost"
            :active="player.id === game.activePlayerId"
            :disconnected="!player.connected"
          />
          <strong>{{ player.displayName }}</strong>
          <span>{{ game.scores[player.id] ?? 0 }}</span>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.shake {
  display: grid;
  min-height: calc(100dvh - 48px);
  color: var(--shake-ink);
}

.hero,
.play {
  display: grid;
  align-content: center;
  gap: 18px;
}

.hero {
  justify-items: center;
  text-align: center;
}

.eyebrow,
.lede,
.announce,
.meta {
  margin: 0;
}

.eyebrow {
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--shake-yellow);
  font-size: clamp(18px, 1.6vw, 28px);
}

.count,
.scoreline {
  margin: 0;
  font-size: clamp(120px, 18vw, 320px);
  line-height: 0.8;
  color: var(--shake-yellow);
}

h1,
.prompt {
  font-size: clamp(42px, 5.4vw, 112px);
  line-height: 1.02;
  margin: 0;
}

.prompt.long {
  font-size: clamp(30px, 3.4vw, 56px);
}

.lede,
.announce {
  font-size: clamp(24px, 2.4vw, 40px);
}

.howto ol {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 12px;
  font-size: clamp(24px, 2.2vw, 36px);
}

.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  font-size: clamp(20px, 1.8vw, 30px);
  color: var(--shake-muted);
}

.timer-readout,
.paused {
  color: var(--shake-yellow);
  font-weight: 700;
}

.timer {
  height: 16px;
  border-radius: 999px;
  background: rgba(247, 243, 255, 0.12);
  overflow: hidden;
}

.timer span {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--shake-yellow), var(--shake-mint));
}

.choices {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.choices article,
.scores article,
.intro-players article,
.reveal-card,
.performance dl div {
  background: rgba(25, 18, 46, 0.72);
  border: 2px solid rgba(121, 75, 250, 0.45);
  border-radius: 24px;
  padding: 18px 20px;
}

.choices article {
  font-size: clamp(24px, 2.4vw, 40px);
  min-height: 88px;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 16px;
  align-items: center;
}

.choices em {
  font-style: normal;
  color: var(--shake-yellow);
  font-weight: 800;
}

.correct {
  outline: 4px solid var(--shake-mint);
  background: rgba(32, 217, 194, 0.16);
}

.locked {
  opacity: 0.55;
}

.announce.open,
.announce.buzz,
.announce.steal {
  color: var(--shake-yellow);
}

.announce.buzz,
.reveal-card .announce {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.reveal-card.correct {
  outline: 4px solid var(--shake-mint);
}

.reveal-card.incorrect,
.reveal-card.timeout {
  outline: 4px solid var(--shake-pink);
}

.answer {
  margin: 8px 0 0;
  font-size: clamp(28px, 3vw, 48px);
}

.scores,
.intro-players,
.performance dl {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
  width: 100%;
}

.scores article,
.intro-players article {
  width: min(220px, 100%);
}

.performance dl div {
  min-width: 140px;
  flex: 1 1 140px;
}

.scores article,
.intro-players article {
  display: grid;
  justify-items: center;
  gap: 6px;
  text-align: center;
}

.scores strong,
.intro-players strong {
  max-width: 16ch;
  overflow-wrap: anywhere;
}

.scores strong { white-space: nowrap; }
.shake :deep(.board) { min-height: 0; justify-items: center; text-align: center; }
.shake :deep(.board .step) { min-width: 14vw; }
.scores span {
  font-size: clamp(22px, 2vw, 32px);
  color: var(--shake-yellow);
}

.scores .active {
  outline: 3px solid var(--shake-yellow);
}

.scores .locked {
  opacity: 0.45;
}

.performance dl {
  margin: 0;
}

.performance dt {
  color: var(--shake-muted);
}

.performance dd {
  margin: 6px 0 0;
  font-size: clamp(28px, 3vw, 44px);
}

.crowded .scores article {
  width: min(160px, 100%);
}

.intro :deep(.mark) {
  color: var(--shake-yellow);
  animation: pulse 1.4s ease-in-out infinite;
}

@keyframes pulse {
  50% {
    transform: scale(1.04);
  }
}

@media (min-width: 3000px) {
  .choices article {
    min-height: 160px;
    font-size: 48px;
  }

  .prompt {
    font-size: 96px;
  }

  .count,
  .scoreline {
    font-size: 360px;
  }
}

@media (max-width: 900px) {
  .choices {
    grid-template-columns: 1fr 1fr;
  }
}

/* Sofa-distance scores, sized so a full question still fits a 720p television. */
.shake { min-height: 0; height: 100%; align-content: center; }
.hero, .play { min-height: 0; gap: min(18px, 2vh); }
.scores { display: flex; flex-wrap: wrap; justify-content: center; gap: 1vw; }
.scores article {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: min(12px, 1.4vh) 1.4vw;
  font-size: min(2.2vw, 3.8vh);
}
.scores span { font-size: min(3.2vw, 5.6vh); font-weight: 800; color: var(--shake-yellow); }
.crowded .scores article { width: auto; gap: 8px; font-size: min(1.4vw, 2.6vh); }
.crowded .scores span { font-size: min(2vw, 3.6vh); }
h1, .prompt { font-size: min(5vw, 9vh); }
.prompt.long { font-size: min(3.2vw, 6vh); }
.choices { gap: min(16px, 1.6vh); }
.choices article { min-height: 0; padding: min(18px, 2vh) 20px; font-size: min(2.4vw, 4.2vh); }
.reveal-card { padding: min(18px, 1.6vh) 20px; animation: pop 0.35s ease-out; }
@keyframes pop { from { transform: scale(0.94); opacity: 0; } }

@media (prefers-reduced-motion: reduce) {
  .intro :deep(.mark) {
    animation: none;
  }
}
</style>

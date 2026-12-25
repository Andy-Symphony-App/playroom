<script setup lang="ts">
import type { PublicSessionState } from '@playroom/shared';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import AvatarMark from './AvatarMark.vue';
import RankBoard from './RankBoard.vue';
import WordMischiefMark from './WordMischiefMark.vue';
import { playCue } from '../lib/audio';

const props = defineProps<{
  state: PublicSessionState;
}>();

const now = ref(Date.now());
const lastPhase = ref('intro');
let timer: number | undefined;
const game = computed(() => props.state.gameplay);
const players = computed(() => props.state.players);
const displayPhase = computed(() => (game.value?.paused ? lastPhase.value : game.value?.phase ?? 'intro'));
const remainingSeconds = computed(() => {
  if (!game.value) {
    return null;
  }
  if (game.value.paused) {
    return game.value.remainingMs === null ? null : Math.ceil(game.value.remainingMs / 1000);
  }
  if (game.value.deadlineAt) {
    return Math.max(0, Math.ceil((game.value.deadlineAt - now.value) / 1000));
  }
  return game.value.remainingMs === null ? null : Math.ceil(game.value.remainingMs / 1000);
});
const currentSubmission = computed(() => {
  const submissions = game.value?.submissions ?? [];
  const index = game.value?.currentSubmissionIndex ?? 0;
  return submissions[index] ?? submissions[submissions.length - 1] ?? null;
});
const submittedCount = computed(() => game.value?.submittedPlayerIds?.length ?? 0);
const votedCount = computed(() => game.value?.votedPlayerIds?.length ?? 0);
const winners = computed(() =>
  (game.value?.roundWinnerIds ?? []).map(
    (id) => players.value.find((player) => player.id === id)?.displayName ?? 'Player',
  ),
);
const longSubmission = computed(() => (currentSubmission.value?.text.length ?? 0) > 90);
const total = computed(() => game.value?.submissionCount ?? submittedCount.value);
const position = computed(() => (game.value?.currentSubmissionIndex ?? 0) + 1);
const hostName = computed(() => players.value.find((player) => player.isHost)?.displayName ?? 'The host');
const manual = computed(() => game.value?.progression === 'manual');
const crowded = computed(() => (game.value?.submissions?.length ?? 0) > 6);
const roundHeading = computed(() => {
  const count = game.value?.submissions?.length ?? 0;
  if (count === 0) return 'No messages this time';
  if (game.value?.mode === 'solo') return count === 1 ? 'Your message' : 'Your messages';
  if (count === 1) return 'Only one message this round';
  return 'No clear favourite';
});
const creativeComplete = computed(() => game.value?.phase === 'complete' && game.value.competitive !== true);
const winningSubmissions = computed(() =>
  (game.value?.submissions ?? []).filter(
    (submission) => submission.authorId && game.value?.roundWinnerIds?.includes(submission.authorId),
  ),
);

watch(
  () => game.value?.phase,
  (phase) => {
    if (phase && phase !== 'paused') {
      lastPhase.value = phase;
    }
  },
  { immediate: true },
);

watch(
  () => game.value?.audioCue?.id,
  () => {
    playCue(game.value?.audioCue ?? null, game.value?.audioVolume ?? 0.8, game.value?.audioMuted ?? false);
  },
);

onMounted(() => {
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
  <section v-if="game" class="scrapbook" :class="{ crowded }">
    <p v-if="game.paused" class="paused">Paused</p>
    <div v-if="displayPhase === 'intro'" class="hero">
      <WordMischiefMark />
      <p class="eyebrow">A Playroom party game</p>
      <h1>Word Mischief</h1>
      <p class="lede">Private words. Ridiculous prompts. Anonymous reveals.</p>
    </div>
    <div v-else-if="displayPhase === 'howto'" class="hero">
      <p class="eyebrow">How to play</p>
      <h1>Build a message</h1>
      <p class="lede howto-lede">Everyone gets the same prompt and their own secret words.</p>
      <ol class="howto-steps">
        <li><strong>Read</strong><span>the prompt on the television</span></li>
        <li><strong>Write</strong><span>drag your private word tiles onto your phone to build a reply</span></li>
        <li><strong>Vote</strong><span>watch each anonymous message, then pick your favourite</span></li>
      </ol>
    </div>
    <div v-else-if="displayPhase === 'round-intro'" class="hero">
      <p class="eyebrow">Round {{ game.roundNumber }} of {{ game.roundCount }}</p>
      <h1>New mischief</h1>
    </div>
    <div v-else-if="displayPhase === 'prompt'" class="hero">
      <p class="eyebrow">The prompt</p>
      <h1 class="prompt">{{ game.prompt }}</h1>
    </div>
    <div v-else-if="displayPhase === 'writing' || displayPhase === 'submission-lock'" class="hero">
      <p class="eyebrow">{{ displayPhase === 'writing' ? 'Writing' : 'Locking submissions' }}</p>
      <h1 class="prompt card">{{ game.prompt }}</h1>
      <div class="status-row">
        <p class="timer">{{ remainingSeconds ?? '•' }}</p>
        <p class="lede">{{ submittedCount }} of {{ players.length }} messages in</p>
      </div>
      <div class="progress" :class="{ crowded: players.length > 6 }">
        <article v-for="player in players" :key="player.id" :class="{ ready: game.submittedPlayerIds?.includes(player.id) }">
          <AvatarMark :avatar="player.avatar" :colour="player.colour" :size="players.length > 8 ? 40 : 72" :host="player.isHost" :disconnected="!player.connected" />
          <strong>{{ player.displayName }}</strong>
          <span>{{ game.submittedPlayerIds?.includes(player.id) ? 'Ready' : 'Writing' }}</span>
        </article>
      </div>
    </div>
    <div v-else-if="displayPhase === 'reveal'" class="hero reveal">
      <p class="eyebrow">Anonymous message {{ position }} of {{ total }}</p>
      <p class="reveal-prompt">{{ game.prompt }}</p>
      <article :key="currentSubmission?.id" class="message-card">
        <h1 class="submission" :class="{ long: longSubmission }">{{ currentSubmission?.text ?? 'No submission' }}</h1>
      </article>
      <div class="dots" aria-hidden="true">
        <span v-for="index in total" :key="index" :class="{ on: index <= position }" />
      </div>
      <p v-if="manual" class="lede">{{ hostName }} moves on from their phone</p>
    </div>
    <div v-else-if="displayPhase === 'voting'" class="hero">
      <p class="eyebrow">Voting · {{ game.prompt }}</p>
      <h1>Choose a favourite</h1>
      <p class="lede">Vote on your phone · {{ votedCount }} votes in</p>
      <div class="stack">
        <article v-for="submission in game.submissions ?? []" :key="submission.id">
          <p>{{ submission.text }}</p>
        </article>
      </div>
    </div>
    <div v-else-if="displayPhase === 'author-reveal' || displayPhase === 'round-score'" class="hero">
      <p class="eyebrow">Round {{ game.roundNumber }} of {{ game.roundCount }} · {{ game.competitive ? 'Authors and scores' : 'The messages' }}</p>
      <h1 v-if="winners.length">{{ winners.join(' and ') }} {{ winners.length > 1 ? 'share the round' : 'wins the round' }}</h1>
      <h1 v-else>{{ roundHeading }}</h1>
      <p v-if="!winners.length" class="reveal-prompt">{{ game.prompt }}</p>
      <div class="stack">
        <article v-for="submission in game.submissions ?? []" :key="submission.id">
          <p>{{ submission.text }}</p>
          <strong>{{ submission.authorName }}</strong>
          <span v-if="submission.votes !== null">{{ submission.votes }} votes · {{ submission.points }} points</span>
        </article>
      </div>
    </div>
    <div v-else-if="creativeComplete" class="hero">
      <p class="eyebrow">{{ game.mode === 'solo' ? 'Solo mischief' : 'Creative play' }}</p>
      <h1>Messages complete</h1>
      <p>This game was played without competitive scoring.</p>
      <div class="stack">
        <article v-for="submission in game.submissions ?? []" :key="submission.id">
          <p>{{ submission.text }}</p>
          <strong>{{ submission.authorName }}</strong>
        </article>
      </div>
    </div>
    <div v-else-if="displayPhase === 'leaderboard' || displayPhase === 'complete'" class="results">
      <div v-if="winningSubmissions.length" class="winning-card">
        <p class="eyebrow">
          {{ winningSubmissions.length > 1 ? 'Joint round winners' : displayPhase === 'complete' && (game.roundCount ?? 1) > 1 ? 'Top message in the final round' : 'Winning message' }}
        </p>
        <h1 v-if="winningSubmissions.length === 1" class="submission">{{ winningSubmissions[0]?.text }}</h1>
        <p v-if="winningSubmissions.length === 1">{{ winningSubmissions[0]?.authorName }}</p>
        <p v-else>{{ winningSubmissions.map((entry) => entry.authorName).join(' · ') }}</p>
      </div>
      <RankBoard
        :players="players"
        :rankings="game.rankings ?? []"
        :celebrate="displayPhase === 'complete'"
        theme="mischief"
      />
    </div>
    <div v-else-if="displayPhase === 'aborted'" class="hero">
      <h1>Game stopped</h1>
    </div>
    <div v-else class="hero">
      <h1>Word Mischief</h1>
    </div>
  </section>
</template>

<style scoped>
.scrapbook {
  position: relative;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  display: grid;
  align-content: center;
  justify-items: stretch;
  padding: 4vh 4vw;
  background:
    radial-gradient(circle at 20% 10%, rgba(226, 184, 74, 0.28), transparent 32%),
    radial-gradient(rgba(43, 42, 40, 0.08) 1px, transparent 1px) 0 0 / 14px 14px,
    #f3e6cc;
  color: #2b2a28;
  font-family: Georgia, 'Times New Roman', serif;
}
.hero {
  display: grid;
  gap: 2.2vh;
  justify-items: center;
  text-align: center;
  animation: page 0.4s ease-out;
}
@keyframes page { from { opacity: 0; transform: translateY(18px) rotate(0.6deg); } }
p { margin: 0; }
.eyebrow {
  letter-spacing: 0.14em;
  text-transform: uppercase;
  font-weight: 700;
  font-size: min(2vw, 3.4vh);
  color: #8c2323;
}
h1 {
  margin: 0;
  font-size: min(7vw, 12vh);
  line-height: 1.02;
  overflow-wrap: anywhere;
}
.lede, ol { font-size: min(2.6vw, 4.6vh); }
ol { margin: 0; }
.howto-lede { max-width: 28ch; color: #5a5348; font-style: italic; }
.howto-steps {
  list-style: none;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 2.4vw;
  width: min(92vw, 1500px);
  counter-reset: step;
  text-align: center;
}
.howto-steps li {
  counter-increment: step;
  display: grid;
  align-content: start;
  justify-items: center;
  gap: 1.2vh;
  padding: 4.6vh 1.8vw 3vh;
  background: #fffdf6;
  border: 2px solid #b9ad94;
  box-shadow: 8px 10px 0 rgba(43, 42, 40, 0.18);
  line-height: 1.25;
  font-size: min(2.2vw, 3.8vh);
  position: relative;
}
.howto-steps li:nth-child(odd) { rotate: -0.7deg; }
.howto-steps li:nth-child(even) { rotate: 0.6deg; }
.howto-steps li::before {
  content: counter(step);
  position: absolute;
  top: 0;
  left: 50%;
  translate: -50% -50%;
  display: grid;
  place-items: center;
  width: 1.9em;
  aspect-ratio: 1;
  border-radius: 50%;
  background: #8c2323;
  color: #fff8ea;
  font-family: Impact, sans-serif;
  font-size: min(2.6vw, 4.4vh);
}
.howto-steps strong {
  font-size: min(3.4vw, 6vh);
  line-height: 1;
  color: #8c2323;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.howto-steps span { max-width: 18ch; }
@media (max-aspect-ratio: 1/1) {
  .howto-steps { grid-template-columns: 1fr; }
}
.prompt { max-width: 24ch; font-size: min(5vw, 9vh); }
.card, .message-card {
  background: #fffdf6;
  border: 2px solid #b9ad94;
  box-shadow: 10px 12px 0 rgba(43, 42, 40, 0.2);
  padding: 3vh 3vw;
}
.card { rotate: -0.8deg; min-height: 22vh; display: grid; place-items: center; }
.status-row { display: flex; align-items: center; gap: 3vw; }
.timer {
  display: grid;
  place-items: center;
  width: min(11vw, 18vh);
  aspect-ratio: 1;
  border-radius: 50%;
  border: 6px solid #8c2323;
  font-family: Impact, sans-serif;
  font-size: min(5vw, 8.5vh);
  background: #fff8ea;
}
.progress, .stack {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1.4vw;
  width: 100%;
}
.progress article, .stack article {
  background: #fff8ea;
  border: 2px solid #2b2a28;
  border-radius: 6px;
  padding: 1.6vh 1.4vw;
  box-shadow: 4px 5px 0 rgba(43, 42, 40, 0.18);
}
.progress article {
  display: grid;
  justify-items: center;
  gap: 0.6vh;
  min-width: 14vw;
  font-size: min(2.2vw, 3.8vh);
}
.progress article.ready { background: #ffe9a8; border-color: #8c2323; }
.progress.crowded article { min-width: 12vw; font-size: min(1.4vw, 2.4vh); }
.reveal-prompt { font-size: min(2.8vw, 5vh); font-style: italic; max-width: 40ch; }
.message-card {
  width: min(88vw, 1500px);
  min-height: 34vh;
  display: grid;
  place-items: center;
  rotate: 0.6deg;
  animation: slap 0.45s cubic-bezier(0.2, 1.4, 0.4, 1);
}
@keyframes slap { from { opacity: 0; transform: scale(1.18) rotate(-3deg); } }
.submission { font-size: min(6vw, 10vh); }
.submission.long { font-size: min(3.8vw, 6.4vh); }
.dots { display: flex; gap: 12px; }
.dots span { width: 2vh; height: 2vh; border-radius: 50%; border: 2px solid #2b2a28; }
.dots span.on { background: #8c2323; border-color: #8c2323; }
.stack article {
  flex: 0 1 26vw;
  display: grid;
  align-content: center;
  gap: 0.8vh;
  font-size: min(2.2vw, 3.8vh);
  overflow-wrap: anywhere;
}
.stack article strong { color: #8c2323; }
.stack article span { font-size: 0.75em; }
.crowded .stack { gap: 0.8vw; }
.crowded .stack article { flex-basis: 21vw; font-size: min(1.3vw, 2.3vh); padding: 0.8vh 0.8vw; }
.crowded .hero { gap: 1.2vh; }
.crowded .hero h1 { font-size: min(3.6vw, 6vh); }
.results { display: grid; gap: 1.4vh; justify-items: center; min-height: 0; width: 100%; }
.winning-card {
  width: min(88vw, 1200px);
  background: #fff8ea;
  border: 2px solid #2b2a28;
  box-shadow: 4px 5px 0 rgba(43, 42, 40, 0.18);
  padding: 1.2vh 2vw;
  text-align: center;
}
.winning-card .submission { font-size: min(3.6vw, 6vh); }
.scrapbook :deep(.board) { min-height: 0; gap: 2vh; justify-items: center; text-align: center; }
.scrapbook :deep(.board h1) { font-size: min(6vw, 10vh); }
.results :deep(.board h1) { font-size: min(4.4vw, 7vh); }
.paused {
  position: absolute;
  top: 2vh;
  right: 2vw;
  background: #8c2323;
  color: white;
  font-size: min(2.4vw, 4vh);
  padding: 8px 20px;
  z-index: 1;
}
</style>

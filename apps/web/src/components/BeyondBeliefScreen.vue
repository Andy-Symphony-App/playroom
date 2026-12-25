<script setup lang="ts">
import type { PublicSessionState } from '@playroom/shared';
import { computed, watch } from 'vue';
import { useCountdown } from '../composables/useCountdown';
import { playCue } from '../lib/audio';
import { beliefInstruction, beliefPhases } from '../lib/belief';
import BeyondBeliefArt from './BeyondBeliefArt.vue';

const props = defineProps<{ state: PublicSessionState }>();
const game = computed(() => props.state.gameplay);
const belief = computed(() => game.value?.belief);
const phase = computed(() => game.value?.phase ?? '');
const copy = computed(() => beliefPhases[phase.value]);
const instruction = computed(() => beliefInstruction(phase.value, belief.value?.practice ?? false));
const seconds = useCountdown(() => game.value);
const opening = computed(() => ['intro', 'howto'].includes(phase.value));
const lineup = computed(() => ['storytellers', 'presentation', 'interrogation', 'consideration', 'voting', 'vote-lock'].includes(phase.value));
const showTruth = computed(() => ['truth', 'evidence'].includes(phase.value));
const scoreboard = computed(() => ['scoring', 'leaderboard', 'complete'].includes(phase.value));
const activeStory = computed(() => belief.value?.stories.find((story) => story.id === belief.value?.activeStoryId));
const trueStory = computed(() => belief.value?.stories.find((story) => story.id === belief.value?.truth?.storyId));
const fictionStories = computed(() => belief.value?.stories.filter((story) => story.invented) ?? []);
const playerName = (id: string | null) => id ? (props.state.players.find((player) => player.id === id)?.displayName ?? 'Storyteller') : 'Read from the case file';
const ranking = computed(() => {
  const gameState = game.value;
  if (!gameState) return [];
  if (belief.value?.comparable && phase.value !== 'scoring' && gameState.rankings?.length) return gameState.rankings;
  return Object.entries(phase.value === 'scoring' ? (belief.value?.roundPoints ?? {}) : gameState.scores)
    .map(([playerId, score]) => ({ playerId, score, rank: null }));
});
const roundLabel = computed(() => game.value?.roundNumber ?? game.value?.questionNumber ?? 0);
watch(() => game.value?.audioCue?.id, () => {
  const current = game.value;
  const cue = current?.audioCue;
  if (!cue || !current) return;
  const key = `playroom.audioCue.beyond-belief.${belief.value?.roundId ?? props.state.sessionId}`;
  playCue(cue, current.audioVolume, current.audioMuted, key);
}, { immediate: true });
</script>

<template>
  <section class="belief-stage" aria-label="Beyond Belief">
    <header class="masthead">
      <strong>Beyond Belief</strong>
      <span v-if="game && roundLabel">Case {{ String(roundLabel).padStart(2, '0') }} / {{ game.roundCount ?? game.questionCount }}</span>
      <span v-if="belief?.practice">Practice</span>
      <span v-else-if="belief?.scenario">Scenario</span>
      <span v-if="game?.paused" class="timer">Paused</span>
      <span v-else-if="seconds !== null" class="timer" role="timer">{{ seconds }}s</span>
    </header>

    <div v-if="!game" class="hero">
      <div><h1>Beyond Belief</h1><p>Opening the case file…</p></div>
      <BeyondBeliefArt class="illustration" />
    </div>
    <div v-else-if="opening || ['paused', 'aborted', 'round-intro', 'roles', 'preparation'].includes(phase)" class="hero">
      <div>
        <p v-if="phase === 'round-intro' && belief?.category" class="eyebrow">{{ belief.category }}</p>
        <p v-else class="eyebrow">The investigation desk</p>
        <h1>{{ phase === 'round-intro' && belief?.subject ? belief.subject : copy?.heading }}</h1>
        <p>{{ instruction }}</p>
        <ol v-if="phase === 'howto'" class="steps">
          <li>Storytellers get private accounts to present.</li>
          <li>Investigators ask questions and vote.</li>
          <li>Find out which account is on the record.</li>
        </ol>
      </div>
      <BeyondBeliefArt class="illustration" />
    </div>

    <div v-else-if="lineup && belief" class="case-body">
      <header>
        <p class="eyebrow">{{ belief.subject }}</p>
        <h1>{{ copy?.heading }}</h1>
        <p>{{ instruction }}</p>
      </header>
      <div v-if="belief.stories.length" class="stories" :class="{ 'has-active': phase === 'presentation' && activeStory }">
        <article
          v-for="(story, index) in belief.stories"
          :key="story.id"
          class="paper"
          :class="{ active: phase === 'presentation' && story.id === activeStory?.id }"
        >
          <p class="eyebrow">Story {{ index + 1 }}<span v-if="phase === 'presentation' && story.id === activeStory?.id"> · In focus</span></p>
          <h2>{{ story.title }}</h2>
          <p v-if="story.playerId || phase === 'presentation'" class="credit">{{ playerName(story.playerId) }}</p>
          <p v-if="story.summary && (phase !== 'presentation' || story.id === activeStory?.id)">{{ story.summary }}</p>
          <ul v-if="story.clues?.length && ['interrogation', 'consideration'].includes(phase)">
            <li v-for="(clue, clueIndex) in story.clues" :key="clueIndex">{{ clue }}</li>
          </ul>
        </article>
      </div>
      <p v-if="['voting', 'vote-lock'].includes(phase)" class="footnote" role="status">
        {{ belief.votesIn }} / {{ belief.eligibleVotes }} ballots received
      </p>
    </div>

    <div v-else-if="showTruth && belief" class="case-body">
      <header>
        <p class="eyebrow">{{ belief.subject }}</p>
        <h1>{{ copy?.heading }}</h1>
      </header>
      <div :class="{ 'evidence-grid': phase === 'evidence' && fictionStories.length }">
        <article v-if="belief.truth" class="paper reveal">
          <p class="eyebrow">Verified account</p>
          <h2>{{ trueStory?.title ?? 'The true story' }}</h2>
          <p v-if="belief.truth.date || belief.truth.location" class="credit">{{ [belief.truth.date, belief.truth.location].filter(Boolean).join(' · ') }}</p>
          <p>{{ belief.truth.explanation }}</p>
          <div v-if="phase === 'evidence' && belief.truth.sources?.length">
            <p class="eyebrow">Sources</p>
            <ul>
              <li v-for="(source, index) in belief.truth.sources" :key="index">{{ source.name }}</li>
            </ul>
          </div>
        </article>
        <p v-else class="footnote">The evidence was not released for this case.</p>
        <div v-if="phase === 'evidence' && fictionStories.length" class="fiction-stories">
          <article v-for="story in fictionStories" :key="story.id" class="paper">
            <p class="eyebrow">Fiction</p>
            <h2>{{ story.title }}</h2>
            <p v-if="story.playerId" class="credit">{{ playerName(story.playerId) }}</p>
          </article>
        </div>
      </div>
      <ul v-if="phase === 'truth' && belief.tallies" class="tallies" aria-label="Ballot totals">
        <li v-for="(story, index) in belief.stories" :key="story.id">Story {{ index + 1 }} <strong>{{ belief.tallies[story.id] ?? 0 }}</strong></li>
      </ul>
    </div>

    <div v-else-if="scoreboard && belief" class="case-body">
      <header>
        <p class="eyebrow">{{ phase === 'scoring' ? belief.subject : 'Investigation record' }}</p>
        <h1>{{ copy?.heading }}</h1>
        <p v-if="belief.skipped && phase !== 'complete'">This case was skipped without scoring.</p>
        <p v-else-if="belief.practice">Practice scores are personal.</p>
        <p v-else-if="!belief.comparable">Role opportunities differ. Totals are shown without ranking.</p>
      </header>
      <ol v-if="ranking.length" class="results" aria-label="Scores">
        <li v-for="row in ranking" :key="row.playerId" class="paper">
          <span v-if="row.rank !== null" class="rank">#{{ row.rank }}</span>
          <strong>{{ playerName(row.playerId) }}</strong>
          <span class="points">{{ row.score }} pts</span>
          <small v-if="phase !== 'scoring' && belief.opportunities[row.playerId]">
            Role turns: {{ belief.opportunities[row.playerId]!.factual }} factual,
            {{ belief.opportunities[row.playerId]!.fictional }} fictional,
            {{ belief.opportunities[row.playerId]!.investigator }} investigator
          </small>
          <small v-if="phase !== 'scoring' && !belief.practice && belief.roleScores?.[row.playerId]">
            Role points: {{ belief.roleScores[row.playerId]!.factual }} factual,
            {{ belief.roleScores[row.playerId]!.fictional }} fictional,
            {{ belief.roleScores[row.playerId]!.investigator }} investigator
          </small>
        </li>
      </ol>
      <p v-else class="footnote">No points were awarded.</p>
      <p v-if="phase === 'complete' && game.soloPerformance" class="footnote">
        {{ game.soloPerformance.correct }} correct · {{ game.soloPerformance.incorrect }} incorrect · {{ game.soloPerformance.unanswered }} unanswered
      </p>
    </div>

    <div v-else class="hero"><h1>Checking the case file…</h1></div>
    <footer>
      <span>THE CASE FILE</span>
      <span v-if="belief?.disconnectedStoryteller && !belief.skipped && !showTruth && !scoreboard" role="status">Waiting for a storyteller to reconnect</span>
      <span v-else>Listen closely. Check the details.</span>
    </footer>
  </section>
</template>

<style scoped>
.belief-stage {
  --paper: #f2e5c4;
  --paper-ink: #1d312d;
  --accent: #ffbf82;
  --muted: #c4d2c3;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: 2vh;
  height: 100%;
  min-height: 0;
  padding: clamp(18px, 3vw, 72px);
  color: #faedce;
  background:
    linear-gradient(90deg, transparent 96%, #8ca59718 96%),
    linear-gradient(0deg, transparent 96%, #8ca59718 96%),
    radial-gradient(ellipse at 75% 30%, #2b4944, #142626 68%);
  background-size: 4.6vw 4.6vw, 4.6vw 4.6vw, auto;
  font-size: clamp(17px, min(2vw, 3vh), 40px);
}
.masthead, footer { display: flex; flex-wrap: wrap; align-items: center; gap: .6em 1.4em; border-bottom: 1px solid #8da296; padding-bottom: .45em; }
.masthead strong { font-family: Georgia, serif; font-size: 1.2em; }
.masthead span, footer, .eyebrow { font-size: .68em; font-weight: 800; text-transform: uppercase; letter-spacing: .14em; }
.masthead span, footer { color: var(--muted); }
.masthead .timer { margin-inline-start: auto; color: var(--accent); font-size: 1em; font-variant-numeric: tabular-nums; }
footer { justify-content: space-between; border: 0; border-top: 1px solid #8da296; padding: .55em 0 0; }
.hero, .case-body { min-height: 0; overflow: auto; align-self: stretch; }
.hero { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); align-items: center; gap: 1vw; }
.hero h1 { font-size: clamp(48px, min(8vw, 15vh), 170px); max-width: 13ch; }
.hero p:not(.eyebrow), .case-body header p:not(.eyebrow) { color: var(--muted); }
.illustration { width: 100%; max-height: 65vh; }
.case-body { display: flex; flex-direction: column; justify-content: safe center; gap: .7em; }
h1, h2, p { margin: 0; overflow-wrap: anywhere; }
h1, h2 { font-family: Georgia, 'Times New Roman', serif; line-height: 1.03; }
h1 { font-size: clamp(38px, min(5.2vw, 9vh), 118px); }
h2 { font-size: 1.32em; }
h1 + p { margin-top: .32em; }
.eyebrow { color: var(--accent); margin-bottom: .38em; }
.steps { padding-left: 1.2em; margin: .55em 0 0; }
.stories, .results { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: .55em; }
.stories.has-active { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.stories.has-active .active { grid-column: span 2; grid-row: span 2; }
.paper { background: var(--paper); color: var(--paper-ink); padding: .62em .7em; border: 2px solid #b2a488; box-shadow: .14em .14em 0 #081817; display: grid; align-content: start; gap: .19em; }
.paper.active, .reveal { border-color: var(--accent); background: #fff2d6; }
.paper .eyebrow { color: #854027; margin-bottom: .1em; }
.paper .credit { font-size: .74em; font-weight: 800; }
.paper ul { margin: .2em 0; padding-left: 1.1em; font-size: .85em; }
.evidence-grid { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); align-items: start; gap: .55em; }
.fiction-stories { display: grid; gap: .55em; }
.fiction-stories h2 { font-size: 1.08em; }
.footnote, .tallies { color: var(--accent); font-size: .86em; }
.tallies { display: flex; flex-wrap: wrap; gap: 1.3em; padding: 0; margin: 0; list-style: none; }
.results { list-style: none; padding: 0; margin: 0; }
.results .paper { grid-template-columns: auto 1fr auto; align-items: baseline; gap: .2em .48em; }
.results .paper strong { grid-column: 2; overflow-wrap: anywhere; }
.results .paper small { grid-column: 1 / -1; font-size: .65em; }
.rank, .points { font-weight: 800; color: #854027; }
@media (max-width: 900px) {
  .belief-stage { min-height: 100dvh; }
  .hero { grid-template-columns: 1fr; }
  .illustration { max-height: 40vh; }
  .stories.has-active { grid-template-columns: 1fr; }
  .stories.has-active .active { grid-area: auto; }
  .evidence-grid { grid-template-columns: 1fr; }
}
</style>

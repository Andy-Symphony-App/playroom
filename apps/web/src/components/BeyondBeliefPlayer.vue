<script setup lang="ts">
import type { BeliefConfidence, PlayerGameplayView, PublicSessionState } from '@playroom/shared';
import { computed, ref, watch } from 'vue';
import { useActionLock } from '../composables/useActionLock';
import { useCountdown } from '../composables/useCountdown';
import { beliefInstruction, beliefPhases, beliefRoles, beliefSources, currentBeliefView } from '../lib/belief';
import BeyondBeliefArt from './BeyondBeliefArt.vue';
import ScreenLayout from './controller/ScreenLayout.vue';
import TimerBadge from './controller/TimerBadge.vue';

const props = defineProps<{
  state: PublicSessionState;
  view: PlayerGameplayView | null;
  playerId: string | null;
  connected: boolean;
  error: string | null;
}>();
const emit = defineEmits<{ 'belief-vote': [roundId: string, storyId: string, confidence: BeliefConfidence] }>();
const game = computed(() => props.state.gameplay);
const belief = computed(() => game.value?.belief);
const phase = computed(() => game.value?.phase ?? '');
const copy = computed(() => beliefPhases[phase.value]);
const instruction = computed(() => beliefInstruction(phase.value, belief.value?.practice ?? false));
const seconds = useCountdown(() => game.value);
const privateView = computed(() => props.connected ? currentBeliefView(game.value, props.view) : null);
const role = computed(() => privateView.value?.role);
const dossier = computed(() => privateView.value?.dossier);
const roleStage = computed(() => ['roles', 'preparation', 'storytellers', 'presentation', 'interrogation', 'consideration'].includes(phase.value));
const voteStage = computed(() => phase.value === 'voting' || phase.value === 'vote-lock');
const canVote = computed(() => phase.value === 'voting' && !game.value?.paused && privateView.value?.canVote === true);
const trueStory = computed(() => belief.value?.stories.find((story) => story.id === belief.value?.truth?.storyId));
const activeStory = computed(() => belief.value?.stories.find((story) => story.id === belief.value?.activeStoryId));
const sources = computed(() => beliefSources(belief.value?.truth));
const selectedStory = ref('');
const confidence = ref<BeliefConfidence>('unsure');
const confidenceOptions = [
  { value: 'unsure', label: 'Unsure' },
  { value: 'confident', label: 'Confident' },
  { value: 'certain', label: 'Certain' },
] as const;
function confidencePoints(level: BeliefConfidence): string {
  const config = props.state.gameConfig;
  const points = config?.[`${level}Points`];
  const penalty = level === 'unsure' ? 0 : config?.[`${level}Penalty`];
  if (typeof points !== 'number' || typeof penalty !== 'number') return '';
  return `+${points} correct · ${penalty > 0 ? `−${penalty}` : '0'} wrong`;
}
const savedVote = computed(() => privateView.value?.vote);
const savedTitle = computed(() => belief.value?.stories.find((story) => story.id === savedVote.value?.storyId)?.title);
const changed = computed(() => selectedStory.value !== savedVote.value?.storyId ||
  (privateView.value?.confidenceEnabled && confidence.value !== savedVote.value?.confidence));
const lock = useActionLock(
  () => `${belief.value?.roundId}:${phase.value}:${savedVote.value?.storyId}:${savedVote.value?.confidence}`,
  () => props.error,
);

watch(
  [() => belief.value?.roundId, () => savedVote.value?.storyId, () => savedVote.value?.confidence],
  ([, storyId, level]) => {
    selectedStory.value = storyId ?? '';
    confidence.value = level ?? 'unsure';
  },
  { immediate: true },
);

function submitVote() {
  const round = belief.value;
  if (!round || !canVote.value || !changed.value || !round.stories.some((story) => story.id === selectedStory.value)) return;
  lock.run(() => emit('belief-vote', round.roundId, selectedStory.value, privateView.value?.confidenceEnabled ? confidence.value : 'unsure'));
}
</script>

<template>
  <ScreenLayout>
    <header class="case-header">
      <div>
        <p class="kicker">
          Beyond Belief
          <template v-if="game?.roundNumber && !['intro', 'howto'].includes(phase)"> · Case {{ game.roundNumber }} / {{ game.roundCount }}</template>
        </p>
        <h1>{{ copy?.heading ?? 'Opening the case file…' }}</h1>
      </div>
      <TimerBadge :seconds="seconds" :paused="game?.paused ?? false" />
    </header>
    <p v-if="belief?.subject && !['intro', 'howto', 'complete', 'paused', 'aborted'].includes(phase)" class="subject">{{ belief.subject }}</p>
    <p v-if="instruction" class="muted">{{ instruction }}</p>
    <p v-if="belief?.disconnectedStoryteller && !belief.skipped && (roleStage || phase === 'voting')" class="ctl-card" role="status">
      Waiting for a storyteller to reconnect.
    </p>
    <BeyondBeliefArt v-if="['intro', 'howto', 'round-intro'].includes(phase)" class="illustration" />
    <ol v-if="phase === 'howto'" class="ctl-card howto">
      <li>Storytellers get private accounts to present.</li>
      <li>Investigators ask questions and vote.</li>
      <li>Find out which account is on the record.</li>
    </ol>

    <template v-if="roleStage">
      <section v-if="role" class="ctl-card role">
        <p class="kicker">Your private role</p>
        <h2>{{ beliefRoles[role] }}</h2>
        <p v-if="role === 'factual' || role === 'fictional'">Use your dossier to tell your story. Don't show this screen.</p>
        <p v-else-if="role === 'investigator'">
          {{ belief?.practice ? 'Compare the accounts and vote privately when the ballot opens.' : `Listen and ask questions. You'll vote privately when the ballot opens.` }}
        </p>
        <p v-else>Follow the case. You don't have a role in this round.</p>
      </section>
      <p v-else class="muted" role="status">Waiting for your private assignment…</p>
      <details v-if="privateView?.questions?.length && ['interrogation', 'consideration'].includes(phase)" class="ctl-card">
        <summary>Question ideas</summary>
        <ul><li v-for="question in privateView.questions" :key="question">{{ question }}</li></ul>
      </details>

      <section v-if="phase === 'presentation' && activeStory" class="ctl-card">
        <p class="kicker">{{ playerId && activeStory.playerId === playerId ? 'Your turn to tell the story' : 'On the floor' }}</p>
        <h2>{{ activeStory.title }}</h2>
        <p v-if="activeStory.summary">{{ activeStory.summary }}</p>
      </section>

      <template v-if="belief?.practice && ['interrogation', 'consideration'].includes(phase)">
        <details v-for="story in belief.stories" :key="story.id" class="ctl-card">
          <summary>{{ story.title }}</summary>
          <p v-if="story.summary">{{ story.summary }}</p>
          <ul v-if="story.clues?.length">
            <li v-for="(clue, index) in story.clues" :key="index">{{ clue }}</li>
          </ul>
        </details>
      </template>

      <section v-if="dossier" class="ctl-card dossier">
        <p class="kicker">Private dossier</p>
        <h2>{{ dossier.title }}</h2>
        <p class="narrative">{{ dossier.narrative }}</p>
        <details v-if="dossier.details.length" :key="`${belief?.roundId}:details`" :open="phase === 'preparation'">
          <summary>Details to remember</summary>
          <ul><li v-for="(detail, index) in dossier.details" :key="index">{{ detail }}</li></ul>
        </details>
        <details v-if="dossier.responses.length" :key="`${belief?.roundId}:responses`" :open="phase === 'interrogation'">
          <summary>Questions you might hear</summary>
          <dl v-for="(response, index) in dossier.responses" :key="index">
            <dt>{{ response.question }}</dt><dd>{{ response.answer }}</dd>
          </dl>
        </details>
        <p v-if="dossier.caveat" class="muted">{{ dossier.caveat }}</p>
      </section>
    </template>

    <template v-if="voteStage">
      <p v-if="savedTitle" class="ctl-card" role="status">
        <strong>{{ phase === 'vote-lock' ? 'Your locked vote' : 'Your saved vote' }}</strong>
        <span>{{ savedTitle }}<template v-if="privateView?.confidenceEnabled"> · {{ savedVote?.confidence }}</template></span>
      </p>
      <p v-else-if="phase === 'vote-lock'" class="muted">The truth will be revealed shortly.</p>
      <p v-else-if="!privateView" class="muted">Waiting for your private ballot…</p>
      <p v-else-if="!canVote && role !== 'investigator'" class="muted">You're not voting in this case. Follow along on the TV.</p>
      <template v-if="canVote">
        <fieldset class="choices" :disabled="lock.locked()">
          <legend>Select the true story</legend>
          <label v-for="(story, index) in belief?.stories ?? []" :key="story.id" class="choice">
            <input v-model="selectedStory" type="radio" name="belief-story" :value="story.id" />
            <span>
              <span class="kicker">Story {{ index + 1 }}</span>
              <strong>{{ story.title }}</strong>
              <span v-if="story.summary" class="muted">{{ story.summary }}</span>
            </span>
          </label>
        </fieldset>
        <fieldset v-if="privateView?.confidenceEnabled" class="choices confidence" :disabled="lock.locked()">
          <legend>How sure are you?</legend>
          <label v-for="option in confidenceOptions" :key="option.value" class="choice">
            <input v-model="confidence" type="radio" name="belief-confidence" :value="option.value" />
            <span>
              <strong>{{ option.label }}</strong>
              <small v-if="confidencePoints(option.value)" class="muted">{{ confidencePoints(option.value) }}</small>
            </span>
          </label>
        </fieldset>
      </template>
    </template>

    <article v-if="['truth', 'evidence'].includes(phase) && belief?.truth" class="ctl-card dossier">
      <p class="kicker">Verified account</p>
      <h2>{{ trueStory?.title ?? 'The true story' }}</h2>
      <p v-if="belief.truth.date || belief.truth.location" class="muted">{{ [belief.truth.date, belief.truth.location].filter(Boolean).join(' · ') }}</p>
      <p>{{ belief.truth.explanation }}</p>
      <ul v-if="phase === 'evidence' && sources.length" class="sources" aria-label="Sources">
        <li v-for="(source, index) in sources" :key="index">
          <a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.name }}</a>
        </li>
      </ul>
    </article>
    <article v-for="story in (phase === 'evidence' ? belief?.stories.filter((entry) => entry.invented) ?? [] : [])" :key="story.id" class="ctl-card">
      <p class="kicker">Fiction</p>
      <h2>{{ story.title }}</h2>
    </article>

    <section v-if="['scoring', 'leaderboard', 'complete'].includes(phase) && playerId && game && belief" class="ctl-card">
      <p v-if="belief.skipped && phase !== 'complete'" class="muted">This case was skipped without scoring.</p>
      <p v-else-if="phase === 'scoring' && belief.roundPoints"><strong>{{ belief.roundPoints[playerId] ?? 0 }}</strong> points this case</p>
      <p><strong>{{ game.scores[playerId] ?? 0 }}</strong> total points</p>
      <p v-if="belief.practice" class="muted">Practice scores are personal.</p>
      <p v-else-if="!belief.comparable" class="muted">Role opportunities differ, so totals aren't ranked.</p>
      <p v-if="belief.opportunities[playerId]" class="muted">
        Your turns: {{ belief.opportunities[playerId]!.factual }} factual,
        {{ belief.opportunities[playerId]!.fictional }} fictional,
        {{ belief.opportunities[playerId]!.investigator }} investigator
      </p>
      <p v-if="!belief.practice && phase !== 'scoring' && belief.roleScores?.[playerId]" class="muted">
        Your role points: {{ belief.roleScores[playerId]!.factual }} factual,
        {{ belief.roleScores[playerId]!.fictional }} fictional,
        {{ belief.roleScores[playerId]!.investigator }} investigator
      </p>
      <p v-if="phase === 'complete' && game.soloPerformance?.playerId === playerId" class="muted">
        {{ game.soloPerformance.correct }} correct · {{ game.soloPerformance.incorrect }} incorrect · {{ game.soloPerformance.unanswered }} unanswered
      </p>
    </section>

    <template v-if="canVote || $slots.footer || error" #actions>
      <p v-if="error" class="ctl-error" role="alert">{{ error }}</p>
      <button v-if="canVote" class="btn big" type="button" :disabled="!selectedStory || !changed || lock.locked()" @click="submitVote">
        {{ savedVote ? 'Update vote' : 'Cast vote' }}
      </button>
      <slot name="footer" />
    </template>
  </ScreenLayout>
</template>

<style scoped>
.case-header { display: flex; align-items: start; justify-content: space-between; gap: .75rem; }
h1, h2 { font-family: Georgia, 'Times New Roman', serif; overflow-wrap: anywhere; }
h1 { margin: .2rem 0 0; font-size: clamp(1.7rem, 7vw, 2.8rem); line-height: 1.04; }
h2 { font-size: 1.28rem; }
.kicker { color: var(--ctl-accent); font-size: .73rem; font-weight: 850; text-transform: uppercase; letter-spacing: .13em; }
.subject { font-weight: 750; }
.illustration { width: 100%; max-height: 200px; border: 1px solid var(--ctl-line); background: #192f30; }
.howto { padding-inline-start: 2rem; }
.role { border-inline-start: 4px solid var(--ctl-accent); }
.dossier { border-radius: 6px; border-color: #9d7c55; background: #f5e7c8; color: #23322d; }
.dossier .kicker, .dossier .muted, .sources a { color: #713e2b; }
.narrative { white-space: pre-line; }
summary { min-height: 44px; align-content: center; cursor: pointer; font-weight: 700; }
dl, ul { margin-block: .2rem .6rem; }
dt { font-weight: 700; }
dd { margin-inline-start: .8rem; }
.choices { display: flex; flex-direction: column; min-width: 0; gap: 7px; padding: 0; margin: 0; border: 0; }
.choices legend { padding: 0 0 .4rem; font-weight: 750; }
.choice { display: flex; gap: .65rem; align-items: center; padding: .6rem .7rem; min-height: 48px; border: 1px solid var(--ctl-line); border-radius: 10px; background: var(--ctl-surface); cursor: pointer; }
.choice:has(input:checked) { border-color: var(--ctl-accent); box-shadow: inset 0 0 0 1px var(--ctl-accent); }
.choice:has(input:focus-visible) { outline: 2px solid var(--ctl-accent); outline-offset: 2px; }
.choice input { flex: none; inline-size: 1.12rem; block-size: 1.12rem; accent-color: var(--ctl-accent); }
.choice span { display: grid; gap: .15rem; overflow-wrap: anywhere; }
.confidence { flex-flow: row wrap; }
.confidence .choice { flex: 1; }
.confidence small { font-size: .75rem; }
.sources a { display: inline-flex; min-height: 44px; align-items: center; font-weight: 750; }
</style>

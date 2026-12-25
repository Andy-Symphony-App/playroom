<script setup lang="ts">
import { emptyArtwork, type Artwork } from '@playroom/drawing';
import type { PlayerGameplayView, PublicSessionState } from '@playroom/shared';
import { computed, ref, watch } from 'vue';
import { downloadBlob, exportComicStrip } from '../lib/doodle-export';
import ArtworkPreview from './ArtworkPreview.vue';
import DrawingCanvas from './DrawingCanvas.vue';
import ScreenLayout from './controller/ScreenLayout.vue';

const props = defineProps<{
  state: PublicSessionState;
  view: PlayerGameplayView | null;
  playerId: string | null;
  error: string | null;
}>();
const emit = defineEmits([
  'draft',
  'submit',
  'skipChallenge',
  'colour',
  'vote',
  'command',
]);

const doodle = computed(() => props.view?.doodle ?? null);
const game = computed(() => props.state.gameplay);
const artwork = ref<Artwork>(emptyArtwork());
const sentence = ref('');
const revision = ref(0);
const blankConfirm = ref(false);
const includeNames = ref(true);
const remaining = computed(() => {
  const deadline = doodle.value?.individualDeadlineAt ?? game.value?.deadlineAt;
  if (!deadline) return null;
  return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
});

watch(
  () => doodle.value?.assignmentId,
  () => {
    artwork.value = doodle.value?.draftArtwork ? (doodle.value.draftArtwork as Artwork) : emptyArtwork();
    sentence.value = doodle.value?.draftText ?? '';
    revision.value = doodle.value?.draftRevision ?? 0;
    blankConfirm.value = false;
  },
  { immediate: true },
);

function saveDraft() {
  if (!doodle.value?.assignmentId) return;
  revision.value += 1;
  emit('draft', {
    assignmentId: doodle.value.assignmentId,
    revision: revision.value,
    artwork: doodle.value.kind === 'draw' ? artwork.value : undefined,
    text: doodle.value.kind === 'write' ? sentence.value : undefined,
  });
}

function submit() {
  if (!doodle.value?.assignmentId) return;
  if (doodle.value.kind === 'draw' && artwork.value.actions.length === 0 && !blankConfirm.value) {
    blankConfirm.value = true;
    return;
  }
  revision.value += 1;
  emit('submit', {
    assignmentId: doodle.value.assignmentId,
    revision: revision.value,
    artwork: doodle.value.kind === 'draw' ? artwork.value : undefined,
    text: doodle.value.kind === 'write' ? sentence.value : undefined,
    blankConfirmed: blankConfirm.value,
  });
}

async function download(storyId: string) {
  const story = doodle.value?.gallery.find((entry) => entry.id === storyId) ?? game.value?.doodle?.gallery.find((entry) => entry.id === storyId);
  if (!story) return;
  const blob = await exportComicStrip(story, includeNames.value);
  downloadBlob(blob, `lost-in-doodle-story-${String(story.index + 1).padStart(2, '0')}.png`);
}

const storageKey = computed(() =>
  props.state.sessionId && doodle.value?.assignmentId && props.playerId
    ? `playroom.doodle.${props.state.sessionId}.${doodle.value.assignmentId}.${props.playerId}`
    : undefined,
);
</script>

<template>
  <ScreenLayout>
    <p v-if="doodle?.practice" class="practice">Solo practice. You will draw and write every page yourself. Nothing here is a pretend player.</p>
    <p v-if="error" class="ctl-error" role="alert">{{ error }}</p>

    <template v-if="doodle?.canDraw && doodle.assignmentId">
      <p class="phase">{{ doodle.prompt || doodle.previousText || 'Draw the next page' }}</p>
      <p v-if="doodle.challenge" class="challenge">{{ doodle.challenge.label }}: {{ doodle.challenge.instruction }}</p>
      <p v-if="remaining !== null" class="timer">{{ remaining }}s</p>
      <DrawingCanvas
        v-model="artwork"
        :tools="doodle.tools"
        :disappearing-ink="doodle.challenge?.id === 'disappearing-ink'"
        v-bind="storageKey ? { storageKey } : {}"
        @action="saveDraft"
      />
    </template>

    <template v-else-if="doodle?.canWrite && doodle.assignmentId">
      <p class="phase">{{ doodle.finalWriting ? 'Write a funny ending to this scene.' : 'What do you think is happening? Add what happens next.' }}</p>
      <ArtworkPreview :artwork="(doodle.previousArtwork as Artwork | null)" />
      <label class="write">
        Your sentence
        <textarea v-model="sentence" maxlength="160" rows="3" @change="saveDraft" />
        <span>{{ sentence.length }}/160</span>
      </label>
    </template>

    <template v-else-if="doodle?.submitted && (game?.phase === 'draw' || game?.phase === 'write')">
      <h2 class="display">Page locked</h2>
      <p>Waiting for everyone else. Your draft stays private.</p>
    </template>

    <template v-else-if="game?.phase === 'premiere-intro' || game?.phase === 'premiere-story'">
      <h2 class="display">Watch the TV</h2>
      <p>Story {{ (game.doodle?.premiere?.storyIndex ?? 0) + 1 }} of {{ game.doodle?.premiere?.storyCount ?? 0 }}</p>
    </template>

    <template v-else-if="doodle?.canVote">
      <h2 class="display">Optional awards</h2>
      <div v-for="category in doodle.voteCategories" :key="category.id" class="award">
        <strong>{{ category.label }}</strong>
        <button v-for="candidate in category.candidates" :key="candidate.id" class="btn secondary" type="button" @click="emit('vote', { category: category.id, candidateId: candidate.id })">
          {{ candidate.label }}
        </button>
        <button class="btn secondary" type="button" @click="emit('vote', { category: category.id, candidateId: null })">Skip this award</button>
      </div>
    </template>

    <template v-else-if="(doodle?.gallery.length || game?.doodle?.gallery.length) && (game?.phase === 'gallery' || game?.phase === 'complete')">
      <h2 class="display">Private gallery</h2>
      <label><input v-model="includeNames" type="checkbox" /> Include contributor names</label>
      <article v-for="story in (doodle?.gallery.length ? doodle.gallery : game?.doodle?.gallery ?? [])" :key="story.id" class="story">
        <strong>{{ story.title }}</strong>
        <p>{{ story.panelCount }} panels</p>
        <button class="btn" type="button" @click="download(story.id)">Download comic</button>
      </article>
    </template>

    <template v-else>
      <h2 class="display">{{ game?.prompt || 'Lost in Doodle' }}</h2>
      <p>Watch the television. Your next page will appear here.</p>
    </template>

    <template #actions>
      <button v-if="doodle?.canSkipChallenge && doodle.assignmentId" class="btn secondary" type="button" @click="emit('skipChallenge', doodle.assignmentId)">Skip challenge</button>
      <button v-if="doodle?.canDraw || doodle?.canWrite" class="btn big" type="button" @click="submit">
        {{ doodle?.canDraw ? (blankConfirm ? 'Confirm blank drawing' : 'Submit Drawing') : 'Submit Interpretation' }}
      </button>
      <button v-if="doodle?.canVote" class="btn big" type="button" @click="emit('vote', { category: doodle.voteCategories[0]?.id ?? 'best-picture', candidateId: null, lock: true })">
        Lock awards
      </button>
      <slot name="footer" />
    </template>
  </ScreenLayout>
</template>

<style scoped>
.phase, .challenge, .practice { font-weight: 700; }
.timer { font-size: 2rem; font-weight: 800; }
.write { display: grid; gap: 6px; }
textarea { min-height: 88px; font: inherit; }
.award, .story { display: grid; gap: 6px; margin-top: 8px; }
</style>

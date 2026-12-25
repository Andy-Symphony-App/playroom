<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import type { ContentItem } from '../../lib/operator-types';
import { DOSSIER_LABELS, roundFromItem } from './BeyondBeliefRoundEditor.vue';

const props = defineProps<{ item: ContentItem }>();
const emit = defineEmits<{ close: [] }>();
const round = computed(() => roundFromItem(props.item));
const mode = ref<'editorial' | 'public'>('editorial');
const letters = ['A', 'B', 'C'] as const;
const previewDossiers = computed(() => {
  const { factual, fictional } = round.value;
  return mode.value === 'editorial' ? [factual, ...fictional] : [fictional[0], factual, fictional[1]];
});
const copyStatus = ref('');
const showCopyField = ref(false);
const copyField = useTemplateRef('copyField');
const copyText = computed(() => JSON.stringify(round.value, null, 2));

async function copyRound() {
  try {
    await navigator.clipboard.writeText(copyText.value);
    showCopyField.value = false;
    copyStatus.value = 'Round JSON copied.';
  } catch {
    showCopyField.value = true;
    copyStatus.value = 'Clipboard unavailable. Copy the selected JSON.';
    await nextTick();
    copyField.value?.focus();
    copyField.value?.select();
  }
}

function isHttpUrl(url: string) {
  return /^https?:\/\//i.test(url);
}
</script>

<template>
  <section class="pr-card" aria-labelledby="round-preview-heading">
    <h3 id="round-preview-heading" tabindex="-1">Review “{{ round.subject }}”</h3>
    <div class="row">
      <button class="pr-btn" type="button" :class="{ secondary: mode !== 'editorial' }" :aria-pressed="mode === 'editorial'" @click="mode = 'editorial'">
        Editorial dossiers
      </button>
      <button class="pr-btn" type="button" :class="{ secondary: mode !== 'public' }" :aria-pressed="mode === 'public'" @click="mode = 'public'; showCopyField = false; copyStatus = ''">
        Public preview
      </button>
      <button v-if="mode === 'editorial'" class="pr-btn secondary" type="button" @click="copyRound">Copy round JSON</button>
      <button class="pr-btn secondary" type="button" @click="emit('close')">Close preview</button>
    </div>
    <template v-if="mode === 'editorial'">
      <p class="muted">Operator only. Evidence and factual/invented labels are hidden before the reveal.</p>
      <p v-if="copyStatus" role="status">{{ copyStatus }}</p>
      <label v-if="showCopyField">Round JSON
        <textarea ref="copyField" class="pr-field" :value="copyText" readonly></textarea>
      </label>
    </template>
    <p v-else class="muted">Sample multiplayer view before the reveal. Only the subject and story titles are shown here; the order can differ in play.</p>
    <div class="dossier-grid">
      <article v-for="(dossier, index) in previewDossiers" :key="index" class="pr-card">
        <p class="muted">{{ mode === 'editorial' ? DOSSIER_LABELS[index] : `Dossier ${letters[index]}` }}</p>
        <h4>{{ dossier.title }}</h4>
        <template v-if="mode === 'editorial'">
          <p>{{ dossier.narrative }}</p>
          <h5>Details</h5>
          <ul>
            <li v-for="(detail, detailIndex) in dossier.details" :key="detailIndex">{{ detail }}</li>
          </ul>
          <h5>Question responses</h5>
          <dl>
            <template v-for="(response, responseIndex) in dossier.responses" :key="responseIndex">
              <dt>{{ response.question }}</dt>
              <dd>{{ response.answer }}</dd>
            </template>
          </dl>
          <p><strong>Caveat:</strong> {{ dossier.caveat }}</p>
        </template>
      </article>
    </div>
    <section v-if="mode === 'editorial'" class="pr-card">
      <h4>Factual evidence and sources</h4>
      <p>{{ round.evidence.explanation }}</p>
      <p>
        <strong>Event date:</strong> {{ round.evidence.date }} ·
        <strong>Location:</strong> {{ round.evidence.location }} ·
        <strong>Verified on:</strong> {{ round.evidence.verifiedOn }}
      </p>
      <ul>
        <li v-for="(source, index) in round.evidence.sources" :key="index">
          <a v-if="isHttpUrl(source.url)" :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.name }}</a>
          <template v-else>{{ source.name }} ({{ source.url }})</template>
        </li>
      </ul>
      <p v-if="round.contributorProfileId"><strong>Contributor profile ID:</strong> {{ round.contributorProfileId }}</p>
    </section>
  </section>
</template>

<style scoped>
.dossier-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  gap: var(--space-3);
}

article {
  align-content: start;
  overflow-wrap: anywhere;
}

h4,
h5,
p,
dl,
ul {
  margin: 0;
}
</style>

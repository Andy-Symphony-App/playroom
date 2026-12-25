<script lang="ts">
import { toRaw } from 'vue';
import type { ContentItem } from '../../lib/operator-types';

export const BEYOND_BELIEF_CONTENT_TYPE = 'beyond-belief-round';
export const ROUND_DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
export const ROUND_RATINGS = [
  { value: 'all-ages', label: 'All ages' },
  { value: 'family-unfiltered', label: 'Family unfiltered' },
  { value: 'after-dark', label: 'After dark' },
] as const;
export const DOSSIER_LABELS = ['Factual dossier', 'Invented dossier 1', 'Invented dossier 2'] as const;

interface Dossier {
  title: string;
  narrative: string;
  details: string[];
  responses: Array<{ question: string; answer: string }>;
  caveat: string;
}

export interface BeyondBeliefRound {
  id: string;
  subject: string;
  category: string;
  difficulty: string;
  rating: string;
  reviewStatus: string;
  factual: Dossier;
  fictional: [Dossier, Dossier];
  evidence: {
    explanation: string;
    date: string;
    location: string;
    sources: Array<{ name: string; url: string }>;
    verifiedOn: string;
  };
  scenario?: boolean;
  contributorProfileId?: string;
}

export function roundFromItem(item: ContentItem): BeyondBeliefRound {
  const round = toRaw(item.payload) as unknown as BeyondBeliefRound;
  return {
    ...round,
    id: item.id,
    category: item.category,
    difficulty: item.difficulty ?? round.difficulty,
    rating: item.contentRating ?? round.rating,
    reviewStatus: item.reviewStatus ?? round.reviewStatus,
  };
}
</script>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { operatorFetch } from '../../lib/operator';

const props = defineProps<{ item: ContentItem | null }>();
const emit = defineEmits<{ cancel: []; saved: [message: string] }>();

function blankDossier(): Dossier {
  return { title: '', narrative: '', details: [''], responses: [{ question: '', answer: '' }], caveat: '' };
}

function blankRound(): BeyondBeliefRound {
  return {
    id: '',
    subject: '',
    category: '',
    difficulty: 'medium',
    rating: 'all-ages',
    reviewStatus: 'pending',
    factual: blankDossier(),
    fictional: [blankDossier(), blankDossier()],
    evidence: { explanation: '', date: '', location: '', sources: [{ name: '', url: '' }], verifiedOn: '' },
  };
}

const draft = ref(props.item ? window.structuredClone(roundFromItem(props.item)) : blankRound());
const dossiers = computed(() => [draft.value.factual, ...draft.value.fictional]);
const saving = ref(false);
const error = ref('');
const suggestedId = computed(() => draft.value.subject
  .normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 120).replace(/^-|-$/g, ''));

function cleanDossier(dossier: Dossier): Dossier {
  return {
    title: dossier.title.trim(),
    narrative: dossier.narrative.trim(),
    details: dossier.details.map((detail) => detail.trim()).filter(Boolean),
    responses: dossier.responses
      .map(({ question, answer }) => ({ question: question.trim(), answer: answer.trim() }))
      .filter(({ question, answer }) => question || answer),
    caveat: dossier.caveat.trim(),
  };
}

async function save() {
  if (saving.value) return;
  saving.value = true;
  error.value = '';
  try {
    const round = draft.value;
    const id = round.id.trim() || suggestedId.value;
    if (!id) throw new Error('Enter a round ID if one cannot be generated from the subject.');
    const reviewStatus = !props.item || round.reviewStatus === 'approved' ? 'pending' : round.reviewStatus;
    const contributorProfileId = round.contributorProfileId?.trim();
    if (!contributorProfileId && round.evidence.sources.length === 0) {
      throw new Error('Add at least one source for a round without a household contributor.');
    }
    const payload: BeyondBeliefRound = {
      id,
      subject: round.subject.trim(),
      category: round.category.trim(),
      difficulty: round.difficulty,
      rating: round.rating,
      reviewStatus,
      factual: cleanDossier(round.factual),
      fictional: [cleanDossier(round.fictional[0]), cleanDossier(round.fictional[1])],
      evidence: {
        explanation: round.evidence.explanation.trim(),
        date: round.evidence.date.trim(),
        location: round.evidence.location.trim(),
        verifiedOn: round.evidence.verifiedOn.trim(),
        sources: round.evidence.sources.map(({ name, url }) => ({ name: name.trim(), url: url.trim() })),
      },
      ...(round.scenario ? { scenario: true } : {}),
      ...(contributorProfileId ? { contributorProfileId } : {}),
    };
    if (props.item) {
      const updated = await operatorFetch(`/api/operator/content/${encodeURIComponent(props.item.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          payload,
          category: payload.category,
          difficulty: payload.difficulty,
          contentRating: payload.rating,
          reviewStatus: payload.reviewStatus,
        }),
      });
      if (updated === null) throw new Error('This round is no longer in the library.');
    } else {
      await operatorFetch('/api/operator/beyond-belief/packs', { method: 'POST', body: JSON.stringify(payload) });
    }
    const status = reviewStatus === 'pending' ? ' It is pending review.' : '';
    emit('saved', `${props.item ? 'Updated' : 'Created'} “${payload.subject}”.${status}`);
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'Could not save this round.';
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <form class="pr-card" aria-labelledby="round-editor-heading" @submit.prevent="save">
    <h3 id="round-editor-heading" tabindex="-1">{{ item ? 'Edit Beyond Belief round' : 'Create Beyond Belief round' }}</h3>
    <p class="muted">
      Write one evidence-backed dossier and two invented accounts. New rounds and edits to approved rounds require approval before play.
    </p>
    <fieldset class="stack editor-fields" :disabled="saving">
      <legend>Round classification</legend>
      <div class="field-grid">
        <label>Subject <input v-model.trim="draft.subject" class="pr-field" maxlength="200" required /></label>
        <label>Round ID
          <input v-model.trim="draft.id" class="pr-field" maxlength="120" :placeholder="suggestedId || 'Generated from subject'" :readonly="!!item" />
        </label>
        <label>Category <input v-model.trim="draft.category" class="pr-field" maxlength="80" required /></label>
        <div>
          <label for="round-difficulty">Difficulty</label>
          <select id="round-difficulty" v-model="draft.difficulty" class="pr-field">
            <option v-for="difficulty in ROUND_DIFFICULTIES" :key="difficulty" :value="difficulty">{{ difficulty }}</option>
          </select>
        </div>
        <div>
          <label for="round-content-profile">Content profile</label>
          <select id="round-content-profile" v-model="draft.rating" class="pr-field">
            <option v-for="rating in ROUND_RATINGS" :key="rating.value" :value="rating.value">{{ rating.label }}</option>
          </select>
        </div>
        <label>Contributor profile ID {{ draft.scenario ? '(required)' : '(optional)' }}
          <input v-model.trim="draft.contributorProfileId" class="pr-field" maxlength="120" :required="draft.scenario" />
        </label>
      </div>
      <label class="row"><input v-model="draft.scenario" type="checkbox" /> Scenario round</label>
      <p class="muted">Household rounds require a consenting contributor and are eligible only when personalisation is on.</p>
    </fieldset>

    <fieldset v-for="(dossier, index) in dossiers" :key="index" class="stack editor-fields" :disabled="saving">
      <legend>{{ DOSSIER_LABELS[index] }}</legend>
      <p class="muted">{{ index === 0 ? 'Base these claims on the evidence below.' : 'Write this as a plausible but invented account.' }}</p>
      <label>Title <input v-model.trim="dossier.title" class="pr-field" maxlength="160" required /></label>
      <label>Narrative <textarea v-model.trim="dossier.narrative" class="pr-field" maxlength="4000" required></textarea></label>
      <div class="stack">
        <div v-for="(_, detailIndex) in dossier.details" :key="detailIndex" class="field-with-action">
          <label>Detail {{ detailIndex + 1 }} <input v-model.trim="dossier.details[detailIndex]" class="pr-field" maxlength="700" required /></label>
          <button v-if="dossier.details.length > 1" class="pr-btn secondary" type="button" @click="dossier.details.splice(detailIndex, 1)">
            Remove detail {{ detailIndex + 1 }}
          </button>
        </div>
        <button class="pr-btn secondary" type="button" :disabled="dossier.details.length >= 16" @click="dossier.details.push('')">Add detail</button>
      </div>
      <div v-for="(response, responseIndex) in dossier.responses" :key="responseIndex" class="stack">
        <div class="field-grid">
          <label>Question {{ responseIndex + 1 }} <input v-model.trim="response.question" class="pr-field" maxlength="400" required /></label>
          <label>Answer {{ responseIndex + 1 }} <input v-model.trim="response.answer" class="pr-field" maxlength="1000" required /></label>
        </div>
        <button v-if="dossier.responses.length > 1" class="pr-btn secondary" type="button" @click="dossier.responses.splice(responseIndex, 1)">
          Remove response {{ responseIndex + 1 }}
        </button>
      </div>
      <button class="pr-btn secondary" type="button" :disabled="dossier.responses.length >= 16" @click="dossier.responses.push({ question: '', answer: '' })">Add response</button>
      <label>Caveat <textarea v-model.trim="dossier.caveat" class="pr-field" maxlength="1000" required></textarea></label>
    </fieldset>

    <fieldset class="stack editor-fields" :disabled="saving">
      <legend>Evidence for the factual dossier</legend>
      <label>Reveal explanation <textarea v-model.trim="draft.evidence.explanation" class="pr-field" maxlength="4000" required></textarea></label>
      <div class="field-grid">
        <label>Event date <input v-model.trim="draft.evidence.date" class="pr-field" maxlength="160" required /></label>
        <label>Location <input v-model.trim="draft.evidence.location" class="pr-field" maxlength="240" required /></label>
        <label>Verified on <input v-model="draft.evidence.verifiedOn" class="pr-field" type="date" required /></label>
      </div>
      <div v-for="(source, index) in draft.evidence.sources" :key="index" class="stack">
        <div class="field-grid">
          <label>Source {{ index + 1 }} name <input v-model.trim="source.name" class="pr-field" maxlength="240" required /></label>
          <label>Source {{ index + 1 }} URL <input v-model.trim="source.url" class="pr-field" type="url" maxlength="2048" required /></label>
        </div>
        <button v-if="draft.evidence.sources.length > 1 || draft.contributorProfileId" class="pr-btn secondary" type="button" @click="draft.evidence.sources.splice(index, 1)">
          Remove source {{ index + 1 }}
        </button>
      </div>
      <button class="pr-btn secondary" type="button" :disabled="draft.evidence.sources.length >= 16" @click="draft.evidence.sources.push({ name: '', url: '' })">Add source</button>
    </fieldset>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <div class="row">
      <button class="pr-btn" type="submit" :disabled="saving">{{ saving ? 'Saving…' : item ? 'Save round changes' : 'Create pending round' }}</button>
      <button class="pr-btn secondary" type="button" :disabled="saving" @click="emit('cancel')">Cancel</button>
    </div>
  </form>
</template>

<style scoped>
.editor-fields {
  min-width: 0;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 1rem;
}

legend {
  font-weight: 700;
}

.field-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
  gap: var(--space-3);
}

.field-with-action {
  display: flex;
  align-items: end;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.field-with-action label {
  flex: 1;
  min-width: min(100%, 14rem);
}
</style>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PrEmpty from '../../components/ui/PrEmpty.vue';
import PrLoading from '../../components/ui/PrLoading.vue';
import { useOperator } from '../../composables/useOperator';
import { operatorFetch } from '../../lib/operator';
import type { ContentItem } from '../../lib/operator-types';
import BeyondBeliefRoundEditor, {
  BEYOND_BELIEF_CONTENT_TYPE,
  ROUND_DIFFICULTIES,
  ROUND_RATINGS,
} from './BeyondBeliefRoundEditor.vue';
import BeyondBeliefRoundPreview from './BeyondBeliefRoundPreview.vue';

const { store } = useOperator();
const route = useRoute();
const router = useRouter();
const tabs = [
  { id: 'trivia', label: 'Trivia questions' },
  { id: 'prompts', label: 'Creative prompts' },
  { id: 'beyond-belief', label: 'Beyond Belief' },
  { id: 'vocabulary', label: 'Vocabulary' },
  { id: 'packs', label: 'Content packs' },
  { id: 'imports', label: 'Question imports' },
  { id: 'preview', label: 'Personalisation preview' },
  { id: 'review', label: 'Review queue' },
] as const;

const tab = computed(() => {
  const value = typeof route.query.tab === 'string' ? route.query.tab : 'trivia';
  return tabs.some((entry) => entry.id === value) ? value : 'trivia';
});

const search = ref('');
const categoryFilter = ref('any');
const difficultyFilter = ref('any');
const reviewFilter = ref('any');
const profileFilter = ref('any');
const bulkCategory = ref('');
const bulkDifficulty = ref('medium');
const bulkReviewStatus = ref('approved');
const importJson = ref('');
const page = ref(1);
const pageSize = 20;
const feedback = ref<Array<{ id: string; contentId: string; reason: string; note: string }>>([]);
const packsAvailability = ref<Array<{ id: string; name: string; eligibleCount: number; playable: boolean }>>([]);
const sampleBank = ref<Array<{ id: string; value: string }>>([]);
const selectedIds = ref<string[]>([]);
const editingId = ref<string | null>(null);
const editCategory = ref('');
const editDifficulty = ref('medium');
const editReview = ref('approved');
const roundEditor = ref<{ item: ContentItem | null } | null>(null);
const previewRoundId = ref<string | null>(null);
const roundActionId = ref<string | null>(null);
const roundError = ref('');
const roundMessage = ref('');
const items = ref<ContentItem[]>([]);
const vocabulary = ref<Array<{ id: string; term: string; meaning: string }>>([]);
const prompts = ref<Array<{ id: string; template: string }>>([]);
const previewPrompts = ref<Array<{ id: string; text: string }>>([]);
const importAmount = ref(5);
const importMessage = ref('');
const vocabTerm = ref('');
const vocabMeaning = ref('');
const promptTemplate = ref('Invent a ridiculous new hobby for {household_member}.');
const error = ref('');
const loadState = ref<'loading' | 'loaded' | 'error'>('loading');

const isBeyondBelief = computed(() => tab.value === 'beyond-belief');
const tabItems = computed(() => {
  const contentType = tab.value === 'trivia' ? 'trivia-question'
    : tab.value === 'prompts' ? 'creative-writing-prompt'
      : isBeyondBelief.value ? BEYOND_BELIEF_CONTENT_TYPE : null;
  return contentType ? items.value.filter((item) => item.contentType === contentType) : items.value;
});
const categories = computed(() => [...new Set(tabItems.value.map((item) => item.category))]);
const difficulties = computed(() => isBeyondBelief.value ? ROUND_DIFFICULTIES : ['children', ...ROUND_DIFFICULTIES, 'expert']);
const previewRound = computed(() => tabItems.value.find((item) => item.id === previewRoundId.value));

const filtered = computed(() => {
  const query = search.value.trim().toLowerCase();
  return tabItems.value.filter((item) => {
    if (categoryFilter.value !== 'any' && item.category !== categoryFilter.value) return false;
    if (difficultyFilter.value !== 'any' && item.difficulty !== difficultyFilter.value) return false;
    if (reviewFilter.value !== 'any' && item.reviewStatus !== reviewFilter.value) return false;
    if (profileFilter.value !== 'any' && item.contentRating !== profileFilter.value) return false;
    if (!query) return true;
    return JSON.stringify(item).toLowerCase().includes(query);
  });
});

const duplicateWarnings = computed(() => {
  const groups = new Map<string, string[]>();
  for (const item of tabItems.value) {
    const title = itemTitle(item).trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ');
    if (!title) continue;
    groups.set(title, [...(groups.get(title) ?? []), item.id]);
  }
  return [...groups.entries()].filter(([, ids]) => ids.length > 1);
});

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)));
const paged = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize));
const packs = computed(() => {
  const grouped = new Map<string, { attribution: string; license: string; count: number }>();
  for (const item of items.value) {
    const current = grouped.get(item.attribution) ?? { attribution: item.attribution, license: item.license, count: 0 };
    current.count += 1;
    grouped.set(item.attribution, current);
  }
  return [...grouped.values()];
});

function itemTitle(item: ContentItem) {
  return String(item.payload.subject ?? item.payload.prompt ?? item.payload.question ?? item.contentType);
}

async function openRoundEditor(item: ContentItem | null) {
  previewRoundId.value = null;
  roundMessage.value = '';
  roundError.value = '';
  roundEditor.value = { item };
  await nextTick();
  document.getElementById('round-editor-heading')?.focus();
}

async function openRoundPreview(item: ContentItem) {
  previewRoundId.value = item.id;
  await nextTick();
  document.getElementById('round-preview-heading')?.focus();
}

async function roundSaved(message: string) {
  roundEditor.value = null;
  roundMessage.value = message;
  await refresh();
}

async function reviewRound(item: ContentItem, reviewStatus: 'approved' | 'pending' | 'disabled') {
  if (roundActionId.value) return;
  roundActionId.value = item.id;
  roundError.value = '';
  roundMessage.value = '';
  try {
    const updated = await operatorFetch(`/api/operator/content/${encodeURIComponent(item.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ reviewStatus, enabled: reviewStatus !== 'disabled', flagged: false }),
    });
    if (updated === null) throw new Error('This round is no longer in the library.');
    roundMessage.value = reviewStatus === 'approved' ? 'Round approved.'
      : reviewStatus === 'disabled' ? 'Round disabled.' : 'Round is pending review.';
    await refresh();
  } catch (caught) {
    roundError.value = caught instanceof Error ? caught.message : 'Could not change the round’s review status.';
  } finally {
    roundActionId.value = null;
  }
}

async function refresh() {
  try {
    const library = await operatorFetch<{ items: ContentItem[] }>('/api/operator/content');
    items.value = library.items;
    vocabulary.value = (await operatorFetch<{ items: Array<{ id: string; term: string; meaning: string }> }>('/api/operator/vocabulary')).items;
    prompts.value = (await operatorFetch<{ items: Array<{ id: string; template: string }> }>('/api/operator/prompts')).items;
    feedback.value = (await operatorFetch<{ items: Array<{ id: string; contentId: string; reason: string; note: string }> }>('/api/operator/content/feedback')).items;
    packsAvailability.value = (await operatorFetch<{ packs: Array<{ id: string; name: string; eligibleCount: number; playable: boolean }> }>('/api/operator/quiz-packs')).packs;
    sampleBank.value = (await operatorFetch<{ tiles: Array<{ id: string; value: string }> }>('/api/operator/word-bank-preview')).tiles;
    error.value = '';
    loadState.value = 'loaded';
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'Could not load content.';
    loadState.value = 'error';
  }
}

async function toggleEnabled(item: ContentItem) {
  await operatorFetch(`/api/operator/content/${item.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ enabled: !item.enabled, reviewStatus: item.enabled ? 'disabled' : 'approved' }),
  });
  await refresh();
}

async function approveItem(item: ContentItem) {
  await operatorFetch(`/api/operator/content/${item.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ reviewStatus: 'approved', flagged: false, enabled: true }),
  });
  await refresh();
}

function startEdit(item: ContentItem) {
  editingId.value = item.id;
  editCategory.value = item.category;
  editDifficulty.value = item.difficulty ?? 'medium';
  editReview.value = item.reviewStatus ?? 'approved';
}

async function saveEdit() {
  if (!editingId.value) return;
  await operatorFetch(`/api/operator/content/${editingId.value}`, {
    method: 'PATCH',
    body: JSON.stringify({
      category: editCategory.value,
      difficulty: editDifficulty.value,
      reviewStatus: editReview.value,
    }),
  });
  editingId.value = null;
  await refresh();
}

async function bulkApprove() {
  if (!selectedIds.value.length) return;
  if (!window.confirm(`Approve ${selectedIds.value.length} selected items?`)) return;
  await operatorFetch('/api/operator/content/bulk-review', {
    method: 'POST',
    body: JSON.stringify({ ids: selectedIds.value, reviewStatus: 'approved', confirm: true }),
  });
  selectedIds.value = [];
  await refresh();
}

async function bulkClassify() {
  if (!selectedIds.value.length) return;
  if (!window.confirm(`Update classification for ${selectedIds.value.length} selected items?`)) return;
  await operatorFetch('/api/operator/content/bulk-classify', {
    method: 'POST',
    body: JSON.stringify({
      ids: selectedIds.value,
      category: bulkCategory.value || undefined,
      difficulty: bulkDifficulty.value,
      reviewStatus: bulkReviewStatus.value,
      confirm: true,
    }),
  });
  selectedIds.value = [];
  await refresh();
}

async function exportLibrary() {
  const payload = await operatorFetch<{ items: ContentItem[] }>('/api/operator/content/export');
  const blob = new window.Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'playroom-content-export.json';
  link.click();
  window.URL.revokeObjectURL(url);
}

async function importLibrary() {
  const parsed = JSON.parse(importJson.value) as { items?: ContentItem[] } | ContentItem[];
  const itemsToImport = Array.isArray(parsed) ? parsed : (parsed.items ?? []);
  await operatorFetch('/api/operator/content/import', {
    method: 'POST',
    body: JSON.stringify({ items: itemsToImport }),
  });
  importJson.value = '';
  await refresh();
}

async function markReviewed(id: string) {
  await operatorFetch(`/api/operator/content/feedback/${id}/reviewed`, { method: 'POST', body: '{}' });
  await refresh();
}

async function importQuestions() {
  const progress = await operatorFetch<{ message: string | null }>('/api/operator/content/opentdb', {
    method: 'POST',
    body: JSON.stringify({ amount: importAmount.value }),
  });
  importMessage.value = progress.message ?? 'Import finished.';
  await refresh();
}

async function saveVocabulary() {
  await operatorFetch('/api/operator/vocabulary', {
    method: 'POST',
    body: JSON.stringify({ term: vocabTerm.value, meaning: vocabMeaning.value }),
  });
  vocabTerm.value = '';
  vocabMeaning.value = '';
  await refresh();
}

async function savePrompt() {
  await operatorFetch('/api/operator/prompts', {
    method: 'POST',
    body: JSON.stringify({
      template: promptTemplate.value,
      contentRating: 'all-ages',
      tags: ['personalised-humour'],
      enabled: true,
    }),
  });
  await refresh();
}

async function previewPersonalisation() {
  const payload = await operatorFetch<{ prompts: Array<{ id: string; text: string }> }>(
    '/api/operator/personalisation/preview',
    { method: 'POST', body: '{}' },
  );
  previewPrompts.value = payload.prompts;
}

async function skipPrompt(promptId: string) {
  await operatorFetch('/api/operator/personalisation/skip', {
    method: 'POST',
    body: JSON.stringify({ promptId }),
  });
  await previewPersonalisation();
}

function setTab(id: string) {
  page.value = 1;
  void router.replace({ query: { tab: id } });
}

onMounted(() => {
  void refresh();
});

watch([search, categoryFilter, difficultyFilter, reviewFilter, profileFilter], () => {
  page.value = 1;
});

watch(tab, () => {
  page.value = 1;
  categoryFilter.value = 'any';
  difficultyFilter.value = 'any';
  selectedIds.value = [];
  editingId.value = null;
  roundEditor.value = null;
  previewRoundId.value = null;
  roundError.value = '';
  roundMessage.value = '';
});
</script>

<template>
  <header>
    <h1 class="page-title">Content library</h1>
    <p class="muted">Imported questions stay on this Mac and can be used offline. Open Trivia DB content is CC BY-SA 4.0.</p>
  </header>
  <p v-if="error" class="error">{{ error }}</p>
  <PrLoading v-if="loadState === 'loading'" label="Loading content library…" />
  <p>
    <template v-if="store.publicState?.matchingContentCount !== null">
      Shake It! currently has {{ store.publicState?.matchingContentCount }} matching questions for the active session.
    </template>
    <template v-else>
      Matching-question counts appear after the host configures Shake It!.
    </template>
  </p>

  <div class="row">
    <button
      v-for="entry in tabs"
      :key="entry.id"
      class="pr-btn secondary"
      type="button"
      :aria-pressed="tab === entry.id"
      @click="setTab(entry.id)"
    >
      {{ entry.label }}
    </button>
  </div>

  <section v-if="tab === 'trivia' || tab === 'prompts' || isBeyondBelief" class="pr-card">
    <template v-if="isBeyondBelief">
      <h2>Beyond Belief rounds</h2>
      <p class="muted">Manage one factual and two invented dossiers per round. Only approved, enabled rounds can be played.</p>
      <button class="pr-btn" type="button" :disabled="!!roundEditor" @click="openRoundEditor(null)">New round</button>
    </template>
    <input v-model="search" class="pr-field" aria-label="Search content" placeholder="Search content" />
    <select v-model="categoryFilter" class="pr-field" aria-label="Filter by category">
      <option value="any">Any category</option>
      <option v-for="category in categories" :key="category" :value="category">{{ category }}</option>
    </select>
    <select v-model="difficultyFilter" class="pr-field" aria-label="Filter by difficulty">
      <option value="any">Any difficulty</option>
      <option v-for="difficulty in difficulties" :key="difficulty" :value="difficulty">
        {{ difficulty.charAt(0).toUpperCase() + difficulty.slice(1) }}
      </option>
    </select>
    <select v-model="reviewFilter" class="pr-field" aria-label="Filter by review status">
      <option value="any">Any review status</option>
      <option value="pending">Pending review</option>
      <option value="approved">Approved</option>
      <option value="flagged">Flagged</option>
      <option value="disabled">Disabled</option>
    </select>
    <select v-model="profileFilter" class="pr-field" aria-label="Filter by content profile">
      <option value="any">Any content profile</option>
      <option v-for="rating in ROUND_RATINGS" :key="rating.value" :value="rating.value">{{ rating.label }}</option>
    </select>
    <p v-if="loadState === 'loaded'">{{ filtered.length }} item{{ filtered.length === 1 ? '' : 's' }}</p>
    <p v-if="duplicateWarnings.length" class="muted">{{ duplicateWarnings.length }} duplicate title group{{ duplicateWarnings.length === 1 ? '' : 's' }} need review.</p>
    <template v-if="!isBeyondBelief">
      <button class="pr-btn" type="button" :disabled="selectedIds.length === 0" @click="bulkApprove">Approve selected</button>
      <input v-model="bulkCategory" class="pr-field" placeholder="Bulk category" />
      <select v-model="bulkDifficulty" class="pr-field">
        <option value="children">Children</option>
        <option value="easy">Easy</option>
        <option value="medium">Medium</option>
        <option value="hard">Hard</option>
        <option value="expert">Expert</option>
      </select>
      <select v-model="bulkReviewStatus" class="pr-field">
        <option value="pending">Pending review</option>
        <option value="approved">Approved</option>
        <option value="flagged">Flagged</option>
        <option value="disabled">Disabled</option>
      </select>
      <button class="pr-btn secondary" type="button" :disabled="selectedIds.length === 0" @click="bulkClassify">Classify selected</button>
    </template>
    <button class="pr-btn secondary" type="button" @click="exportLibrary">Export library</button>
    <textarea v-model="importJson" class="pr-field" aria-label="Library import JSON" placeholder="Paste exported JSON to import"></textarea>
    <button class="pr-btn secondary" type="button" :disabled="!importJson.trim()" @click="importLibrary">Import library</button>
    <template v-if="isBeyondBelief">
      <p v-if="roundError" class="error" role="alert">{{ roundError }}</p>
      <p v-if="roundMessage" role="status">{{ roundMessage }}</p>
      <BeyondBeliefRoundEditor
        v-if="roundEditor"
        :key="roundEditor.item?.id ?? 'new'"
        :item="roundEditor.item"
        @cancel="roundEditor = null"
        @saved="roundSaved"
      />
      <template v-else-if="previewRound">
        <BeyondBeliefRoundPreview :key="previewRound.id" :item="previewRound" @close="previewRoundId = null" />
        <div class="row">
          <button
            v-if="previewRound.reviewStatus !== 'approved' || !previewRound.enabled"
            class="pr-btn"
            type="button"
            :disabled="!!roundActionId"
            @click="reviewRound(previewRound, 'approved')"
          >
            Approve round
          </button>
          <button
            v-if="previewRound.reviewStatus !== 'pending'"
            class="pr-btn secondary"
            type="button"
            :disabled="!!roundActionId"
            @click="reviewRound(previewRound, 'pending')"
          >
            Return to review
          </button>
          <button
            v-if="previewRound.reviewStatus !== 'disabled' || previewRound.enabled"
            class="pr-btn secondary"
            type="button"
            :disabled="!!roundActionId"
            @click="reviewRound(previewRound, 'disabled')"
          >
            Disable round
          </button>
        </div>
      </template>
      <PrEmpty v-if="loadState === 'loaded' && filtered.length === 0" title="No matching rounds" body="Create a round or change the search and filters." />
      <article v-for="item in paged" :key="item.id" class="pr-card round-summary">
        <h3>{{ itemTitle(item) }}</h3>
        <p>{{ item.category }} · {{ item.difficulty ?? '—' }} · {{ ROUND_RATINGS.find((rating) => rating.value === item.contentRating)?.label ?? '—' }}</p>
        <p class="muted">Review: {{ item.reviewStatus ?? 'pending' }} · {{ item.enabled ? 'Enabled' : 'Disabled' }} · {{ item.payload.scenario ? 'Scenario' : 'Fact round' }} · Used {{ item.usageCount ?? 0 }}</p>
        <div class="row">
          <button class="pr-btn secondary" type="button" :disabled="!!roundEditor || !!roundActionId" @click="openRoundPreview(item)">Review &amp; preview</button>
          <button class="pr-btn secondary" type="button" :disabled="!!roundEditor || !!roundActionId" @click="openRoundEditor(item)">Edit round</button>
        </div>
      </article>
    </template>
    <template v-else>
      <div v-if="editingId" class="pr-card">
        <input v-model="editCategory" class="pr-field" />
        <select v-model="editDifficulty" class="pr-field">
          <option value="children">Children</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
          <option value="expert">Expert</option>
        </select>
        <select v-model="editReview" class="pr-field">
          <option value="pending">Pending review</option>
          <option value="approved">Approved</option>
          <option value="flagged">Flagged</option>
          <option value="disabled">Disabled</option>
        </select>
        <button class="pr-btn" type="button" @click="saveEdit">Save classification</button>
      </div>
      <PrEmpty v-if="loadState === 'loaded' && filtered.length === 0" title="No matching content" body="Try another search or import more questions." />
      <table v-else class="table">
        <thead>
          <tr>
            <th></th>
            <th>Item</th>
            <th>Category</th>
            <th>Difficulty</th>
            <th>Review</th>
            <th>Source</th>
            <th>Used</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in paged" :key="item.id">
            <td><input v-model="selectedIds" type="checkbox" :value="item.id" /></td>
            <td>
              {{ itemTitle(item) }}
              <p v-if="item.contentType === 'trivia-question'" class="muted">
                Answer: {{ item.payload.correctAnswer }} · {{ item.payload.explanation ?? 'No explanation' }}
              </p>
            </td>
            <td>{{ item.category }}</td>
            <td>{{ item.difficulty ?? '—' }}</td>
            <td>{{ item.reviewStatus ?? 'approved' }}</td>
            <td>{{ item.provider }} · {{ item.license }}</td>
            <td>{{ item.usageCount ?? 0 }}</td>
            <td>
              {{ item.enabled ? 'Enabled' : 'Disabled' }}
              <button class="pr-btn secondary" type="button" @click="toggleEnabled(item)">
                {{ item.enabled ? 'Disable' : 'Enable' }}
              </button>
              <button class="pr-btn secondary" type="button" @click="approveItem(item)">Approve</button>
              <button class="pr-btn secondary" type="button" @click="startEdit(item)">Edit</button>
            </td>
          </tr>
        </tbody>
      </table>
    </template>
    <div class="row">
      <button class="pr-btn secondary" type="button" :disabled="page <= 1" @click="page -= 1">Previous</button>
      <span>Page {{ page }} of {{ pageCount }}</span>
      <button class="pr-btn secondary" type="button" :disabled="page >= pageCount" @click="page += 1">Next</button>
    </div>
  </section>

  <section v-else-if="tab === 'vocabulary'" class="pr-card">
    <input v-model="vocabTerm" class="pr-field" placeholder="Term" />
    <input v-model="vocabMeaning" class="pr-field" placeholder="Meaning" />
    <button class="pr-btn" type="button" @click="saveVocabulary">Save vocabulary</button>
    <PrEmpty v-if="loadState === 'loaded' && vocabulary.length === 0" title="No custom vocabulary" body="Add household words that games can reuse later." />
    <ul>
      <li v-for="item in vocabulary" :key="item.id">{{ item.term }} — {{ item.meaning }}</li>
    </ul>
  </section>

  <section v-else-if="tab === 'packs'" class="pr-card">
    <article v-for="pack in packsAvailability" :key="pack.id">
      <strong>{{ pack.name }}</strong>
      <p class="muted">{{ pack.eligibleCount }} approved eligible questions · {{ pack.playable ? 'Playable' : 'Not enough approved questions' }}</p>
    </article>
    <PrEmpty v-if="loadState === 'loaded' && packs.length === 0" title="No content packs" body="Starter and imported packs appear here." />
    <article v-for="pack in packs" :key="pack.attribution">
      <strong>{{ pack.attribution }}</strong>
      <p class="muted">{{ pack.license }} · {{ pack.count }} items</p>
    </article>
  </section>

  <section v-else-if="tab === 'imports'" class="pr-card">
    <p>Open Trivia DB questions are imported on the server and then used offline. Attribution: Open Trivia DB, CC BY-SA 4.0.</p>
    <input v-model.number="importAmount" class="pr-field" type="number" min="1" max="50" />
    <button class="pr-btn" type="button" @click="importQuestions">Import questions</button>
    <p v-if="importMessage">{{ importMessage }}</p>
    <h2>Custom prompts</h2>
    <input v-model="promptTemplate" class="pr-field" />
    <button class="pr-btn secondary" type="button" @click="savePrompt">Save prompt</button>
    <ul>
      <li v-for="prompt in prompts" :key="prompt.id">{{ prompt.template }}</li>
    </ul>
  </section>

  <section v-else-if="tab === 'review'" class="pr-card">
    <PrEmpty v-if="feedback.length === 0" title="No items waiting for review" body="Flags from the host appear here. Flagged content is not deleted automatically." />
    <article v-for="entry in feedback" :key="entry.id">
      <strong>{{ entry.contentId }}</strong>
      <p>{{ entry.reason }} {{ entry.note }}</p>
      <button class="pr-btn secondary" type="button" @click="markReviewed(entry.id)">Mark reviewed</button>
    </article>
  </section>

  <section v-else class="pr-card">
    <button class="pr-btn" type="button" @click="previewPersonalisation">Preview prompts</button>
    <h2>Sample word bank</h2>
    <p>{{ sampleBank.map((tile) => tile.value).join(', ') }}</p>
    <PrEmpty v-if="previewPrompts.length === 0" title="No preview yet" body="Preview uses consenting household profiles and current players." />
    <ul>
      <li v-for="prompt in previewPrompts" :key="prompt.id">
        {{ prompt.text }}
        <button class="pr-btn secondary" type="button" @click="skipPrompt(prompt.id)">Skip</button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.round-summary h3,
.round-summary p {
  margin: 0;
  overflow-wrap: anywhere;
}

.table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  text-align: left;
  padding: 10px 8px;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}
</style>

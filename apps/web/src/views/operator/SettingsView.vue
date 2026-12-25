<script setup lang="ts">
import { CONTENT_PROFILES, CONTENT_TAGS, type ContentProfileId, type ContentTag } from '@playroom/shared';
import { onMounted, ref, watch } from 'vue';
import PrDialog from '../../components/ui/PrDialog.vue';
import PrLoading from '../../components/ui/PrLoading.vue';
import { useOperator } from '../../composables/useOperator';
import { screenLabel } from '../../lib/labels';
import { operatorFetch } from '../../lib/operator';

const { store, setAdvertisedUrl, setNetwork } = useOperator();
const section = ref<'general' | 'content' | 'audio' | 'network' | 'appearance' | 'data'>('general');
const contentProfile = ref<ContentProfileId>('all-ages');
const customTags = ref<ContentTag[]>([]);
const advertisedDraft = ref('');
const backupPath = ref('');
const restorePath = ref('');
const confirmRestore = ref(false);
const audioVolume = ref(Number(localStorage.getItem('playroom.audioVolume') ?? '0.8'));
const density = ref(localStorage.getItem('playroom.density') ?? 'comfortable');
const error = ref('');
const preferencesState = ref<'loading' | 'loaded' | 'error'>('loading');

async function loadPreferences() {
  const preferences = await operatorFetch<{ profileId: ContentProfileId; customTags: ContentTag[] }>(
    '/api/operator/preferences',
  );
  contentProfile.value = preferences.profileId;
  customTags.value = preferences.customTags;
  preferencesState.value = 'loaded';
}

async function savePreferences() {
  await operatorFetch('/api/operator/preferences', {
    method: 'PUT',
    body: JSON.stringify({ profileId: contentProfile.value, customTags: customTags.value }),
  });
}

function toggleTag(tag: ContentTag) {
  customTags.value = customTags.value.includes(tag)
    ? customTags.value.filter((entry) => entry !== tag)
    : [...customTags.value, tag];
}

function saveAudio() {
  localStorage.setItem('playroom.audioVolume', String(audioVolume.value));
}

function saveAppearance() {
  localStorage.setItem('playroom.density', density.value);
  document.documentElement.dataset.density = density.value;
}

async function backupDatabase() {
  const payload = await operatorFetch<{ backupPath: string }>('/api/operator/database/backup', {
    method: 'POST',
    body: '{}',
  });
  backupPath.value = payload.backupPath;
}

async function restoreDatabase() {
  confirmRestore.value = false;
  await operatorFetch('/api/operator/database/restore', {
    method: 'POST',
    body: JSON.stringify({ backupPath: restorePath.value, confirm: true }),
  });
}

function applyInterface(iface: string) {
  setNetwork({ mode: 'interface', iface });
}

onMounted(() => {
  document.documentElement.dataset.density = density.value;
  void loadPreferences().catch((caught) => {
    error.value = caught instanceof Error ? caught.message : 'Could not load settings.';
    preferencesState.value = 'error';
  });
});

watch(
  () => store.diagnostics?.advertisedBaseUrl,
  (value) => {
    if (value) advertisedDraft.value = value;
  },
  { immediate: true },
);
</script>

<template>
  <header>
    <h1 class="page-title">Settings</h1>
    <p class="muted">These controls stay on this Mac. Destructive actions ask for confirmation.</p>
  </header>
  <p v-if="error" class="error">{{ error }}</p>

  <div class="row">
    <button v-for="entry in [['general', 'General'], ['content', 'Content'], ['audio', 'Audio'], ['network', 'Network'], ['appearance', 'Appearance'], ['data', 'Data']]" :key="entry[0]" class="pr-btn secondary" type="button" @click="section = entry[0] as typeof section">
      {{ entry[1] }}
    </button>
  </div>

  <section v-if="section === 'general'" class="pr-card">
    <h2>General</h2>
    <p>Playroom runs on this Mac and serves phones over the local network. Production uses port 7420.</p>
    <p>Current session screen: {{ screenLabel(store.publicState?.screen) }}</p>
  </section>

  <section v-else-if="section === 'content'" class="pr-card">
    <h2>Content preferences</h2>
    <PrLoading v-if="preferencesState === 'loading'" label="Loading content preferences…" />
    <template v-else-if="preferencesState === 'loaded'">
      <p>Choose who questions and prompts are for. Custom mode lets you pick individual topics.</p>
      <select v-model="contentProfile" class="pr-field">
        <option v-for="profile in CONTENT_PROFILES" :key="profile" :value="profile">{{ profile }}</option>
      </select>
      <div v-if="contentProfile === 'custom'" class="row">
        <button
          v-for="tag in CONTENT_TAGS"
          :key="tag"
          class="pr-btn secondary"
          type="button"
          @click="toggleTag(tag)"
        >
          {{ customTags.includes(tag) ? '✓ ' : '' }}{{ tag }}
        </button>
      </div>
      <button class="pr-btn" type="button" @click="savePreferences">Save content preferences</button>
    </template>
  </section>

  <section v-else-if="section === 'audio'" class="pr-card">
    <h2>Audio</h2>
    <p>Television volume during Shake It! is controlled by the host. This stores a preferred starting level on this Mac.</p>
    <input v-model.number="audioVolume" class="pr-field" type="range" min="0" max="1" step="0.1" />
    <button class="pr-btn" type="button" @click="saveAudio">Save audio preference</button>
  </section>

  <section v-else-if="section === 'network'" class="pr-card">
    <h2>Network</h2>
    <p>Playroom advertises a LAN address automatically. Use an interface or custom URL only if phones will join from a different network.</p>
    <p>Mode: {{ store.diagnostics?.networkMode }}</p>
    <p>Advertised URL: {{ store.diagnostics?.advertisedBaseUrl }}</p>
    <div class="row">
      <button class="pr-btn secondary" type="button" @click="setNetwork({ mode: 'automatic' })">Use automatic selection</button>
      <button class="pr-btn secondary" type="button" @click="setNetwork({ mode: 'local-only' })">Use local-only mode</button>
    </div>
    <div class="row">
      <button
        v-for="entry in store.diagnostics?.detectedAddresses ?? []"
        :key="`${entry.iface}-${entry.address}`"
        class="pr-btn secondary"
        type="button"
        @click="applyInterface(entry.iface)"
      >
        {{ entry.iface }} · {{ entry.address }}
      </button>
    </div>
    <input v-model="advertisedDraft" class="pr-field" />
    <button class="pr-btn" type="button" @click="setAdvertisedUrl(advertisedDraft)">Save advertised URL</button>
    <p v-for="warning in store.diagnostics?.networkWarnings ?? []" :key="warning" class="error">{{ warning }}</p>
  </section>

  <section v-else-if="section === 'appearance'" class="pr-card">
    <h2>Appearance</h2>
    <p>Comfortable spacing is the default. Compact fits more information on a smaller Mac window.</p>
    <select v-model="density" class="pr-field">
      <option value="comfortable">Comfortable</option>
      <option value="compact">Compact</option>
    </select>
    <button class="pr-btn" type="button" @click="saveAppearance">Save appearance</button>
  </section>

  <section v-else class="pr-card">
    <h2>Data and backups</h2>
    <p>Backups stay on this Mac. Restore replaces household, content, and preferences, and asks for confirmation first.</p>
    <button class="pr-btn" type="button" @click="backupDatabase">Create backup</button>
    <p v-if="backupPath">Backup saved to {{ backupPath }}</p>
    <input v-model="restorePath" class="pr-field" placeholder="Backup path" />
    <button class="pr-btn danger" type="button" @click="confirmRestore = true">Restore backup</button>
  </section>

  <PrDialog
    :open="confirmRestore"
    title="Restore this backup?"
    confirm-label="Restore backup"
    danger
    @cancel="confirmRestore = false"
    @confirm="restoreDatabase"
  >
    <p>Restore replaces the local Playroom database. Household and content on this Mac will change.</p>
  </PrDialog>
</template>

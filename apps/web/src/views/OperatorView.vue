<script setup lang="ts">
import { CONTENT_PROFILES, CONTENT_TAGS, RELATIONSHIP_TYPES, type ContentProfileId, type ContentTag } from '@playroom/shared';
import { computed, onMounted, ref, watch } from 'vue';
import AvatarMark from '../components/AvatarMark.vue';
import { usePlayroom } from '../composables/usePlayroom';
import { operatorFetch } from '../lib/operator';
import { writeOperatorToken } from '../lib/storage';

interface HouseholdProfile {
  id: string;
  name: string;
  avatar?: string;
  nicknames: string[];
  kind: 'person' | 'pet';
  petSpecies: string | null;
  ageClassification: string;
  hobbies: string[];
  personality: string[];
  habits: string[];
  favouriteSayings: string[];
  runningJokes: string[];
  customVocabulary: string[];
  personalisationConsent: boolean;
  excludedTopics: string[];
  privateNotes: string;
}

interface HouseholdRelationship {
  id: string;
  fromProfileId: string;
  toProfileId: string;
  type: string;
}

interface ContentItem {
  id: string;
  contentType: string;
  category: string;
  enabled: boolean;
  flagged: boolean;
  payload: Record<string, unknown>;
}

const { store, resetSession, setAdvertisedUrl, setNetwork, simulateJoin, simulateDisconnect, simulateReconnect } =
  usePlayroom('operator');
const advertisedDraft = ref('');
const copiedUrl = ref('');
const localHealth = ref<'checking' | 'ok' | 'failed'>('checking');
const showRawSockets = ref(false);
const operatorTokenDraft = ref('');
const householdId = ref<string | undefined>(undefined);
const householdAvatar = ref('🦊');
const householdNotes = ref('');
const householdName = ref('');
const householdKind = ref<'person' | 'pet'>('person');
const petSpecies = ref('');
const nicknames = ref('');
const ageClassification = ref('unspecified');
const hobbies = ref('');
const personality = ref('');
const habits = ref('');
const favouriteSayings = ref('');
const runningJokes = ref('');
const customVocabulary = ref('');
const personalisationConsent = ref(true);
const excludedTopics = ref('');
const household = ref<{ profiles: HouseholdProfile[]; relationships: HouseholdRelationship[] }>({
  profiles: [],
  relationships: [],
});
const relationshipFrom = ref('');
const relationshipTo = ref('');
const relationshipType = ref<(typeof RELATIONSHIP_TYPES)[number]>('friend');
const contentProfile = ref<ContentProfileId>('all-ages');
const customTags = ref<ContentTag[]>([]);
const contentItems = ref<ContentItem[]>([]);
const contentSearch = ref('');
const importAmount = ref(5);
const importMessage = ref('');
const vocabTerm = ref('');
const vocabMeaning = ref('');
const promptTemplate = ref('Invent a ridiculous new hobby for {household_member}.');
const previewPrompts = ref<Array<{ id: string; text: string }>>([]);
const backupPath = ref('');
const restorePath = ref('');
const operatorError = ref('');

watch(
  () => store.diagnostics?.advertisedBaseUrl,
  (value) => {
    if (value) {
      advertisedDraft.value = value;
    }
  },
  { immediate: true },
);

const addresses = computed(() => store.diagnostics?.detectedAddresses ?? []);
const discovered = computed(() => store.diagnostics?.discoveredInterfaces ?? []);
const players = computed(() => store.publicState?.players ?? []);
const connectedPlayers = computed(() => players.value.filter((player) => player.connected));
const disconnectedPlayers = computed(() => players.value.filter((player) => !player.connected));
const hostLabel = computed(() => {
  if (!store.publicState?.host.playerId) {
    return 'Waiting for the first player';
  }
  return store.publicState.host.connected ? 'Host connected' : 'Host disconnected';
});

function formatTime(value: number | null | undefined) {
  if (!value) {
    return 'Not recorded';
  }
  return new Date(value).toLocaleString();
}

function modeLabel(mode: string | undefined) {
  if (mode === 'interface') return 'Manual interface';
  if (mode === 'custom') return 'Custom advertised URL';
  if (mode === 'local-only') return 'Local-only development';
  return 'Automatic selection';
}

async function copyUrl(value: string) {
  await navigator.clipboard.writeText(value);
  copiedUrl.value = value;
}

async function refreshManagement() {
  if (!store.diagnostics) {
    return;
  }
  try {
    household.value = await operatorFetch('/api/operator/household');
    const preferences = await operatorFetch<{ profileId: ContentProfileId; customTags: ContentTag[] }>(
      '/api/operator/preferences',
    );
    contentProfile.value = preferences.profileId;
    customTags.value = preferences.customTags;
    const library = await operatorFetch<{ items: ContentItem[] }>(
      `/api/operator/content?search=${encodeURIComponent(contentSearch.value)}`,
    );
    contentItems.value = library.items;
    operatorError.value = '';
  } catch (error) {
    operatorError.value = error instanceof Error ? error.message : 'Could not load operator data.';
  }
}

onMounted(() => {
  void refreshManagement();
  void fetch('/api/health')
    .then((response) => {
      localHealth.value = response.ok ? 'ok' : 'failed';
    })
    .catch(() => {
      localHealth.value = 'failed';
    });
});

watch(
  () => store.diagnostics,
  () => {
    void refreshManagement();
  },
);

function applyInterface(iface: string) {
  setNetwork({ mode: 'interface', iface });
}

function saveOperatorToken() {
  writeOperatorToken(operatorTokenDraft.value.trim());
  window.location.reload();
}

function launchScreen() {
  window.open('/screen', 'playroom-screen');
}

function splitList(value: string): string[] {
  return value.split(',').map((entry) => entry.trim()).filter(Boolean);
}

function editHousehold(profile: HouseholdProfile) {
  householdId.value = profile.id;
  householdAvatar.value = profile.avatar ?? '🦊';
  householdNotes.value = profile.privateNotes;
  householdName.value = profile.name;
  householdKind.value = profile.kind;
  petSpecies.value = profile.petSpecies ?? '';
  nicknames.value = profile.nicknames.join(', ');
  ageClassification.value = profile.ageClassification;
  hobbies.value = profile.hobbies.join(', ');
  personality.value = profile.personality.join(', ');
  habits.value = profile.habits.join(', ');
  favouriteSayings.value = profile.favouriteSayings.join(', ');
  runningJokes.value = profile.runningJokes.join(', ');
  customVocabulary.value = profile.customVocabulary.join(', ');
  personalisationConsent.value = profile.personalisationConsent;
  excludedTopics.value = profile.excludedTopics.join(', ');
}

async function saveHousehold() {
  await operatorFetch('/api/operator/household/profiles', {
    method: 'POST',
    body: JSON.stringify({
      id: householdId.value,
      name: householdName.value,
      avatar: householdAvatar.value,
      kind: householdKind.value,
      privateNotes: householdNotes.value,
      petSpecies: householdKind.value === 'pet' ? petSpecies.value : null,
      nicknames: splitList(nicknames.value),
      ageClassification: ageClassification.value,
      hobbies: splitList(hobbies.value),
      personality: splitList(personality.value),
      habits: splitList(habits.value),
      favouriteSayings: splitList(favouriteSayings.value),
      runningJokes: splitList(runningJokes.value),
      customVocabulary: splitList(customVocabulary.value),
      personalisationConsent: personalisationConsent.value,
      excludedTopics: splitList(excludedTopics.value),
    }),
  });
  householdId.value = undefined;
  householdAvatar.value = '🦊';
  householdNotes.value = '';
  householdName.value = '';
  petSpecies.value = '';
  nicknames.value = '';
  hobbies.value = '';
  personality.value = '';
  habits.value = '';
  favouriteSayings.value = '';
  runningJokes.value = '';
  customVocabulary.value = '';
  excludedTopics.value = '';
  await refreshManagement();
}

async function saveRelationship() {
  await operatorFetch('/api/operator/household/relationships', {
    method: 'POST',
    body: JSON.stringify({
      fromProfileId: relationshipFrom.value,
      toProfileId: relationshipTo.value,
      type: relationshipType.value,
    }),
  });
  await refreshManagement();
}

async function savePreferences() {
  await operatorFetch('/api/operator/preferences', {
    method: 'PUT',
    body: JSON.stringify({ profileId: contentProfile.value, customTags: customTags.value }),
  });
}

async function importQuestions() {
  const progress = await operatorFetch<{ message: string | null }>('/api/operator/content/opentdb', {
    method: 'POST',
    body: JSON.stringify({ amount: importAmount.value }),
  });
  importMessage.value = progress.message ?? 'Import finished.';
  await refreshManagement();
}

async function saveVocabulary() {
  await operatorFetch('/api/operator/vocabulary', {
    method: 'POST',
    body: JSON.stringify({ term: vocabTerm.value, meaning: vocabMeaning.value }),
  });
  vocabTerm.value = '';
  vocabMeaning.value = '';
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

async function backupDatabase() {
  const payload = await operatorFetch<{ backupPath: string }>('/api/operator/database/backup', {
    method: 'POST',
    body: '{}',
  });
  backupPath.value = payload.backupPath;
}

async function restoreDatabase() {
  if (!window.confirm('Restore will replace the local Playroom database. Continue?')) {
    return;
  }
  await operatorFetch('/api/operator/database/restore', {
    method: 'POST',
    body: JSON.stringify({ backupPath: restorePath.value, confirm: true }),
  });
}

function toggleTag(tag: ContentTag) {
  customTags.value = customTags.value.includes(tag)
    ? customTags.value.filter((entry) => entry !== tag)
    : [...customTags.value, tag];
}
</script>

<template>
  <main class="shell operator">
    <header class="top">
      <div>
        <p class="muted">Mac operator</p>
        <h1 class="display">Playroom</h1>
      </div>
      <div class="status">
        <span class="status-dot" :class="{ off: store.connection !== 'connected' }" />
        {{ store.connection }}
      </div>
    </header>

    <p v-if="store.lastError || operatorError" class="error">{{ store.lastError || operatorError }}</p>

    <section v-if="!store.diagnostics" class="panel pad">
      <h2>Operator access</h2>
      <p class="muted">
        Open this page on the Mac, or paste the operator token printed in the server log.
      </p>
      <input v-model="operatorTokenDraft" class="field" placeholder="Operator token" />
      <button class="btn" type="button" @click="saveOperatorToken">Unlock dashboard</button>
    </section>

    <template v-else>
      <section class="grid">
        <article class="panel pad">
          <h2>System status</h2>
          <p>Server running on {{ store.diagnostics.bindHost }}:{{ store.diagnostics.bindPort }}</p>
          <p>Listening port {{ store.diagnostics.publicPort }}</p>
          <p>{{ store.diagnostics.health.listeningOnLan ? 'Listening on LAN interfaces' : 'Bound to a local address only' }}</p>
          <p>{{ store.diagnostics.health.advertisedAddressValid ? 'Advertised address is usable for the current mode' : 'No suitable LAN advertised address' }}</p>
          <p>Local HTTP health: {{ localHealth === 'ok' ? 'reachable from this Mac' : localHealth === 'failed' ? 'local check failed' : 'checking' }}</p>
          <p>{{ store.diagnostics.health.remoteClientObserved ? `Remote client observed from ${store.diagnostics.lastRemoteClientAddress}` : 'No remote client connection observed yet' }}</p>
          <p>Physical player connection not yet verified</p>
          <p class="muted">A local health check does not prove that a phone can reach this Mac.</p>
          <p class="muted">Local network only. Sensor APIs need trusted HTTPS later.</p>
          <button class="btn" type="button" @click="launchScreen">Launch television display</button>
        </article>

        <article class="panel pad">
          <h2>Advertised address</h2>
          <p>Mode: {{ modeLabel(store.diagnostics.networkMode) }}</p>
          <p>Selected interface: {{ store.diagnostics.selectedInterface ?? 'None' }}{{ store.diagnostics.selectedInterfaceKind ? ` · ${store.diagnostics.selectedInterfaceKind}` : '' }}</p>
          <p>Advertised URL: <code>{{ store.diagnostics.advertisedBaseUrl }}</code></p>
          <p>Player connection URL: <code>{{ store.diagnostics.playerJoinUrl }}</code></p>
          <p>Last network change: {{ formatTime(store.diagnostics.lastNetworkChangeAt) }}</p>
          <p class="muted">QR codes use the advertised URL, not this browser’s address bar.</p>
          <div class="addresses">
            <button class="btn secondary" type="button" @click="setNetwork({ mode: 'automatic' })">Use automatic selection</button>
            <button class="btn secondary" type="button" @click="setNetwork({ mode: 'local-only' })">Use local-only mode</button>
          </div>
          <div class="addresses">
            <button
              v-for="entry in addresses"
              :key="`${entry.iface}-${entry.address}`"
              class="btn secondary"
              type="button"
              @click="applyInterface(entry.iface)"
            >
              {{ entry.iface }} · {{ entry.address }}
            </button>
          </div>
          <ul>
            <li v-for="entry in discovered" :key="`${entry.iface}-${entry.address}`">
              {{ entry.iface }} · {{ entry.address }} · {{ entry.kind }}
              <span v-if="!entry.suitableForLan"> · {{ entry.exclusionReason }}</span>
            </li>
          </ul>
          <input v-model="advertisedDraft" class="field" />
          <button class="btn" type="button" @click="setAdvertisedUrl(advertisedDraft)">
            Save advertised URL
          </button>
          <p v-for="warning in store.diagnostics.networkWarnings" :key="warning" class="error">{{ warning }}</p>
        </article>
      </section>

      <section class="panel pad">
        <h2>Network troubleshooting</h2>
        <p>If a phone cannot open the player URL, check these in order:</p>
        <ul>
          <li>Confirm the Mac and phone are on the same Wi-Fi, Ethernet, or hotspot network.</li>
          <li>Confirm the advertised address matches the interface phones will use. Do not assume the first interface is Wi-Fi.</li>
          <li>If macOS asks, allow incoming connections for Node. Do not disable the firewall unless you choose to.</li>
          <li>Disconnect VPNs if they hide or replace the LAN address.</li>
          <li>Shared or guest Wi-Fi may isolate clients. That is not confirmed unless a phone still cannot reach a correct LAN URL.</li>
          <li>After a network change, reopen the updated player or host URL. Existing browser tabs may still point at the old address.</li>
        </ul>
      </section>

      <section class="grid">
        <article class="panel pad qr">
          <h2>Player joining</h2>
          <img v-if="store.playerQr" :src="store.playerQr" alt="Player joining QR code" />
          <p v-else class="muted">No LAN player QR is available until a suitable advertised address is selected.</p>
          <p>Player connection URL</p>
          <code>{{ store.diagnostics.playerJoinUrl }}</code>
          <button class="btn secondary" type="button" @click="copyUrl(store.diagnostics.playerJoinUrl)">
            Copy player URL
          </button>
        </article>

        <article class="panel pad qr">
          <h2>Connection test</h2>
          <p class="muted">Open this on a phone to confirm it reached Playroom. No pairing is required.</p>
          <img v-if="store.connectTestQr" :src="store.connectTestQr" alt="Connection test QR code" />
          <code>{{ store.diagnostics.connectTestUrl }}</code>
          <button class="btn secondary" type="button" @click="copyUrl(store.diagnostics.connectTestUrl)">
            Copy test URL
          </button>
        </article>
      </section>
      <p v-if="copiedUrl" class="muted">Copied {{ copiedUrl }}</p>

      <section class="panel pad">
        <h2>Active session</h2>
        <p>
          {{ store.diagnostics.sessionSummary.registeredPlayers }} registered ·
          {{ store.diagnostics.sessionSummary.connectedPlayers }} connected ·
          {{ store.diagnostics.sessionSummary.disconnectedPlayers }} disconnected
        </p>
        <p>{{ hostLabel }}</p>
        <p>
          Television displays {{ store.diagnostics.sessionSummary.televisionDisplays }} ·
          Operator dashboards {{ store.diagnostics.sessionSummary.operatorDashboards }} ·
          Unregistered browsers {{ store.diagnostics.sessionSummary.unregisteredBrowsers }}
        </p>
        <h3>Connected players</h3>
        <ul class="players">
          <li v-for="player in connectedPlayers" :key="player.id">
            <AvatarMark :avatar="player.avatar" :colour="player.colour" :size="36" :host="player.isHost" />
            {{ player.displayName }} · connected
            <template v-if="player.simulated"> · simulated</template>
            <button
              v-if="player.simulated"
              class="btn secondary"
              type="button"
              @click="simulateDisconnect(player.id)"
            >
              Simulate disconnect
            </button>
          </li>
        </ul>
        <h3>Disconnected players</h3>
        <ul class="players">
          <li v-for="player in disconnectedPlayers" :key="player.id">
            <AvatarMark :avatar="player.avatar" :colour="player.colour" :size="36" :host="player.isHost" disconnected />
            {{ player.displayName }} · disconnected
            <template v-if="player.simulated"> · simulated</template>
            <button
              v-if="player.simulated"
              class="btn secondary"
              type="button"
              @click="simulateReconnect(player.id)"
            >
              Simulate reconnect
            </button>
          </li>
        </ul>
        <p v-if="players.length === 0" class="muted">No registered players yet.</p>
        <button
          v-if="store.publicState?.simulationEnabled"
          class="btn secondary"
          type="button"
          @click="simulateJoin"
        >
          Add simulated player
        </button>
        <button class="btn secondary" type="button" @click="showRawSockets = !showRawSockets">
          {{ showRawSockets ? 'Hide' : 'Show' }} technical socket diagnostics
        </button>
        <ul v-if="showRawSockets">
          <li v-for="client in store.diagnostics.connectedClients" :key="client.id">
            {{ client.role }} · {{ client.id }}
          </li>
        </ul>
        <button class="btn danger" type="button" @click="resetSession">Reset session</button>
      </section>

      <section class="panel pad">
        <h2>Household</h2>
        <p class="muted">Household information stays on this Mac. Guests can still play without a profile.</p>
        <input v-model="householdName" class="field" placeholder="Name" />
        <select v-model="householdKind" class="field">
          <option value="person">Person</option>
          <option value="pet">Pet</option>
        </select>
        <input v-if="householdKind === 'pet'" v-model="petSpecies" class="field" placeholder="Species" />
        <input v-model="nicknames" class="field" placeholder="Nicknames, comma separated" />
        <select v-model="ageClassification" class="field">
          <option value="unspecified">Age unspecified</option>
          <option value="child">Child</option>
          <option value="teen">Teen</option>
          <option value="adult">Adult</option>
        </select>
        <input v-model="hobbies" class="field" placeholder="Hobbies, comma separated" />
        <input v-model="habits" class="field" placeholder="Habits, comma separated" />
        <input v-model="personality" class="field" placeholder="Personality, comma separated" />
        <input v-model="favouriteSayings" class="field" placeholder="Favourite sayings, comma separated" />
        <input v-model="runningJokes" class="field" placeholder="Running jokes, comma separated" />
        <input v-model="customVocabulary" class="field" placeholder="Custom vocabulary, comma separated" />
        <input v-model="excludedTopics" class="field" placeholder="Excluded topics, comma separated" />
        <label>
          <input v-model="personalisationConsent" type="checkbox" />
          Allow personalised prompts
        </label>
        <button class="btn" type="button" :disabled="householdName.trim().length === 0" @click="saveHousehold">
          Save household profile
        </button>
        <ul>
          <li v-for="profile in household.profiles" :key="profile.id">
            {{ profile.name }} · {{ profile.kind }}
            <span v-if="profile.petSpecies"> · {{ profile.petSpecies }}</span>
            <button class="btn secondary" type="button" @click="editHousehold(profile)">Edit</button>
          </li>
        </ul>
        <select v-model="relationshipFrom" class="field">
          <option value="">From profile</option>
          <option v-for="profile in household.profiles" :key="profile.id" :value="profile.id">{{ profile.name }}</option>
        </select>
        <select v-model="relationshipTo" class="field">
          <option value="">To profile</option>
          <option v-for="profile in household.profiles" :key="profile.id" :value="profile.id">{{ profile.name }}</option>
        </select>
        <select v-model="relationshipType" class="field">
          <option v-for="type in RELATIONSHIP_TYPES" :key="type" :value="type">{{ type }}</option>
        </select>
        <button class="btn secondary" type="button" @click="saveRelationship">Save relationship</button>
      </section>

      <section class="panel pad">
        <h2>Content preferences</h2>
        <select v-model="contentProfile" class="field">
          <option v-for="profile in CONTENT_PROFILES" :key="profile" :value="profile">{{ profile }}</option>
        </select>
        <div v-if="contentProfile === 'custom'" class="addresses">
          <button
            v-for="tag in CONTENT_TAGS"
            :key="tag"
            class="btn secondary"
            type="button"
            @click="toggleTag(tag)"
          >
            {{ customTags.includes(tag) ? '✓ ' : '' }}{{ tag }}
          </button>
        </div>
        <button class="btn" type="button" @click="savePreferences">Save content preferences</button>
      </section>

      <section class="panel pad">
        <h2>Content library</h2>
        <input v-model="contentSearch" class="field" placeholder="Search content" @change="refreshManagement" />
        <ul>
          <li v-for="item in contentItems" :key="item.id">
            {{ item.contentType }} · {{ item.category }} · {{ item.enabled ? 'enabled' : 'disabled' }}
          </li>
        </ul>
      </section>

      <section class="panel pad">
        <h2>Question imports</h2>
        <p class="muted">Open Trivia DB questions are imported on the server and then used offline.</p>
        <input v-model.number="importAmount" class="field" type="number" min="1" max="50" />
        <button class="btn" type="button" @click="importQuestions">Import questions</button>
        <p v-if="importMessage">{{ importMessage }}</p>
      </section>

      <section class="panel pad">
        <h2>Custom vocabulary</h2>
        <input v-model="vocabTerm" class="field" placeholder="Term" />
        <input v-model="vocabMeaning" class="field" placeholder="Meaning" />
        <button class="btn" type="button" @click="saveVocabulary">Save vocabulary</button>
      </section>

      <section class="panel pad">
        <h2>Custom prompts</h2>
        <input v-model="promptTemplate" class="field" />
        <button class="btn" type="button" @click="savePrompt">Save prompt</button>
      </section>

      <section class="panel pad">
        <h2>Personalisation preview</h2>
        <button class="btn" type="button" @click="previewPersonalisation">Preview prompts</button>
        <ul>
          <li v-for="prompt in previewPrompts" :key="prompt.id">
            {{ prompt.text }}
            <button class="btn secondary" type="button" @click="skipPrompt(prompt.id)">Skip</button>
          </li>
        </ul>
      </section>

      <section class="panel pad">
        <h2>Database backup and restoration</h2>
        <button class="btn" type="button" @click="backupDatabase">Create backup</button>
        <p v-if="backupPath">Backup saved to {{ backupPath }}</p>
        <input v-model="restorePath" class="field" placeholder="Backup path" />
        <button class="btn danger" type="button" @click="restoreDatabase">Restore backup</button>
      </section>
    </template>
  </main>
</template>

<style scoped>
.operator h1 {
  font-size: 64px;
  margin: 0;
}

.top,
.status,
.grid,
.addresses {
  display: flex;
  gap: 16px;
}

.top {
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  margin-bottom: 20px;
}

.pad {
  padding: 24px;
  display: grid;
  gap: 12px;
  margin-bottom: 20px;
}

.qr img {
  width: min(240px, 100%);
  background: #f4efe4;
  border-radius: 16px;
}

.addresses {
  flex-wrap: wrap;
}

.error {
  color: var(--danger);
}

code {
  word-break: break-all;
  color: var(--muted);
}

.players {
  list-style: none;
  padding: 0;
  display: grid;
  gap: 8px;
}

.players li {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
</style>

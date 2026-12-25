<script setup lang="ts">
import { DEFAULT_AVATAR, RELATIONSHIP_TYPES, normalizeAvatar } from '@playroom/shared';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AvatarMark from '../../components/AvatarMark.vue';
import AvatarPicker from '../../components/AvatarPicker.vue';
import PrDialog from '../../components/ui/PrDialog.vue';
import PrEmpty from '../../components/ui/PrEmpty.vue';
import PrLoading from '../../components/ui/PrLoading.vue';
import { operatorFetch } from '../../lib/operator';
import type { HouseholdProfile, HouseholdRelationship } from '../../lib/operator-types';
import { displayRelationships } from '../../lib/relationships';

const route = useRoute();
const router = useRouter();
const household = ref<{ profiles: HouseholdProfile[]; relationships: HouseholdRelationship[] }>({
  profiles: [],
  relationships: [],
});
const error = ref('');
const loadState = ref<'loading' | 'loaded' | 'error'>('loading');
const confirmDelete = ref(false);
const editing = ref(false);

const householdId = ref<string | undefined>(undefined);
const householdName = ref('');
const householdKind = ref<'person' | 'pet'>('person');
const householdAvatar = ref<string>(DEFAULT_AVATAR);
const householdColour = ref('#f5c542');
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
const householdNotes = ref('');
const relationshipFrom = ref('');
const relationshipTo = ref('');
const relationshipType = ref<(typeof RELATIONSHIP_TYPES)[number]>('friend');

const people = computed(() => household.value.profiles.filter((profile) => profile.kind === 'person'));
const pets = computed(() => household.value.profiles.filter((profile) => profile.kind === 'pet'));
const visibleRelationships = computed(() => displayRelationships(household.value.relationships, profileName));

function splitList(value: string): string[] {
  return value.split(',').map((entry) => entry.trim()).filter(Boolean);
}

function profileName(id: string) {
  return household.value.profiles.find((profile) => profile.id === id)?.name ?? 'Unknown';
}

function relationshipLabel(type: string) {
  switch (type) {
    case 'parent':
      return 'Parent of';
    case 'child':
      return 'Child of';
    case 'sibling':
      return 'Sibling of';
    case 'partner':
      return 'Partner of';
    case 'grandparent':
      return 'Grandparent of';
    case 'grandchild':
      return 'Grandchild of';
    case 'friend':
      return 'Friend of';
    case 'pet-owner':
      return 'Looks after';
    case 'owned-pet':
      return 'Looked after by';
    default:
      return 'Connected to';
  }
}

async function refresh() {
  try {
    household.value = await operatorFetch('/api/operator/household');
    error.value = '';
    loadState.value = 'loaded';
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : 'Could not load household data.';
    loadState.value = 'error';
  }
}

function resetForm() {
  householdId.value = undefined;
  householdName.value = '';
  householdKind.value = 'person';
  householdAvatar.value = DEFAULT_AVATAR;
  petSpecies.value = '';
  nicknames.value = '';
  ageClassification.value = 'unspecified';
  hobbies.value = '';
  personality.value = '';
  habits.value = '';
  favouriteSayings.value = '';
  runningJokes.value = '';
  customVocabulary.value = '';
  personalisationConsent.value = true;
  excludedTopics.value = '';
  householdNotes.value = '';
}

function startCreate(kind: 'person' | 'pet') {
  resetForm();
  householdKind.value = kind;
  editing.value = true;
  void router.push('/operator/household');
}

function editHousehold(profile: HouseholdProfile) {
  householdId.value = profile.id;
  householdAvatar.value = normalizeAvatar(profile.avatar ?? DEFAULT_AVATAR);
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
  editing.value = true;
  void router.push(`/operator/household/${profile.id}`);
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
  editing.value = false;
  resetForm();
  await refresh();
  void router.push('/operator/household');
}

async function deleteHousehold() {
  if (!householdId.value) return;
  await operatorFetch(`/api/operator/household/profiles/${householdId.value}`, { method: 'DELETE' });
  confirmDelete.value = false;
  editing.value = false;
  resetForm();
  await refresh();
  void router.push('/operator/household');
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
  await refresh();
}

async function removeRelationship(ids: string[]) {
  for (const id of ids) {
    await operatorFetch(`/api/operator/household/relationships/${id}`, { method: 'DELETE' });
  }
  await refresh();
}

onMounted(() => {
  void refresh();
});

watch(
  () => [route.params.profileId, household.value.profiles] as const,
  ([profileId]) => {
    if (typeof profileId === 'string') {
      const profile = household.value.profiles.find((entry) => entry.id === profileId);
      if (profile && householdId.value !== profile.id) {
      editHousehold(profile);
    }
    }
  },
);
</script>

<template>
  <header class="row">
    <div>
      <h1 class="page-title">Household</h1>
      <p class="muted">Household information stays on this Mac. Guests can still play without a profile.</p>
    </div>
    <div class="row">
      <button class="pr-btn" type="button" @click="startCreate('person')">Add person</button>
      <button class="pr-btn secondary" type="button" @click="startCreate('pet')">Add pet</button>
    </div>
  </header>
  <p v-if="error" class="error">{{ error }}</p>
  <PrLoading v-if="loadState === 'loading'" label="Loading household…" />

  <section v-if="editing" class="pr-card">
    <h2>{{ householdId ? 'Edit profile' : 'New profile' }}</h2>
    <input v-model="householdName" class="pr-field" placeholder="Name" />
    <AvatarPicker
      :avatar="householdAvatar"
      :colour="householdColour"
      @update:avatar="householdAvatar = $event"
      @update:colour="householdColour = $event"
    />
    <select v-model="householdKind" class="pr-field">
      <option value="person">Person</option>
      <option value="pet">Pet</option>
    </select>
    <input v-if="householdKind === 'pet'" v-model="petSpecies" class="pr-field" placeholder="Species" />
    <input v-model="nicknames" class="pr-field" placeholder="Nicknames, comma separated" />
    <select v-model="ageClassification" class="pr-field">
      <option value="unspecified">Age unspecified</option>
      <option value="child">Child</option>
      <option value="teen">Teen</option>
      <option value="adult">Adult</option>
    </select>
    <input v-model="hobbies" class="pr-field" placeholder="Hobbies, comma separated" />
    <input v-model="habits" class="pr-field" placeholder="Habits, comma separated" />
    <input v-model="personality" class="pr-field" placeholder="Personality, comma separated" />
    <input v-model="favouriteSayings" class="pr-field" placeholder="Favourite sayings, comma separated" />
    <input v-model="runningJokes" class="pr-field" placeholder="Running jokes, comma separated" />
    <input v-model="customVocabulary" class="pr-field" placeholder="Custom vocabulary, comma separated" />
    <input v-model="excludedTopics" class="pr-field" placeholder="Excluded topics, comma separated" />
    <textarea v-model="householdNotes" class="pr-field" placeholder="Private notes" />
    <label>
      <input v-model="personalisationConsent" type="checkbox" />
      Allow personalised prompts
    </label>
    <div class="row">
      <button class="pr-btn" type="button" :disabled="householdName.trim().length === 0" @click="saveHousehold">
        Save household profile
      </button>
      <button class="pr-btn secondary" type="button" @click="editing = false; router.push('/operator/household')">Cancel</button>
      <button v-if="householdId" class="pr-btn danger" type="button" @click="confirmDelete = true">Delete profile</button>
    </div>
  </section>

  <section v-if="loadState === 'loaded'" class="pr-card">
    <h2>People</h2>
    <PrEmpty v-if="people.length === 0" title="No people yet" body="Add household members to personalise prompts." />
    <div class="cards">
      <article v-for="profile in people" :key="profile.id" class="profile">
        <AvatarMark :avatar="profile.avatar ?? DEFAULT_AVATAR" colour="#f5c542" :size="56" />
        <strong>{{ profile.name }}</strong>
        <p class="muted">{{ profile.nicknames.join(', ') || 'No nicknames' }}</p>
        <button class="pr-btn secondary" type="button" @click="editHousehold(profile)">Edit</button>
      </article>
    </div>
  </section>

  <section v-if="loadState === 'loaded'" class="pr-card">
    <h2>Pets</h2>
    <PrEmpty v-if="pets.length === 0" title="No pets yet" body="Pets can appear in personalised prompts when consent is enabled." />
    <div class="cards">
      <article v-for="profile in pets" :key="profile.id" class="profile">
        <AvatarMark :avatar="profile.avatar ?? DEFAULT_AVATAR" colour="#3ee0c5" :size="56" />
        <strong>{{ profile.name }}</strong>
        <p class="muted">{{ profile.petSpecies || 'Pet' }}</p>
        <button class="pr-btn secondary" type="button" @click="editHousehold(profile)">Edit</button>
      </article>
    </div>
  </section>

  <section v-if="loadState === 'loaded'" class="pr-card">
    <h2>Relationships</h2>
    <p class="muted">Describe how two profiles are connected. Each pair is shown once.</p>
    <select v-model="relationshipFrom" class="pr-field">
      <option value="">From profile</option>
      <option v-for="profile in household.profiles" :key="profile.id" :value="profile.id">{{ profile.name }}</option>
    </select>
    <select v-model="relationshipType" class="pr-field">
      <option v-for="type in RELATIONSHIP_TYPES" :key="type" :value="type">{{ relationshipLabel(type) }}</option>
    </select>
    <select v-model="relationshipTo" class="pr-field">
      <option value="">To profile</option>
      <option v-for="profile in household.profiles" :key="profile.id" :value="profile.id">{{ profile.name }}</option>
    </select>
    <button class="pr-btn secondary" type="button" @click="saveRelationship">Save relationship</button>
    <PrEmpty v-if="visibleRelationships.length === 0" title="No relationships yet" body="Link people and pets so prompts can use family language." />
    <ul v-else>
      <li v-for="relationship in visibleRelationships" :key="relationship.id">
        {{ relationship.sentence }}
        <button class="pr-btn secondary" type="button" @click="removeRelationship(relationship.ids)">Remove</button>
      </li>
    </ul>
  </section>

  <PrDialog
    :open="confirmDelete"
    title="Delete this profile?"
    confirm-label="Delete profile"
    danger
    @cancel="confirmDelete = false"
    @confirm="deleteHousehold"
  >
    <p>This removes the household profile from this Mac. Session players are not affected.</p>
  </PrDialog>
</template>

<style scoped>
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
}

.profile {
  background: var(--bg-soft);
  border-radius: 12px;
  padding: 16px;
  display: grid;
  gap: 8px;
  justify-items: start;
}
</style>

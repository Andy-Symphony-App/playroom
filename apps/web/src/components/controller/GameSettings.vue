<script setup lang="ts">
import type { PublicGame, PublicSessionState } from '@playroom/shared';
import { computed, reactive, watch } from 'vue';
import { contentNoun, gameLength, lengthKey } from '../../lib/controller';
import ScreenLayout from './ScreenLayout.vue';

const props = defineProps<{ state: PublicSessionState; game: PublicGame; busy: boolean; connection: string; error: string | null }>();
const emit = defineEmits<{ continue: [config: Record<string, string | number>]; back: [] }>();

const draft = reactive<Record<string, string | number>>({ ...(props.state.gameConfig ?? props.game.defaultConfig) });
let syncedDraft = JSON.stringify(draft);
watch(
  () => props.state.gameConfig,
  (config) => {
    if (!config) return;
    // A late session sync must not wipe settings the host has already changed.
    if (JSON.stringify(draft) !== syncedDraft) return;
    Object.assign(draft, config);
    syncedDraft = JSON.stringify(draft);
  },
);

const mischief = computed(() => props.game.id === 'word-mischief');
const belief = computed(() => props.game.id === 'beyond-belief');
const doodle = computed(() => props.game.id === 'lost-in-doodle');
const connected = computed(() => props.state.players.filter((player) => player.connected).length);
const primaryKeys = computed(() =>
  belief.value
    ? ['preset', 'rotation', 'roundCount', 'category', 'difficulty', 'contentProfile', 'personalisation', 'progression']
    : doodle.value
    ? ['storyLength', 'drawingSeconds', 'writingSeconds', 'challenges', 'contentProfile', 'personalisation']
    : mischief.value
    ? ['roundCount', 'writingSeconds', 'progression', 'contentProfile', 'personalisation', 'promptCategory']
    : ['quizPack', 'questionQuantity', 'category', 'difficulty', 'questionFormat', 'contentProfile'],
);
const primary = computed(() =>
  primaryKeys.value.map((key) => props.game.configFields.find((field) => field.key === key)).filter((field) => field !== undefined),
);
const advanced = computed(() => props.game.configFields.filter((field) => !primaryKeys.value.includes(field.key)));
const presets = computed(() =>
  doodle.value
    ? [
        { label: 'Quick Doodle', values: { storyLength: 4, drawingSeconds: 30, writingSeconds: 20 } as Record<string, string | number> },
        { label: 'Family Premiere', values: { storyLength: 4, drawingSeconds: 45, writingSeconds: 30 } as Record<string, string | number> },
        { label: 'Long Stories', values: { storyLength: 8, drawingSeconds: 60, writingSeconds: 45 } as Record<string, string | number> },
      ]
    : belief.value
    ? [
        { label: 'Quick Investigation', values: { preset: 'quick', rotation: 'quick', roundCount: 3, preparationSeconds: 30, interrogationSeconds: 60, votingSeconds: 20, confidence: 'on' } as Record<string, string | number> },
        { label: 'Standard Investigation', values: { preset: 'standard', rotation: 'balanced', roundCount: 4, preparationSeconds: 45, interrogationSeconds: 90, votingSeconds: 30, confidence: 'on' } as Record<string, string | number> },
        { label: 'Full Panel Show', values: { preset: 'full', rotation: 'balanced', roundCount: 6, preparationSeconds: 60, interrogationSeconds: 120, votingSeconds: 40, confidence: 'on' } as Record<string, string | number> },
      ]
    : mischief.value
    ? [
        { label: 'Quick', values: { roundCount: 3, writingSeconds: 60 } as Record<string, number> },
        { label: 'Standard', values: { roundCount: 5, writingSeconds: 75 } as Record<string, number> },
        { label: 'Extended', values: { roundCount: 8, writingSeconds: 90 } as Record<string, number> },
      ]
    : [
        { label: 'Quick Game', values: { questionQuantity: 5 } as Record<string, number> },
        { label: 'Family Game', values: { questionQuantity: 10 } as Record<string, number> },
        { label: 'Big Quiz', values: { questionQuantity: 20 } as Record<string, number> },
      ],
);
const presetSelected = (values: Record<string, string | number>) => Object.entries(values).every(([key, value]) => draft[key] === value);
const invalid = computed(() => {
  const field = props.game.configFields.find((entry) => {
    if (entry.type !== 'number') return false;
    const value = draft[entry.key];
    return typeof value !== 'number' || !Number.isInteger(value) || value < (entry.min ?? value) || value > (entry.max ?? value);
  });
  return field ? `${field.label} must be between ${field.min} and ${field.max}.` : '';
});
const reason = computed(() => {
  if (props.connection !== 'connected') return 'Reconnecting to Playroom…';
  return invalid.value;
});
const selectedPack = computed(() => (props.state.quizPacks ?? []).find((pack) => pack.id === draft.quizPack) ?? null);
const eligibleCount = computed(() => {
  const saved = props.state.gameConfig;
  if (!saved) return null;
  return Object.keys(draft).every((key) => key === lengthKey(props.game.id) || draft[key] === saved[key])
    ? props.state.matchingContentCount
    : null;
});
const shortfall = computed(() => {
  const needed = gameLength(props.game.id, draft, connected.value);
  if (selectedPack.value && !selectedPack.value.playable) {
    return `${selectedPack.value.name} cannot fill its default quiz with approved questions. Try another pack.`;
  }
  const available = eligibleCount.value;
  if (available === null || available >= needed) return '';
  return `Only ${available} ${contentNoun(props.game.id)} match these settings.`;
});
</script>

<template>
  <ScreenLayout>
    <button class="ctl-link" type="button" :disabled="busy" @click="emit('back')">‹ All games</button>
    <h2 class="display ctl-title">Set up {{ game.name }}</h2>
    <div v-if="presets.length" class="presets">
      <button
        v-for="preset in presets"
        :key="preset.label"
        class="btn secondary small"
        type="button"
        :aria-pressed="presetSelected(preset.values)"
        @click="Object.assign(draft, preset.values)"
      >
        {{ preset.label }}
      </button>
    </div>
    <div v-for="field in primary" :key="field.key" class="settings-field">
      <label :for="`game-setting-${field.key}`">{{ field.label }}</label>
      <input v-if="field.type === 'number'" :id="`game-setting-${field.key}`" v-model.number="draft[field.key]" class="field" type="number" inputmode="numeric" :min="field.min" :max="field.max" :step="field.step" />
      <select v-else :id="`game-setting-${field.key}`" v-model="draft[field.key]" class="field">
        <option
          v-for="option in field.options ?? []"
          :key="option.value"
          :value="option.value"
          :disabled="field.key === 'quizPack' && (state.quizPacks ?? []).some((pack) => pack.id === option.value && !pack.playable)"
        >
          {{
            field.key === 'quizPack'
              ? `${option.label} · ${(state.quizPacks ?? []).find((pack) => pack.id === option.value)?.eligibleCount ?? '—'} questions${
                (state.quizPacks ?? []).find((pack) => pack.id === option.value)?.playable === false ? ' · not enough content' : ''
              }`
              : option.label
          }}
        </option>
      </select>
    </div>
    <p v-if="belief && draft.rotation === 'balanced' && connected >= 3" class="muted">
      Balanced rotation plays one case per connected player ({{ connected }} now).
    </p>
    <p v-if="eligibleCount !== null" class="muted">
      {{ eligibleCount }} approved {{ contentNoun(game.id) }} are available for these settings.
    </p>
    <p v-else class="muted">The lobby will check how much content matches your changes.</p>
    <details>
      <summary>Advanced settings</summary>
      <div v-for="field in advanced" :key="field.key" class="settings-field">
        <label :for="`game-setting-${field.key}`">{{ field.label }}</label>
        <input v-if="field.type === 'number'" :id="`game-setting-${field.key}`" v-model.number="draft[field.key]" class="field" type="number" inputmode="numeric" :min="field.min" :max="field.max" :step="field.step" />
        <select v-else :id="`game-setting-${field.key}`" v-model="draft[field.key]" class="field">
          <option v-for="option in field.options ?? []" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </div>
    </details>
    <template #actions>
      <p v-if="error" class="ctl-error" role="alert">{{ error }}</p>
      <p v-if="reason || shortfall" class="ctl-reason">{{ reason || shortfall }}</p>
      <button class="btn big" type="button" :disabled="busy || Boolean(reason) || Boolean(shortfall)" @click="emit('continue', { ...draft })">
        Continue to Lobby
      </button>
    </template>
  </ScreenLayout>
</template>

<style scoped>
.settings-field { display: grid; gap: 4px; margin-bottom: 4px; }
.presets { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.presets [aria-pressed='true'] { border-color: var(--ctl-accent) !important; box-shadow: inset 0 0 0 2px var(--ctl-accent); }
summary { min-height: 44px; align-content: center; cursor: pointer; }
</style>

<script setup lang="ts">
import { AVATAR_CATEGORIES, PLAYER_COLOURS, parseAvatar } from '@playroom/shared';
import { computed, ref } from 'vue';
import AvatarMark from './AvatarMark.vue';
import { pickUnusedIdentity } from '../lib/identity';

const props = defineProps<{
  avatar: string;
  colour: string;
  usedAvatars?: string[];
  usedColours?: string[];
}>();

const emit = defineEmits<{
  'update:avatar': [value: string];
  'update:colour': [value: string];
}>();

const categoryId = ref<(typeof AVATAR_CATEGORIES)[number]['id']>('animals');
const customEmoji = ref('');
const customError = ref('');
const category = computed(
  () => AVATAR_CATEGORIES.find((entry) => entry.id === categoryId.value) ?? AVATAR_CATEGORIES[0],
);

function choose(emoji: string) {
  customError.value = '';
  emit('update:avatar', emoji);
}

function surprise() {
  const identity = pickUnusedIdentity(
    (props.usedAvatars ?? []).map((avatar, index) => ({
      avatar,
      colour: props.usedColours?.[index] ?? '',
    })),
  );
  emit('update:avatar', identity.avatar);
  emit('update:colour', identity.colour);
}

function applyCustom() {
  const parsed = parseAvatar(customEmoji.value);
  if (!parsed) {
    customError.value = 'Enter one emoji.';
    return;
  }
  customError.value = '';
  emit('update:avatar', parsed);
}
</script>

<template>
  <div class="picker">
    <div class="preview">
      <AvatarMark :avatar="avatar" :colour="colour" :size="72" />
      <button class="btn secondary" type="button" @click="surprise">Surprise me</button>
    </div>
    <div class="categories">
      <button
        v-for="entry in AVATAR_CATEGORIES"
        :key="entry.id"
        class="btn secondary"
        :class="{ selected: categoryId === entry.id }"
        type="button"
        @click="categoryId = entry.id"
      >
        {{ entry.label }}
      </button>
    </div>
    <div class="avatars">
      <button
        v-for="emoji in category.emojis"
        :key="emoji"
        class="choice"
        :class="{ selected: avatar === emoji }"
        type="button"
        :aria-label="emoji"
        @click="choose(emoji)"
      >
        <AvatarMark :avatar="emoji" :colour="colour" :size="48" />
      </button>
    </div>
    <label>
      Custom emoji
      <input
        v-model="customEmoji"
        class="field"
        maxlength="32"
        placeholder="Use the emoji keyboard"
        @keydown.enter.prevent="applyCustom"
      />
    </label>
    <button class="btn secondary" type="button" @click="applyCustom">Use custom emoji</button>
    <p v-if="customError" class="error">{{ customError }}</p>
    <div class="colours">
      <button
        v-for="option in PLAYER_COLOURS"
        :key="option"
        class="swatch"
        :class="{ selected: colour === option }"
        :style="{ background: option }"
        type="button"
        :aria-label="option"
        @click="emit('update:colour', option)"
      />
    </div>
  </div>
</template>

<style scoped>
.picker,
.preview,
.categories,
.avatars,
.colours {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.picker,
.preview {
  display: grid;
}

.preview {
  justify-items: start;
}

.choice,
.swatch {
  border: 1px solid var(--line);
  background: transparent;
  color: inherit;
}

.choice {
  display: grid;
  justify-items: center;
  padding: 6px;
  border-radius: 16px;
}

.swatch {
  width: 44px;
  height: 44px;
  border-radius: 50%;
}

.selected {
  outline: 3px solid var(--gold);
}

.error {
  color: var(--danger);
  margin: 0;
}

label {
  display: grid;
  gap: 8px;
  width: 100%;
}
</style>

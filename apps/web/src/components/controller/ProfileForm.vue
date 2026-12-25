<script setup lang="ts">
import { PLAYER_COLOURS } from '@playroom/shared';
import type { ProfileDraft } from '../../composables/useProfileDraft';
import AvatarPicker from '../AvatarPicker.vue';

const draft = defineModel<ProfileDraft>('draft', { required: true });
defineProps<{
  usedAvatars: string[];
  usedColours: string[];
}>();
defineEmits<{ submit: [] }>();
</script>

<template>
  <input
    v-model="draft.displayName"
    class="field"
    maxlength="16"
    placeholder="Display name"
    aria-label="Display name"
    autocomplete="nickname"
    enterkeyhint="go"
    @keydown.enter.prevent="$emit('submit')"
  />
  <details class="customise">
    <summary>Customise look and household</summary>
    <p class="muted">Playroom already picked a colour and avatar for you.</p>
    <label>
      Household profile
      <select v-model="draft.householdProfileId" class="field">
        <option :value="null">Guest — no household profile</option>
        <option v-for="profile in draft.householdProfiles" :key="profile.id" :value="profile.id">{{ profile.name }}</option>
      </select>
    </label>
    <AvatarPicker
      :avatar="draft.avatar"
      :colour="draft.colour"
      :used-avatars="usedAvatars"
      :used-colours="usedColours"
      @update:avatar="draft.avatar = $event"
      @update:colour="draft.colour = $event as (typeof PLAYER_COLOURS)[number]"
    />
  </details>
</template>

<style scoped>
label, .customise { display: grid; gap: 8px; }
.customise summary { cursor: pointer; min-height: 44px; display: list-item; align-content: center; }
</style>

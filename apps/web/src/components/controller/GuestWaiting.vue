<script setup lang="ts">
import type { PublicGame, PublicPlayer, PublicSessionState } from '@playroom/shared';
import { computed } from 'vue';
import PlayerList from './PlayerList.vue';
import ScreenLayout from './ScreenLayout.vue';

const props = defineProps<{ state: PublicSessionState; me: PublicPlayer | null; game: PublicGame | null }>();
defineEmits<{ edit: [] }>();
const hostName = computed(() => props.state.players.find((player) => player.isHost)?.displayName ?? 'the host');
</script>

<template>
  <ScreenLayout>
    <p class="muted">You are in. {{ game ? `${hostName} is setting up ${game.name}.` : `Waiting for ${hostName} to choose a game.` }}</p>
    <div class="ctl-card">
      <strong>In the room</strong>
      <PlayerList :players="state.players" />
    </div>
    <template #actions>
      <p class="ctl-reason" role="status">
        {{ state.screen === 'lobby' ? `${hostName} starts the game. Watch the television.` : `Waiting for ${hostName}…` }}
      </p>
      <button class="btn secondary" type="button" @click="$emit('edit')">Edit profile</button>
    </template>
  </ScreenLayout>
</template>

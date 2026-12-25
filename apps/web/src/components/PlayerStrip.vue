<script setup lang="ts">
import type { PublicPlayer } from '@playroom/shared';
import AvatarMark from './AvatarMark.vue';
import HostCrown from './HostCrown.vue';

defineProps<{
  players: PublicPlayer[];
  compact?: boolean;
}>();
</script>

<template>
  <div class="strip" :class="{ compact }">
    <p v-if="players.length === 0" class="muted">Waiting for players to join.</p>
    <article v-for="player in players" :key="player.id" class="player">
      <AvatarMark
        :avatar="player.avatar"
        :colour="player.colour"
        :size="compact ? 42 : 64"
        :host="player.isHost"
        :disconnected="!player.connected"
      />
      <div>
        <strong>
          {{ player.displayName }}
          <HostCrown v-if="player.isHost" />
        </strong>
        <p class="muted">{{ player.connected ? 'Connected' : 'Reconnecting' }}</p>
      </div>
    </article>
  </div>
</template>

<style scoped>
.strip {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.player {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 180px;
}

.compact .player {
  min-width: 140px;
}

p {
  margin: 0;
}

strong {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
</style>

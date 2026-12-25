<script setup lang="ts">
import type { PublicPlayer } from '@playroom/shared';
import AvatarMark from '../AvatarMark.vue';
import HostCrown from '../HostCrown.vue';

defineProps<{ players: PublicPlayer[]; manage?: boolean }>();
defineEmits<{ kick: [playerId: string]; transfer: [playerId: string] }>();
</script>

<template>
  <p v-if="players.length === 0" class="muted">Waiting for players to join.</p>
  <ul v-else-if="manage" class="rows">
    <li v-for="player in players" :key="player.id">
      <AvatarMark :avatar="player.avatar" :colour="player.colour" :size="40" :host="player.isHost" :disconnected="!player.connected" />
      <div class="name">
        <strong>{{ player.displayName }} <HostCrown v-if="player.isHost" /></strong>
        <span class="muted">{{ player.connected ? 'Connected' : 'Reconnecting' }}</span>
      </div>
      <template v-if="!player.isHost">
        <button v-if="player.connected" class="btn secondary small" type="button" :aria-label="`Make ${player.displayName} host`" @click="$emit('transfer', player.id)">
          Make host
        </button>
        <button class="btn secondary small" type="button" :aria-label="`Remove ${player.displayName}`" @click="$emit('kick', player.id)">
          Remove
        </button>
      </template>
    </li>
  </ul>
  <div v-else class="ctl-chips">
    <span v-for="player in players" :key="player.id" class="ctl-chip">
      <AvatarMark :avatar="player.avatar" :colour="player.colour" :size="28" :host="player.isHost" :disconnected="!player.connected" />
      {{ player.displayName }}
    </span>
  </div>
</template>

<style scoped>
.rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
li { display: flex; align-items: center; gap: 8px; }
.name { flex: 1; min-width: 0; display: grid; }
.name strong { overflow-wrap: anywhere; }
.name span { font-size: 0.85rem; }
</style>

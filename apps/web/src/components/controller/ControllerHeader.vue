<script setup lang="ts">
import type { ConnectionState, PublicPlayer } from '@playroom/shared';
import { computed } from 'vue';
import AvatarMark from '../AvatarMark.vue';
import HostCrown from '../HostCrown.vue';
import { connectionLabel } from '../../lib/labels';

const props = defineProps<{ player: PublicPlayer | null; connection: ConnectionState }>();
defineEmits<{ profile: []; host: [] }>();
const label = computed(() => (props.connection === 'connected' ? 'Live' : connectionLabel(props.connection)));
</script>

<template>
  <header class="controller-header controller-bar">
    <button v-if="player" class="who" type="button" aria-label="Your profile" @click="$emit('profile')">
      <AvatarMark :avatar="player.avatar" :colour="player.colour" :size="36" :host="player.isHost" />
      <strong>{{ player.displayName }}</strong>
      <HostCrown v-if="player.isHost" />
    </button>
    <strong v-else class="display brand">Playroom</strong>
    <span class="status" role="status">
      <span class="status-dot" :class="{ off: connection === 'disconnected', wait: connection === 'reconnecting' }" />
      {{ label }}
    </span>
    <button v-if="player?.isHost" class="btn secondary small" type="button" @click="$emit('host')">Host</button>
  </header>
</template>

<style scoped>
.controller-header {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: calc(6px + var(--safe-top)) 12px 6px;
  border-bottom: 1px solid var(--ctl-line);
}
.who {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  background: none;
  border: 0;
  padding: 0;
  min-height: 44px;
  color: inherit;
  text-align: left;
}
.who strong { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.brand { flex: 1; font-size: 1.6rem; }
.status { display: inline-flex; align-items: center; gap: 6px; font-size: 0.85rem; white-space: nowrap; }
</style>

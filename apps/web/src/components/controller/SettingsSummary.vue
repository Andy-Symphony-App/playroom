<script setup lang="ts">
import type { PublicGame, PublicSessionState } from '@playroom/shared';
import { computed } from 'vue';
import { settingHighlights } from '../../lib/settings';

const props = defineProps<{ state: PublicSessionState; game: PublicGame }>();
const items = computed(() => settingHighlights(props.game, props.state.gameConfig, props.state.players.filter((player) => player.connected).length));
</script>

<template>
  <div class="ctl-chips">
    <span v-for="item in items" :key="item.label" class="ctl-chip plain">{{ item.value }} {{ item.label }}</span>
  </div>
</template>

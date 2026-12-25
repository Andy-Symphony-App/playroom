<script setup lang="ts">
import { CATEGORY_LABELS, type PublicGame } from '@playroom/shared';
import { computed } from 'vue';
import GameCard from './GameCard.vue';
import ScreenLayout from './ScreenLayout.vue';

const props = defineProps<{ catalogue: PublicGame[]; busy: boolean }>();
defineEmits<{ choose: [gameId: string] }>();
const playable = computed(() => props.catalogue.filter((game) => game.availability === 'available'));
const later = computed(() => props.catalogue.filter((game) => game.availability !== 'available'));
</script>

<template>
  <ScreenLayout>
    <h2 class="display ctl-title">Choose a game</h2>
    <p class="muted">You are the host. Tap a game when everyone is ready.</p>
    <GameCard v-for="game in playable" :key="game.id" :game="game" :disabled="busy" @click="$emit('choose', game.id)" />
    <details>
      <summary>Coming soon ({{ later.length }})</summary>
      <div class="later">
        <button v-for="game in later" :key="game.id" class="btn secondary soon" type="button" :disabled="busy" @click="$emit('choose', game.id)">
          <strong>{{ game.name }}</strong>
          <span class="muted">{{ CATEGORY_LABELS[game.category] }}</span>
        </button>
      </div>
    </details>
  </ScreenLayout>
</template>

<style scoped>
summary { min-height: 44px; align-content: center; cursor: pointer; }
.later { display: grid; gap: 8px; }
.soon { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
</style>

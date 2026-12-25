<script setup lang="ts">
import type { PublicGame } from '@playroom/shared';
import { CATEGORY_LABELS } from '@playroom/shared';
import GameArtwork from '../GameArtwork.vue';

defineProps<{ game: PublicGame }>();
</script>

<template>
  <button class="game-card" type="button" :data-game="game.id" :aria-label="game.name">
    <GameArtwork :game-id="game.id" :category="game.category" :name="game.name" :playable="true" />
    <span class="copy">
      <strong class="display">{{ game.name }}</strong>
      <span class="muted">{{ CATEGORY_LABELS[game.category] }} · {{ game.minPlayers }}–{{ game.maxPlayers }} players</span>
    </span>
    <span class="go" aria-hidden="true">›</span>
  </button>
</template>

<style scoped>
.game-card {
  display: grid;
  grid-template-columns: 112px 1fr auto;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px;
  text-align: left;
  color: var(--ctl-ink);
  background: var(--ctl-surface);
  border: 2px solid var(--ctl-accent);
  border-radius: 20px;
}
.game-card :deep(.artwork) { min-height: 96px; border-radius: 14px; background-color: #10121a; }
.copy { display: grid; gap: 4px; }
strong { font-size: 2rem; line-height: 1; }
.go { font-size: 2rem; padding-right: 6px; }
</style>

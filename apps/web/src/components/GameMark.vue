<script setup lang="ts">
import type { GameCategory } from '@playroom/shared';

defineProps<{
  gameId: string;
  category: GameCategory;
  name: string;
  size?: number;
}>();
</script>

<template>
  <span
    class="mark"
    :class="[`cat-${category}`, { 'belief-mark': gameId === 'beyond-belief' }]"
    :style="size ? { width: `${size}px`, height: `${size}px` } : undefined"
    :aria-hidden="true"
  >
    <svg v-if="gameId === 'shake-it'" viewBox="0 0 64 64">
      <circle cx="32" cy="34" r="16" fill="currentColor" />
      <path d="M18 18c6-8 22-8 28 0M14 26c4-6 12-8 18-6M50 26c-4-6-12-8-18-6" fill="none" stroke="currentColor" stroke-width="3" />
    </svg>
    <svg v-else-if="gameId === 'name-that-tune'" viewBox="0 0 64 64">
      <path d="M24 46a8 8 0 1 0 0.1 0V18l24-6v28" fill="none" stroke="currentColor" stroke-width="4" />
    </svg>
    <svg v-else-if="gameId === 'closest-wins'" viewBox="0 0 64 64">
      <circle cx="32" cy="32" r="18" fill="none" stroke="currentColor" stroke-width="4" />
      <circle cx="32" cy="32" r="6" fill="currentColor" />
    </svg>
    <svg v-else-if="gameId === 'word-mischief'" viewBox="0 0 64 64">
      <rect x="12" y="14" width="26" height="34" rx="3" fill="none" stroke="currentColor" stroke-width="3" />
      <rect x="26" y="16" width="26" height="34" rx="3" fill="none" stroke="currentColor" stroke-width="3" />
    </svg>
    <svg v-else-if="gameId === 'lost-in-doodle'" viewBox="0 0 64 64">
      <rect x="12" y="14" width="40" height="36" rx="6" fill="none" stroke="currentColor" stroke-width="3" />
      <path d="M20 38c6-10 12-4 16-10 4 8 8 4 12 10" fill="none" stroke="currentColor" stroke-width="3" />
    </svg>
    <svg v-else-if="gameId === 'beyond-belief'" viewBox="0 0 64 64" fill="none" stroke="currentColor">
      <circle cx="27" cy="27" r="20" stroke-width="4" />
      <path d="m42 42 13 13" stroke-width="7" stroke-linecap="round" />
      <path d="M14 28q13-15 26 0-13 13-26 0Z" stroke-width="2.5" />
      <circle cx="27" cy="28" r="4" fill="currentColor" />
    </svg>
    <svg v-else-if="gameId === 'the-eliminator'" viewBox="0 0 64 64">
      <path d="M18 46 L32 14 L46 46 Z" fill="none" stroke="currentColor" stroke-width="4" />
    </svg>
    <svg v-else viewBox="0 0 64 64">
      <rect x="16" y="16" width="32" height="32" rx="8" fill="none" stroke="currentColor" stroke-width="4" />
      <text x="32" y="38" text-anchor="middle" font-size="16" fill="currentColor">{{ name.slice(0, 1) }}</text>
    </svg>
  </span>
</template>

<style scoped>
.mark {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  background: color-mix(in srgb, var(--accent) 18%, #101218);
  color: var(--accent);
}

svg {
  width: 58%;
  height: 58%;
}
.belief-mark { background: #233a37; color: #ffbf82; }
</style>

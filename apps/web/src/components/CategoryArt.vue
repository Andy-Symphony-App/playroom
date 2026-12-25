<script setup lang="ts">
import type { GameCategory } from '@playroom/shared';

defineProps<{
  category: GameCategory;
}>();
</script>

<template>
  <span class="art" :class="`cat-${category}`" aria-hidden="true">
    <svg v-if="category === 'quiz'" viewBox="0 0 160 120">
      <circle cx="80" cy="58" r="34" fill="none" stroke="currentColor" stroke-width="6" />
      <path d="M80 28v8M80 80v8M50 58h8M102 58h8" stroke="currentColor" stroke-width="5" />
      <path d="M68 50c0-8 24-8 24 2 0 8-12 8-12 16" fill="none" stroke="currentColor" stroke-width="6" />
      <circle cx="80" cy="78" r="3.5" fill="currentColor" />
    </svg>
    <svg v-else-if="category === 'party'" viewBox="0 0 160 120">
      <path d="M48 86c8-28 20-46 32-58 12 12 24 30 32 58" fill="none" stroke="currentColor" stroke-width="6" />
      <circle cx="80" cy="28" r="8" fill="currentColor" />
      <path d="M36 40l10 6M124 40l-10 6M30 70h14M116 70h14" stroke="currentColor" stroke-width="5" />
    </svg>
    <svg v-else-if="category === 'panel'" viewBox="0 0 160 120">
      <rect x="46" y="34" width="68" height="52" rx="10" fill="none" stroke="currentColor" stroke-width="6" />
      <path d="M62 86v12h36V86" fill="none" stroke="currentColor" stroke-width="6" />
      <circle cx="80" cy="58" r="10" fill="currentColor" />
    </svg>
    <svg v-else-if="category === 'escape'" viewBox="0 0 160 120">
      <rect x="52" y="48" width="56" height="42" rx="8" fill="none" stroke="currentColor" stroke-width="6" />
      <path d="M64 48v-10a16 16 0 0 1 32 0v10" fill="none" stroke="currentColor" stroke-width="6" />
      <circle cx="80" cy="68" r="5" fill="currentColor" />
    </svg>
    <svg v-else viewBox="0 0 160 120">
      <circle cx="72" cy="54" r="22" fill="none" stroke="currentColor" stroke-width="6" />
      <path d="M88 70l24 24" stroke="currentColor" stroke-width="7" />
      <path d="M64 54h16" stroke="currentColor" stroke-width="5" />
    </svg>
  </span>
</template>

<style scoped>
.art {
  display: grid;
  place-items: center;
  color: var(--accent);
}

svg {
  width: min(180px, 42%);
  height: auto;
}
</style>

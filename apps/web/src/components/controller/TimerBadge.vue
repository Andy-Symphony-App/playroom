<script setup lang="ts">
defineProps<{ seconds: number | null; paused?: boolean }>();
</script>

<template>
  <span v-if="paused" class="timer-badge">Paused</span>
  <span v-else-if="seconds !== null" class="timer-badge" :class="{ low: seconds <= 10 }" role="timer">{{ seconds }}s</span>
</template>

<style scoped>
.timer-badge {
  display: inline-block;
  min-width: 56px;
  text-align: center;
  font-weight: 800;
  font-size: 1.2rem;
  border-radius: 999px;
  padding: 2px 10px;
  border: 2px solid var(--ctl-accent);
  font-variant-numeric: tabular-nums;
}
.low { background: var(--ctl-accent); color: var(--ctl-accent-ink); }
</style>

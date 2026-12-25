<script setup lang="ts">
defineProps<{
  label?: string;
}>();
</script>

<template>
  <p class="loading" role="status">{{ label ?? 'Loading…' }}</p>
</template>

<style scoped>
.loading {
  margin: 0;
  color: var(--muted);
}
</style>

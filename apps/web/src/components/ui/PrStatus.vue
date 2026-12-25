<script setup lang="ts">
defineProps<{
  tone?: 'ok' | 'wait' | 'off';
  label: string;
}>();
</script>

<template>
  <span class="status">
    <span class="status-dot" :class="{ wait: tone === 'wait', off: tone === 'off' }" />
    {{ label }}
  </span>
</template>

<style scoped>
.status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
</style>

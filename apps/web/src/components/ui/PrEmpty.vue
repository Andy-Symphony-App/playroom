<script setup lang="ts">
defineProps<{
  title: string;
  body: string;
}>();
</script>

<template>
  <div class="empty">
    <strong>{{ title }}</strong>
    <p class="muted">{{ body }}</p>
    <slot />
  </div>
</template>

<style scoped>
.empty {
  padding: 20px 0;
}

p {
  margin: 8px 0 0;
}
</style>

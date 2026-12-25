<script setup lang="ts">
defineProps<{ reconnecting: boolean }>();
</script>

<template>
  <div class="ctl-card ctl-center grow" role="status">
    <span class="spinner" aria-hidden="true" />
    <h2>Waiting for Playroom</h2>
    <p class="muted">
      {{ reconnecting ? 'Looking for the current session. This page continues when it is ready.' : 'Playroom is not available yet. This page continues when a session is ready.' }}
    </p>
  </div>
</template>

<style scoped>
.spinner {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 4px solid var(--ctl-line);
  border-top-color: var(--ctl-accent);
  animation: spin 1s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
</style>

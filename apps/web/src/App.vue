<script setup lang="ts">
import { useDevExitShortcut } from './composables/useDevExitShortcut';

useDevExitShortcut();
</script>

<template>
  <RouterView />
</template>

<script setup lang="ts">
defineProps<{ isHost: boolean; busy: boolean; hostName: string; rematchLabel?: string }>();
defineEmits<{ rematch: []; menu: [] }>();
</script>

<template>
  <template v-if="isHost">
    <button class="btn big" type="button" :disabled="busy" @click="$emit('rematch')">{{ rematchLabel ?? 'Rematch' }}</button>
    <button class="btn secondary" type="button" :disabled="busy" @click="$emit('menu')">Return to Menu</button>
  </template>
  <p v-else class="ctl-reason" role="status">Waiting for {{ hostName }} to start a rematch or pick another game.</p>
</template>

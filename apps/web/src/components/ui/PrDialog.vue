<script setup lang="ts">
import { useId } from 'vue';

defineProps<{
  open: boolean;
  title: string;
  confirmLabel?: string;
  danger?: boolean;
}>();

const emit = defineEmits<{
  confirm: [];
  cancel: [];
}>();
const titleId = useId();
</script>

<template>
  <div v-if="open" class="backdrop" role="presentation" @click.self="emit('cancel')">
    <div class="dialog pr-card" role="dialog" aria-modal="true" :aria-labelledby="titleId">
      <h2 :id="titleId">{{ title }}</h2>
      <div class="body">
        <slot />
      </div>
      <div class="row">
        <button class="pr-btn secondary" type="button" @click="emit('cancel')">Cancel</button>
        <button class="pr-btn" :class="{ danger }" type="button" @click="emit('confirm')">
          {{ confirmLabel ?? 'Confirm' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.62);
  display: grid;
  place-items: center;
  padding: 20px;
  z-index: 30;
}

.dialog {
  width: min(440px, 100%);
}

h2 {
  margin: 0;
}
</style>

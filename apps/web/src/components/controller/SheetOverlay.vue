<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';

const props = defineProps<{ open: boolean; title: string }>();
const emit = defineEmits<{ close: [] }>();
const closeButton = ref<{ focus(): void } | null>(null);

watch(
  () => props.open,
  async (open) => {
    if (open) {
      await nextTick();
      closeButton.value?.focus();
    }
  },
);
</script>

<template>
  <div v-if="open" class="sheet-backdrop" @click.self="emit('close')" @keydown.esc="emit('close')">
    <section class="sheet" role="dialog" aria-modal="true" :aria-label="title">
      <header>
        <h2>{{ title }}</h2>
        <button ref="closeButton" class="btn secondary small" type="button" @click="emit('close')">Close</button>
      </header>
      <div class="sheet-body"><slot /></div>
      <div v-if="$slots.actions" class="ctl-actions"><slot name="actions" /></div>
    </section>
  </div>
</template>

<style scoped>
.sheet-backdrop {
  position: absolute;
  inset: 0;
  z-index: 10;
  background: rgba(5, 4, 10, 0.7);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.sheet {
  width: min(640px, 100%);
  max-height: calc(100% - 24px - var(--safe-top));
  display: flex;
  flex-direction: column;
  background: var(--ctl-bg);
  border: 1px solid var(--ctl-line);
  border-radius: 22px 22px 0 0;
  overflow: hidden;
  animation: sheet-up 0.2s ease-out;
}
header { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 14px; }
h2 { font-size: 1.2rem; }
.sheet-body { overflow-y: auto; overscroll-behavior: contain; display: grid; gap: 12px; padding: 4px 14px calc(16px + var(--safe-bottom)); }
@keyframes sheet-up { from { transform: translateY(24px); opacity: 0; } }
</style>

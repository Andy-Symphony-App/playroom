import { onUnmounted, ref, watch } from 'vue';
import { isLocked } from '../lib/action-lock';

/** Stops a double tap sending the same command twice. The server still validates every command. */
export function useActionLock(currentKey: () => string, error: () => string | null) {
  const sentAt = ref<number | null>(null);
  const sentKey = ref('');
  const now = ref(Date.now());
  const timer = window.setInterval(() => {
    if (sentAt.value !== null) now.value = Date.now();
  }, 100);
  onUnmounted(() => window.clearInterval(timer));
  watch(error, (message) => {
    if (message) sentAt.value = null;
  });

  const locked = () => isLocked(sentAt.value, sentKey.value, currentKey(), Math.max(now.value, sentAt.value ?? 0));

  return {
    locked,
    run(action: () => void) {
      if (locked()) return;
      sentAt.value = Date.now();
      now.value = sentAt.value;
      sentKey.value = currentKey();
      action();
    },
  };
}

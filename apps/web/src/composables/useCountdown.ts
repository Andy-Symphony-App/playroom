import type { PublicGameplayState } from '@playroom/shared';
import { computed, onMounted, onUnmounted, ref } from 'vue';

export function useCountdown(game: () => PublicGameplayState | null | undefined) {
  const now = ref(Date.now());
  let timer: number | undefined;
  onMounted(() => {
    timer = window.setInterval(() => {
      now.value = Date.now();
    }, 200);
  });
  onUnmounted(() => window.clearInterval(timer));

  return computed(() => {
    const current = game();
    if (!current) return null;
    if (!current.paused && current.deadlineAt) {
      return Math.max(0, Math.ceil((current.deadlineAt - now.value) / 1000));
    }
    return current.remainingMs == null ? null : Math.ceil(current.remainingMs / 1000);
  });
}

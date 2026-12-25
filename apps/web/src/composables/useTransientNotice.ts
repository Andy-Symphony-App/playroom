import { onUnmounted, ref, watch } from 'vue';

export const NOTICE_MS = 6000;

/** Shows a host-change message for a few seconds when it changes, then hides it. */
export function useTransientNotice(source: () => { notice: string | null; noticeId: number } | undefined) {
  const message = ref<string | null>(null);
  let timer: number | undefined;
  watch(
    () => source()?.noticeId,
    (id, previous) => {
      const notice = source()?.notice ?? null;
      if (id === undefined || previous === undefined || !notice) return;
      message.value = notice;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => (message.value = null), NOTICE_MS);
    },
    { immediate: true },
  );
  onUnmounted(() => window.clearTimeout(timer));
  return message;
}

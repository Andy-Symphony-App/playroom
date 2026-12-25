import { onBeforeUnmount, onMounted } from 'vue';

/**
 * Keeps --app-height equal to the visible viewport, so the bottom action bar stays
 * above browser chrome and the on-screen keyboard. CSS falls back to 100dvh.
 */
export function useViewportHeight() {
  const viewport = typeof window === 'undefined' ? null : window.visualViewport;
  const update = () => {
    if (!viewport || viewport.scale > 1.01) return;
    document.documentElement.style.setProperty('--app-height', `${Math.round(viewport.height)}px`);
    window.scrollTo(0, 0);
  };
  onMounted(() => {
    update();
    viewport?.addEventListener('resize', update);
  });
  onBeforeUnmount(() => {
    viewport?.removeEventListener('resize', update);
    document.documentElement.style.removeProperty('--app-height');
  });
}

export const MIN_LOCK_MS = 400;
export const MAX_LOCK_MS = 4000;

/**
 * Decides whether a sent command still blocks a repeat tap.
 * It releases once the server state has moved on (after a short minimum, so a
 * double tap cannot fire twice or land on the next screen's button) or after a timeout so a lost reply never sticks.
 */
export function isLocked(sentAt: number | null, sentKey: string, currentKey: string, now: number): boolean {
  if (sentAt === null) return false;
  const elapsed = now - sentAt;
  if (elapsed >= MAX_LOCK_MS) return false;
  if (elapsed < MIN_LOCK_MS) return true;
  return sentKey === currentKey;
}

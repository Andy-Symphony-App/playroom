export interface BuzzClaim {
  playerId: string;
  receivedAt: number;
}

export function arbitrateBuzz(claims: BuzzClaim[]): BuzzClaim | null {
  if (claims.length === 0) {
    return null;
  }
  return [...claims].sort((left, right) => left.receivedAt - right.receivedAt || left.playerId.localeCompare(right.playerId))[0] ?? null;
}

export function createScoreboard(playerIds: string[]): Record<string, number> {
  return Object.fromEntries(playerIds.map((playerId) => [playerId, 0]));
}

export function addScore(scores: Record<string, number>, playerId: string, delta: number): Record<string, number> {
  return {
    ...scores,
    [playerId]: (scores[playerId] ?? 0) + delta,
  };
}

export interface RoundTimer {
  startedAt: number;
  durationMs: number;
}

export function remainingMs(timer: RoundTimer, now: number): number {
  return Math.max(0, timer.startedAt + timer.durationMs - now);
}

export function splitPublicAndPrivateState<TPublic, TPrivate>(
  publicState: TPublic,
  privateState: TPrivate,
): { publicState: TPublic; privateState: TPrivate } {
  return { publicState, privateState };
}

export function omitSecrets<T extends Record<string, unknown>>(state: T, secretKeys: string[]): Record<string, unknown> {
  const next = { ...state };
  for (const key of secretKeys) {
    delete next[key];
  }
  return next;
}

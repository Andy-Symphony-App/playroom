import type { PlayerCredentials } from '@playroom/shared';

export function credentialsMatchSession(
  credentials: PlayerCredentials | null | undefined,
  sessionId: string | null | undefined,
): boolean {
  return Boolean(credentials && sessionId && credentials.sessionId === sessionId);
}

export function isStaleCredentialError(code: string | undefined, resumeInFlight = false): boolean {
  return code === 'SESSION_EXPIRED' || (code === 'PLAYER_UNAUTHORISED' && resumeInFlight);
}

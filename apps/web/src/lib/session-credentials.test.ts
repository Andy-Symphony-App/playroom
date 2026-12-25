import { describe, expect, it } from 'vitest';
import { credentialsMatchSession, isStaleCredentialError } from './session-credentials';

const credentials = {
  sessionId: 'session-a',
  playerId: 'player-1',
  reconnectToken: 'token-1',
};

describe('session credentials', () => {
  it('accepts credentials only for the current session', () => {
    expect(credentialsMatchSession(credentials, 'session-a')).toBe(true);
    expect(credentialsMatchSession(credentials, 'session-b')).toBe(false);
    expect(credentialsMatchSession(credentials, null)).toBe(false);
    expect(credentialsMatchSession(null, 'session-a')).toBe(false);
  });

  it('treats expired sessions and invalid player credentials as stale', () => {
    expect(isStaleCredentialError('SESSION_EXPIRED')).toBe(true);
    expect(isStaleCredentialError('PLAYER_UNAUTHORISED')).toBe(false);
    expect(isStaleCredentialError('PLAYER_UNAUTHORISED', true)).toBe(true);
    expect(isStaleCredentialError('HOST_UNAUTHORISED')).toBe(false);
  });
});

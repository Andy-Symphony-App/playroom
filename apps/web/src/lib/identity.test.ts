import { PLAYER_AVATARS, PLAYER_COLOURS } from '@playroom/shared';
import { describe, expect, it } from 'vitest';
import { pickUnusedIdentity } from './identity';

describe('player identities', () => {
  it('gives a new guest a look that is not already taken', () => {
    const identity = pickUnusedIdentity([
      { avatar: PLAYER_AVATARS[0]!, colour: PLAYER_COLOURS[0]! },
      { avatar: PLAYER_AVATARS[1]!, colour: PLAYER_COLOURS[1]! },
    ]);
    expect(identity.avatar).toBe(PLAYER_AVATARS[2]);
    expect(identity.colour).toBe(PLAYER_COLOURS[2]);
  });

  it('still returns a valid identity when every default is taken', () => {
    const identity = pickUnusedIdentity(
      PLAYER_AVATARS.map((avatar, index) => ({
        avatar,
        colour: PLAYER_COLOURS[index % PLAYER_COLOURS.length]!,
      })),
    );
    expect(PLAYER_AVATARS).toContain(identity.avatar);
    expect(PLAYER_COLOURS).toContain(identity.colour);
  });
});

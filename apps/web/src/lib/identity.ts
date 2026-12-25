import { PLAYER_AVATARS, PLAYER_COLOURS, pickUnusedAvatar, type PlayerAvatar } from '@playroom/shared';

export function pickUnusedIdentity(players: Array<{ avatar: string; colour: string }>): {
  avatar: PlayerAvatar;
  colour: (typeof PLAYER_COLOURS)[number];
} {
  const usedColours = new Set(players.map((player) => player.colour));
  return {
    avatar: pickUnusedAvatar(players.map((player) => player.avatar)),
    colour: PLAYER_COLOURS.find((colour) => !usedColours.has(colour)) ?? PLAYER_COLOURS[0],
  };
}

export { PLAYER_AVATARS };

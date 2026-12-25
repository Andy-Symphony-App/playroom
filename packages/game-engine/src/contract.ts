import type {
  DeviceCapabilityName,
  GameAvailability,
  GameCategory,
  GameConfigField,
  PublicGame,
} from '@playroom/shared';
import type { ZodType } from 'zod';

export interface GameMechanics {
  sharedTelevisionState: boolean;
  privatePlayerState: boolean;
  privateHostState: boolean;
  rounds: boolean;
  timers: boolean;
  scores: boolean;
  buzzerArbitration: boolean;
  anonymousSubmissions: boolean;
  privateVoting: boolean;
  rotatingJudges: boolean;
  playerInventories: boolean;
  contentSelection: boolean;
  personalisation: boolean;
  reconnection: boolean;
}

export const defaultMechanics: GameMechanics = {
  sharedTelevisionState: true,
  privatePlayerState: true,
  privateHostState: true,
  rounds: false,
  timers: false,
  scores: false,
  buzzerArbitration: false,
  anonymousSubmissions: false,
  privateVoting: false,
  rotatingJudges: false,
  playerInventories: false,
  contentSelection: false,
  personalisation: false,
  reconnection: true,
};

export interface GameRegistration {
  id: string;
  name: string;
  description: string;
  category: GameCategory;
  availability: GameAvailability;
  minPlayers: number;
  maxPlayers: number;
  requiredCapabilities: DeviceCapabilityName[];
  configFields: GameConfigField[];
  defaultConfig: Record<string, string | number>;
  configSchema: ZodType<Record<string, string | number>>;
  mechanics: GameMechanics;
}

export function toPublicGame(game: GameRegistration): PublicGame {
  return {
    id: game.id,
    name: game.name,
    description: game.description,
    category: game.category,
    availability: game.availability,
    minPlayers: game.minPlayers,
    maxPlayers: game.maxPlayers,
    requiredCapabilities: game.requiredCapabilities,
    configFields: game.configFields,
    defaultConfig: game.defaultConfig,
  };
}

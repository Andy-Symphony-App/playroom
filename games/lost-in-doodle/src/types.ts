import type {
  DeviceCapabilityName,
  GameAvailability,
  GameCategory,
  GameConfigField,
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

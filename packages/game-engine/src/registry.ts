import { shakeItGame } from '@playroom/shake-it';
import { wordMischiefGame } from '@playroom/word-mischief';
import { lostInDoodleGame } from '@playroom/lost-in-doodle';
import { beliefConfigFields, beliefConfigSchema, defaultBeliefConfig } from '@playroom/beyond-belief';
import type { GameCategory, PublicGame } from '@playroom/shared';
import { comingSoonGames } from './coming-soon.js';
import { defaultMechanics, toPublicGame, type GameRegistration } from './contract.js';

const beyondBelief: GameRegistration = {
  id: 'beyond-belief', name: 'Beyond Belief', description: 'Extraordinary stories. Questionable witnesses.',
  category: 'panel', availability: 'available', minPlayers: 1, maxPlayers: 12, requiredCapabilities: ['touch'],
  configFields: beliefConfigFields, defaultConfig: defaultBeliefConfig, configSchema: beliefConfigSchema,
  mechanics: {
    ...defaultMechanics, privateHostState: false, rounds: true, timers: true, scores: true,
    privateVoting: true, contentSelection: true, personalisation: true,
  },
};

const games: GameRegistration[] = [shakeItGame, wordMischiefGame, lostInDoodleGame, beyondBelief, ...comingSoonGames];

const gamesById = new Map(games.map((game) => [game.id, game]));

export function listGames(): GameRegistration[] {
  return [...games];
}

export function listPublicGames(): PublicGame[] {
  return games.map(toPublicGame);
}

export function getGame(gameId: string): GameRegistration | undefined {
  return gamesById.get(gameId);
}

export function listGamesByCategory(category: GameCategory): GameRegistration[] {
  return games.filter((game) => game.category === category);
}

export function parseGameConfig(
  gameId: string,
  config: Record<string, string | number>,
): Record<string, string | number> {
  const game = getGame(gameId);
  if (!game) {
    throw new Error(`Unknown game: ${gameId}`);
  }
  return game.configSchema.parse({ ...game.defaultConfig, ...config });
}

import type { PublicGame, PublicSessionState } from '@playroom/shared';
import { beliefAdvanceLabel } from './belief';

export type ControllerView = 'choose' | 'intro' | 'settings' | 'lobby';

export function hostView(screen: PublicSessionState['screen'] | undefined): ControllerView {
  if (screen === 'game-info') return 'intro';
  if (screen === 'game-config') return 'settings';
  if (screen === 'lobby') return 'lobby';
  return 'choose';
}

export function playMode(gameId: string | null, playerCount: number): string {
  if (gameId === 'beyond-belief') return playerCount < 3 ? 'Practice' : 'Panel';
  if (gameId === 'lost-in-doodle') return playerCount <= 1 ? 'Practice' : 'Party';
  if (playerCount <= 1) return 'Solo';
  if (gameId === 'word-mischief') return playerCount === 2 ? 'Creative' : 'Competitive';
  return 'Multiplayer';
}

export function lengthKey(gameId: string): 'roundCount' | 'questionQuantity' | 'storyLength' {
  if (gameId === 'lost-in-doodle') return 'storyLength';
  return ['word-mischief', 'beyond-belief'].includes(gameId) ? 'roundCount' : 'questionQuantity';
}

export function contentNoun(gameId: string): string {
  if (gameId === 'beyond-belief') return 'cases';
  if (gameId === 'lost-in-doodle') return 'prompts';
  return gameId === 'word-mischief' ? 'prompts' : 'questions';
}

export function gameLength(gameId: string, config: Record<string, string | number> | null, connected: number): number {
  if (gameId === 'beyond-belief' && config?.rotation === 'balanced' && connected >= 3) return connected;
  if (gameId === 'lost-in-doodle') return Math.max(1, connected) * Number(config?.setCount ?? 1);
  return Number(config?.[lengthKey(gameId)] ?? 0);
}

/** Explains why the game cannot start. Empty when it can. The server still validates every start. */
export function startBlockedReason(
  state: PublicSessionState | null,
  game: PublicGame | null,
  connection: string,
): string {
  if (connection !== 'connected') return 'Reconnecting to Playroom…';
  if (!state || !game) return 'Choose a game first.';
  if (game.availability !== 'available') return `${game.name} is not playable yet.`;
  const connected = state.players.filter((player) => player.connected).length;
  if (connected < game.minPlayers) {
    return `${game.name} needs at least ${game.minPlayers} connected player${game.minPlayers === 1 ? '' : 's'}.`;
  }
  if (game.id === 'lost-in-doodle' && connected === 2) {
    return 'Lost in Doodle needs one player for practice, or at least three for a party game.';
  }
  const needed = gameLength(game.id, state.gameConfig, connected);
  const available = state.matchingContentCount;
  if (available !== null && available < needed) {
    return `Needs ${needed} ${contentNoun(game.id)} but only ${available} match. Change the settings.`;
  }
  return '';
}

/** Label for the host's in-game "move on" button, or null when the server advances by itself. */
export function hostAdvanceLabel(state: PublicSessionState | null): string | null {
  const game = state?.gameplay;
  if (!state || !game || game.paused || game.progression !== 'manual') return null;
  if (game.gameId === 'lost-in-doodle' || state.selectedGameId === 'lost-in-doodle') {
    if (game.phase === 'premiere-intro') return 'Start premiere';
    if (game.phase === 'premiere-story') return 'Next Reveal';
    if (game.phase === 'awards-results') return 'Open gallery';
    if (game.phase === 'gallery') return 'Finish game';
    if (game.phase === 'intro' || game.phase === 'howto') return 'Skip intro';
    return null;
  }
  if (game.gameId === 'beyond-belief' || state.selectedGameId === 'beyond-belief') return beliefAdvanceLabel(game);
  if (state.selectedGameId === 'word-mischief') {
    if (game.phase === 'reveal') {
      const shown = (game.currentSubmissionIndex ?? 0) + 1;
      const total = game.submissionCount ?? game.submittedPlayerIds?.length ?? shown;
      if (shown < total) return 'Next message';
      return state.players.length >= 3 && total >= 2 ? 'Start voting' : 'Show who wrote them';
    }
    if (game.phase === 'author-reveal') return 'Show round results';
    if (game.phase === 'round-score') return 'Show standings';
    if (game.phase === 'leaderboard') {
      return (game.roundNumber ?? 1) >= (game.roundCount ?? 1) ? 'Finish game' : 'Next round';
    }
    return null;
  }
  if (game.phase === 'reveal' || game.phase === 'leaderboard') return 'Continue';
  return null;
}

export function isFinished(phase: string | undefined): boolean {
  return phase === 'complete' || phase === 'aborted';
}

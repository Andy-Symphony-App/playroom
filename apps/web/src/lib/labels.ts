import type { TvScreen } from '@playroom/shared';

const SCREEN_LABELS: Record<TvScreen, string> = {
  welcome: 'Welcome',
  'main-menu': 'Main menu',
  category: 'Choosing a category',
  'game-info': 'Game details',
  'game-config': 'Game setup',
  lobby: 'Lobby',
  playing: 'Playing',
};

export function screenLabel(screen: string | null | undefined): string {
  if (!screen) {
    return 'Welcome';
  }
  return SCREEN_LABELS[screen as TvScreen] ?? screen;
}

export function connectionLabel(connection: string): string {
  if (connection === 'connected') {
    return 'Connected';
  }
  if (connection === 'reconnecting') {
    return 'Reconnecting';
  }
  return 'Disconnected';
}

export function televisionStatusLabel(displayCount: number): string {
  if (displayCount <= 0) {
    return 'No television display connected';
  }
  if (displayCount === 1) {
    return 'Television display connected';
  }
  return `${displayCount} television displays connected`;
}

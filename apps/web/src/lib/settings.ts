import type { PublicGame } from '@playroom/shared';
import { gameLength } from './controller';

export interface SettingHighlight {
  value: string;
  label: string;
}

/** The few settings people care about, worded for phones and the television. */
export function settingHighlights(game: PublicGame, config: Record<string, string | number> | null, connected = 0): SettingHighlight[] {
  if (!config) return [];
  const option = (key: string) =>
    game.configFields.find((field) => field.key === key)?.options?.find((entry) => entry.value === config[key])?.label ??
    String(config[key] ?? '');
  if (game.id === 'beyond-belief') {
    const rounds = gameLength(game.id, config, connected);
    return [
      { value: String(rounds), label: rounds === 1 ? 'case' : 'cases' },
      ...(connected >= 3 && config.rotation ? [{ value: option('rotation'), label: 'role rotation' }] : []),
      { value: option('progression'), label: 'story progression' },
      { value: option('contentProfile'), label: 'content' },
    ];
  }
  if (game.id === 'lost-in-doodle') {
    return [
      { value: String(config.storyLength ?? 4), label: 'contributions' },
      { value: `${config.drawingSeconds ?? 45}s`, label: 'to draw' },
      { value: option('contentProfile'), label: 'content' },
    ];
  }
  if (game.id === 'word-mischief') {
    return [
      { value: String(config.roundCount), label: config.roundCount === 1 ? 'round' : 'rounds' },
      { value: `${config.writingSeconds}s`, label: 'to write' },
      { value: option('contentProfile'), label: 'content' },
    ];
  }
  return [
    { value: String(config.questionQuantity), label: config.questionQuantity === 1 ? 'question' : 'questions' },
    ...(config.quizPack ? [{ value: option('quizPack'), label: 'pack' }] : []),
    { value: option('difficulty'), label: 'difficulty' },
    { value: option('contentProfile'), label: 'content' },
  ];
}

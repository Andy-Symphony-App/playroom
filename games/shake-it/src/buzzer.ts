import type { ShakeItMatch } from './engine.js';

export type BuzzerSource = 'touch' | 'motion';

export interface BuzzerEvent {
  playerId: string;
  questionId: string;
  source: BuzzerSource;
}

export function submitBuzzerEvent(match: ShakeItMatch, event: BuzzerEvent): void {
  match.buzz(event.playerId, event.questionId, event.source);
}

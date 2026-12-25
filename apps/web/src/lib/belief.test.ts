import type { BeliefPublic, PlayerGameplayView, PublicGameplayState } from '@playroom/shared';
import { describe, expect, it } from 'vitest';
import { beliefAdvanceLabel, beliefSources, canExtendBelief, currentBeliefView } from './belief';

const belief: BeliefPublic = {
  subject: 'An unusual record',
  category: 'History',
  roundId: 'case-1',
  stories: [{ id: 'a', title: 'The first story', playerId: null }, { id: 'b', title: 'The second story', playerId: null }],
  activeStoryId: 'a',
  votesIn: 0,
  eligibleVotes: 1,
  opportunities: {},
  comparable: false,
  practice: false,
};
const game = (phase: string, values: Partial<PublicGameplayState> = {}) => ({
  gameId: 'beyond-belief', phase, belief, progression: 'manual', paused: false, roundNumber: 1, roundCount: 2, ...values,
}) as PublicGameplayState;

describe('Beyond Belief controller actions', () => {
  it('moves through stories and uses a separate practice opening', () => {
    expect(beliefAdvanceLabel(game('round-intro'))).toBe('Assign roles');
    expect(beliefAdvanceLabel(game('round-intro', { belief: { ...belief, practice: true } }))).toBe('Hear the first story');
    expect(beliefAdvanceLabel(game('presentation'))).toBe('Hear the next story');
    expect(beliefAdvanceLabel(game('presentation', { belief: { ...belief, activeStoryId: 'b' } }))).toBe('Start questioning');
    expect(beliefAdvanceLabel(game('leaderboard'))).toBe('Open the next case');
    expect(beliefAdvanceLabel(game('leaderboard', { roundNumber: 2 }))).toBe('Finish game');
  });

  it('never offers an early vote close and only extends questioning', () => {
    expect(beliefAdvanceLabel(game('voting'))).toBeNull();
    expect(beliefAdvanceLabel(game('vote-lock'))).toBeNull();
    expect(beliefAdvanceLabel(game('intro', { progression: 'automatic' }))).toBeNull();
    expect(beliefAdvanceLabel(game('interrogation', { paused: true }))).toBeNull();
    expect(canExtendBelief(game('interrogation', { deadlineAt: null }))).toBe(true);
    expect(canExtendBelief(game('presentation'))).toBe(false);
    const disconnected = game('interrogation', { belief: { ...belief, disconnectedStoryteller: true } });
    expect(beliefAdvanceLabel(disconnected)).toBeNull();
    expect(canExtendBelief(disconnected)).toBe(false);
  });

  it('drops stale assignments when public and private events are out of step', () => {
    const view = {
      gameId: 'beyond-belief', questionId: 'case-1', phase: 'voting',
      belief: { role: 'investigator', canVote: true, confidenceEnabled: true },
    } as PlayerGameplayView;
    expect(currentBeliefView(game('voting'), view)).toEqual(view.belief);
    expect(currentBeliefView(game('vote-lock'), view)).toBeNull();
    expect(currentBeliefView(game('voting', { belief: { ...belief, roundId: 'case-2' } }), view)).toBeNull();
    expect(currentBeliefView(game('voting'), { ...view, gameId: 'word-mischief' })).toBeNull();
  });

  it('only links to HTTP(S) evidence sources', () => {
    expect(beliefSources({
      storyId: 'a', explanation: '', date: '', location: '',
      sources: [
        { name: 'Archive', url: 'https://example.test/record' },
        { name: 'Local path', url: '/some-file' },
        { name: 'Script', url: 'javascript:alert(1)' },
      ],
    })).toEqual([{ name: 'Archive', url: 'https://example.test/record' }]);
  });
});

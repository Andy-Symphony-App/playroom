import type { BeliefPublic, BeliefRole, PlayerGameplayView, PublicGameplayState } from '@playroom/shared';

export const beliefRoles: Record<BeliefRole, string> = {
  factual: 'Factual storyteller',
  fictional: 'Fictional storyteller',
  investigator: 'Investigator',
  spectator: 'Spectator',
};

export const beliefPhases: Record<string, { heading: string; instruction: string }> = {
  intro: { heading: 'Beyond Belief', instruction: 'Unbelievable stories. Only one actually happened.' },
  howto: { heading: 'How to investigate', instruction: 'Hear the stories, ask questions, and vote for the one that really happened.' },
  'round-intro': { heading: 'A new case', instruction: 'Look for the details that make a story hold up.' },
  roles: { heading: 'Private assignments', instruction: 'Check your phone for your role. Keep it secret.' },
  preparation: { heading: 'Prepare your case', instruction: 'Storytellers, read your private notes. Investigators, think of questions.' },
  storytellers: { heading: 'Meet the stories', instruction: 'Get familiar with the stories before hearing them.' },
  presentation: { heading: 'Give your account', instruction: 'Listen carefully to the current storyteller.' },
  interrogation: { heading: 'Question the stories', instruction: 'Investigators, ask for dates, places, or details. Storytellers, stick to your account.' },
  consideration: { heading: 'Put it together', instruction: 'Which story holds up? Make up your own mind.' },
  voting: { heading: 'Which story is true?', instruction: 'Investigators, vote privately on your phones.' },
  'vote-lock': { heading: 'Ballots locked', instruction: 'The vote is closed. The truth is next.' },
  truth: { heading: 'What really happened', instruction: '' },
  evidence: { heading: 'On the record', instruction: '' },
  scoring: { heading: 'Round points', instruction: '' },
  leaderboard: { heading: 'The case so far', instruction: '' },
  complete: { heading: 'Case closed', instruction: '' },
  paused: { heading: 'Investigation paused', instruction: 'The host can resume when everyone is ready.' },
  aborted: { heading: 'Case ended early', instruction: 'The host can choose what to play next.' },
};

export function beliefInstruction(phase: string, practice: boolean): string {
  if (practice && phase === 'presentation') return 'Read each account as it appears.';
  if (practice && phase === 'interrogation') return 'Compare the details. Which account still holds up?';
  return beliefPhases[phase]?.instruction ?? '';
}

export function beliefAdvanceLabel(game: PublicGameplayState): string | null {
  if (game.paused || game.progression !== 'manual') return null;
  if (game.belief?.disconnectedStoryteller &&
    ['round-intro', 'roles', 'preparation', 'storytellers', 'presentation', 'interrogation', 'consideration'].includes(game.phase)) return null;
  switch (game.phase) {
    case 'intro': return 'How to play';
    case 'howto': return 'Open the first case';
    case 'round-intro': return game.belief?.practice ? 'Hear the first story' : 'Assign roles';
    case 'roles': return 'Start preparation';
    case 'preparation': return 'Meet the storytellers';
    case 'storytellers': return 'Hear the first story';
    case 'presentation': {
      const { stories, activeStoryId } = game.belief ?? { stories: [], activeStoryId: null };
      const index = stories.findIndex((story) => story.id === activeStoryId);
      return index >= 0 && index < stories.length - 1 ? 'Hear the next story' : 'Start questioning';
    }
    case 'interrogation': return 'Finish questioning';
    case 'consideration': return 'Open voting';
    case 'truth': return 'Show the evidence';
    case 'evidence': return 'Show round points';
    case 'scoring': return 'Show standings';
    case 'leaderboard':
      return (game.roundNumber ?? game.questionNumber) >= (game.roundCount ?? game.questionCount) ? 'Finish game' : 'Open the next case';
    default: return null;
  }
}

export function canExtendBelief(game: PublicGameplayState | null | undefined): boolean {
  return Boolean(game && !game.paused && !game.belief?.disconnectedStoryteller && game.phase === 'interrogation');
}

/** Public and private events arrive separately. Never display last round's dossier or vote under the new case. */
export function currentBeliefView(game: PublicGameplayState | null, view: PlayerGameplayView | null) {
  const roundId = game?.belief?.roundId;
  if (!roundId || view?.gameId !== 'beyond-belief' || view.questionId !== roundId || view.phase !== game?.phase) return null;
  return view.belief ?? null;
}

export function beliefSources(truth: BeliefPublic['truth']): NonNullable<NonNullable<BeliefPublic['truth']>['sources']> {
  return (truth?.sources ?? []).filter(({ url }) => {
    try {
      return ['https:', 'http:'].includes(new URL(url).protocol);
    } catch {
      return false;
    }
  });
}

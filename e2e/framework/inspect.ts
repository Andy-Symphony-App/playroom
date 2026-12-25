export interface TestInspect {
  gameId: string | null;
  shake: {
    questionId: string | null;
    prompt: string | null;
    choices: string[];
    correctAnswer: string | null;
  } | null;
  players: Array<{
    id: string;
    displayName: string;
    simulated: boolean;
    view: {
      tiles?: Array<{ id: string; value: string }>;
      voteOptions?: Array<{ id: string; text: string }>;
      canBuzz?: boolean;
      canAnswer?: boolean;
      canWrite?: boolean;
      canVote?: boolean;
    } | null;
  }>;
}

export async function inspectTestServer(baseURL: string): Promise<TestInspect> {
  const response = await fetch(`${baseURL}/api/test/inspect`);
  if (!response.ok) {
    throw new Error('Test inspect is unavailable. Tests must use an isolated PLAYROOM_TEST server.');
  }
  return (await response.json()) as TestInspect;
}

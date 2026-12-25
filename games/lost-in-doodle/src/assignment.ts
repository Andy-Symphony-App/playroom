export function assignStoryIndex(playerIndex: number, stageIndex: number, playerCount: number): number {
  return (playerIndex - stageIndex + playerCount * 8) % playerCount;
}

export function contributorIndex(storyIndex: number, stageIndex: number, playerCount: number): number {
  return (storyIndex + stageIndex) % playerCount;
}

export function stageKind(stageIndex: number): 'draw' | 'write' {
  return stageIndex % 2 === 0 ? 'draw' : 'write';
}

export function assignmentTable(playerCount: number, storyLength: number): number[][] {
  return Array.from({ length: playerCount }, (_, storyIndex) =>
    Array.from({ length: storyLength }, (_, stageIndex) => contributorIndex(storyIndex, stageIndex, playerCount)),
  );
}

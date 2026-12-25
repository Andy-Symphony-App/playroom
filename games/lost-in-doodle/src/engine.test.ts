import { emptyArtwork } from '@playroom/drawing';
import { describe, expect, it } from 'vitest';
import { assignmentTable } from './assignment.js';
import { defaultDoodleConfig } from './config.js';
import { DoodleMatch } from './engine.js';
import { FAMILY_OPENING_COUNT, LOST_IN_DOODLE_PROMPTS } from './prompts.js';
import { listEligibleDoodlePrompts } from './select.js';

function players(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: `p${index + 1}`,
    displayName: `Player ${index + 1}`,
    connected: true,
    householdProfileId: null,
  }));
}

function prompts(count: number) {
  return LOST_IN_DOODLE_PROMPTS.filter((prompt) => !prompt.personalised).slice(0, count).map((prompt) => ({
    id: prompt.id,
    text: prompt.text,
    personalised: false,
  }));
}

function sketch() {
  return {
    ...emptyArtwork(),
    actions: [{
      kind: 'stroke' as const,
      id: 's1',
      tool: 'pen' as const,
      color: '#222222',
      width: 5,
      points: [{ x: 10, y: 10, t: 0 }, { x: 40, y: 40, t: 20 }],
    }],
  };
}

function startMatch(count: number, storyLength: 4 | 6 | 8 = 4, extras: Partial<typeof defaultDoodleConfig> = {}) {
  let now = 1_000;
  const match = new DoodleMatch(
    { ...defaultDoodleConfig, introSeconds: 1, drawingSeconds: 30, writingSeconds: 20, challenges: 'off', awards: 'off', ...extras, storyLength },
    prompts(Math.max(24, count * 2)),
    players(count),
    `seed-${count}-${storyLength}`,
    () => now,
  );
  match.start();
  const advanceClock = (ms: number) => {
    now += ms;
    match.tick();
  };
  advanceClock(1_000);
  advanceClock(1_000);
  advanceClock(900);
  return { match, advanceClock, now: () => now };
}

function playCreation(match: DoodleMatch, count: number, storyLength: number) {
  for (let stage = 0; stage < storyLength; stage += 1) {
    const phase = match.getPublicState().phase;
    expect(phase === 'draw' || phase === 'write').toBe(true);
    for (let index = 1; index <= count; index += 1) {
      const view = match.getPlayerView(`p${index}`);
      expect(view.doodle.assignmentId).toBeTruthy();
      if (view.doodle.kind === 'draw') {
        match.submit(`p${index}`, view.doodle.assignmentId!, view.doodle.draftRevision + 1, sketch(), undefined, false);
      } else {
        match.submit(`p${index}`, view.doodle.assignmentId!, view.doodle.draftRevision + 1, undefined, `Stage ${stage} from player ${index}.`);
      }
    }
    match.tick();
    if (stage < storyLength - 1) {
      match.tick();
    }
  }
}

describe('Lost in Doodle engine', () => {
  it('keeps at least 200 family-friendly opening prompts', () => {
    expect(FAMILY_OPENING_COUNT).toBeGreaterThanOrEqual(200);
    expect(new Set(LOST_IN_DOODLE_PROMPTS.map((prompt) => prompt.text)).size).toBe(LOST_IN_DOODLE_PROMPTS.length);
  });

  it('filters adult packs out of all-ages play', () => {
    const eligible = listEligibleDoodlePrompts({
      config: { ...defaultDoodleConfig, promptPack: 'any', personalisation: 'off' },
      preferences: { profileId: 'all-ages', customTags: [] },
      players: [],
      profiles: [],
      relationships: [],
      customPrompts: [],
      usedIds: new Set(),
      random: () => 0.1,
    });
    expect(eligible.some((prompt) => prompt.id.includes('after-dark'))).toBe(false);
    expect(eligible.length).toBeGreaterThanOrEqual(200);
  });

  it.each([3, 4, 6, 8, 12] as const)('assigns %s players without consecutive repeats', (count) => {
    for (const length of [4, 6, 8] as const) {
      const table = assignmentTable(count, length);
      expect(table).toHaveLength(count);
      for (const row of table) {
        expect(row).toHaveLength(length);
        for (let stage = 1; stage < row.length; stage += 1) {
          expect(row[stage]).not.toBe(row[stage - 1]);
        }
      }
      for (let stage = 0; stage < length; stage += 1) {
        const assigned = table.map((row) => row[stage]);
        expect(new Set(assigned).size).toBe(count);
      }
    }
  });

  it('lets one player practise every page without inventing other people', () => {
    const { match } = startMatch(1, 4);
    expect(match.getPublicState().practice).toBe(true);
    playCreation(match, 1, 4);
    expect(match.getPublicState().phase).toBe('premiere-intro');
    match.advance();
    for (let step = 0; step < 6; step += 1) match.advance();
    expect(['gallery', 'complete']).toContain(match.getPublicState().phase);
    const gallery = match.getPublicState().doodle.gallery;
    expect(gallery).toHaveLength(1);
    expect(gallery[0]?.contributors).toEqual(['Player 1']);
  });

  it('routes anonymous pages and hides secrets from the public state', () => {
    const { match } = startMatch(3, 4);
    const publicState = match.getPublicState();
    expect(publicState.prompt).toBe('Drawing…');
    expect(JSON.stringify(publicState.doodle.gallery)).toBe('[]');
    expect(publicState.doodle.premiere).toBeNull();
    const views = [1, 2, 3].map((index) => match.getPlayerView(`p${index}`));
    const promptsSeen = views.map((view) => view.doodle.prompt);
    expect(new Set(promptsSeen).size).toBe(3);
    expect(views.every((view) => view.doodle.previousArtwork === null)).toBe(true);
    playCreation(match, 3, 4);
    const schedule = match.inspectSchedule()[0]!;
    expect(schedule.stories).toHaveLength(3);
    for (const story of schedule.stories) {
      expect(new Set(story.authors).size).toBe(3);
    }
    match.advance();
    expect(match.getPublicState().doodle.premiere?.current?.kind).toBe('prompt');
    expect(match.getPublicState().doodle.gallery).toHaveLength(0);
    match.advance();
    expect(match.getPublicState().doodle.premiere?.current?.kind).toBe('draw');
    expect(match.getPublicState().doodle.premiere?.current?.authorName).toBeTruthy();
  });

  it('locks timeout drafts, rejects stale writes, and restores a saved draft', () => {
    const { match, advanceClock } = startMatch(3, 4);
    const view = match.getPlayerView('p1');
    match.saveDraft('p1', view.doodle.assignmentId!, 1, sketch(), undefined);
    expect(match.getPlayerView('p1').doodle.draftArtwork?.actions).toHaveLength(1);
    expect(() => match.saveDraft('p1', view.doodle.assignmentId!, 0, emptyArtwork(), undefined)).toThrow(/newer draft/);
    advanceClock(30_000);
    expect(match.getPublicState().phase).toBe('write');
    expect(match.getPlayerView('p2').doodle.previousArtwork?.actions.length).toBeGreaterThan(0);
  });

  it('plays two sets without repeating prompts', () => {
    const { match, advanceClock } = startMatch(3, 4, { setCount: 2 });
    playCreation(match, 3, 4);
    expect(match.getPublicState().phase).toBe('set-complete');
    advanceClock(900);
    advanceClock(900);
    playCreation(match, 3, 4);
    const ids = match.inspectSchedule().flatMap((set) => set.stories.map((story) => story.promptId));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each([6, 8] as const)('finishes a %s-contribution story on a writing page', (storyLength) => {
    const { match } = startMatch(3, storyLength);
    playCreation(match, 3, storyLength);
    expect(match.getPublicState().phase).toBe('premiere-intro');
    expect(match.inspectSchedule()[0]?.stories[0]?.authors).toHaveLength(storyLength);
  });

  it('offers a skippable challenge after the opening drawing', () => {
    let challenged: DoodleMatch | null = null;
    for (let seed = 0; seed < 48; seed += 1) {
      let now = 1_000;
      const match = new DoodleMatch(
        { ...defaultDoodleConfig, introSeconds: 1, drawingSeconds: 30, writingSeconds: 20, challenges: 'occasional', awards: 'off', storyLength: 4 },
        prompts(24),
        players(3),
        `challenge-${seed}`,
        () => now,
      );
      match.start();
      now += 1_000;
      match.tick();
      now += 1_000;
      match.tick();
      now += 900;
      match.tick();
      playCreation(match, 3, 2);
      match.tick();
      if ([1, 2, 3].some((index) => match.getPlayerView(`p${index}`).doodle.challenge)) {
        challenged = match;
        break;
      }
    }
    expect(challenged).toBeTruthy();
    const playerId = ['p1', 'p2', 'p3'].find((id) => challenged!.getPlayerView(id).doodle.challenge)!;
    const view = challenged!.getPlayerView(playerId);
    challenged!.skipChallenge(playerId, view.doodle.assignmentId!);
    expect(challenged!.getPlayerView(playerId).doodle.challenge).toBeNull();
    expect(challenged!.getPlayerView(playerId).doodle.tools.pen).toBe(true);
  });

  it('runs optional awards and hides a revealed page from the gallery', () => {
    const { match } = startMatch(3, 4, { awards: 'on' });
    playCreation(match, 3, 4);
    match.advance();
    for (let step = 0; step < 40 && match.getPublicState().phase === 'premiere-story'; step += 1) {
      const current = match.getPublicState().doodle.premiere?.current;
      if (current?.contributionId && current.kind === 'draw') {
        match.hideContribution(current.contributionId);
        expect(match.getPublicState().doodle.premiere?.current?.hidden).toBe(true);
      }
      match.advance();
    }
    expect(match.getPublicState().phase).toBe('awards-vote');
    match.vote('p1', 'best-picture', match.getPublicState().doodle.awards!.categories.find((category) => category.id === 'best-picture')!.candidates[0]!.id);
    match.lockVote('p1');
    match.vote('p2', 'best-picture', null);
    match.lockVote('p2');
    match.vote('p3', 'best-picture', null);
    match.lockVote('p3');
    match.tick();
    expect(match.getPublicState().phase).toBe('awards-results');
    expect(match.getPublicState().progression).toBe('manual');
    match.advance();
    expect(match.getPublicState().phase).toBe('gallery');
    expect(match.getPublicState().progression).toBe('manual');
    expect(match.getPublicState().doodle.gallery.some((story) => story.steps.some((step) => step.hidden))).toBe(true);
  });
});

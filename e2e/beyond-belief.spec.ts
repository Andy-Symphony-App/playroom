import { expect } from '@playwright/test';
import {
  advanceBelief,
  beliefButton,
  beliefTest as test,
  configureBelief,
  expectBeliefStage,
  finishBeliefCase,
  latestBelief,
  latestBeliefView,
  openBeliefCase,
  openBeliefVoting,
  startBelief,
  submitBeliefVote,
  type BeliefClient,
} from './framework/beyond-belief';
import { VIEWPORTS } from './framework/contexts';
import { joinPlayer, returnToMenu } from './framework/session';

test.use({ actionTimeout: 15_000 });

async function waitForRoles(players: BeliefClient[]) {
  await Promise.all(players.map((client) =>
    expect.poll(() => latestBeliefView(client)?.belief?.role).toBeDefined(),
  ));
  return players.map((client) => latestBeliefView(client)!.belief!);
}

for (const playerCount of [1, 2, 3, 12]) {
  test(`Beyond Belief completes a real ${playerCount}-player case`, async ({ openClient, request }) => {
    test.setTimeout(180_000);
    const tv = await openClient('/screen', VIEWPORTS.tv1080);
    const players: BeliefClient[] = [];
    for (let index = 0; index < playerCount; index += 1) {
      const client = await openClient('/play', VIEWPORTS.iphone);
      players.push(client);
      await joinPlayer(client.page, index === 0 ? 'Harper' : `Player ${index + 1}`);
    }
    const host = players[0]!;
    const room = () => tv.publicFrames.at(-1)!;
    await expect.poll(() => room()?.players.filter((player) => player.connected).length).toBe(playerCount);
    const identities = room().players.map(({ id, displayName }) => ({ id, displayName }));
    expect(room().players.every((player) => !player.simulated)).toBe(true);
    expect(room().host.playerId).toBe(identities.find((player) => player.displayName === 'Harper')?.id);
    await expect(beliefButton(host.page, 'Host')).toBeVisible();
    for (const guest of players.slice(1)) await expect(beliefButton(guest.page, 'Host')).toHaveCount(0);

    const filters = playerCount === 1 ? { category: 'transport', difficulty: 'easy' } as const
      : { category: 'any', difficulty: 'any' } as const;
    await configureBelief(host.page, filters);
    await expect.poll(() => room()?.selectedGameId).toBe('beyond-belief');
    await expect.poll(() => room()?.gameConfig).toMatchObject({
      ...filters, roundCount: 1, rotation: 'quick', progression: 'manual',
    });
    await startBelief(host.page);
    const practice = playerCount < 3;
    await openBeliefCase(host, { practice });
    const opening = await expectBeliefStage(tv, practice ? 'presentation' : 'preparation');
    const roles = await waitForRoles(players);
    expect(roles.some((role) => role.role === 'investigator')).toBe(true);
    expect(opening.mode).toBe(playerCount === 1 ? 'solo' : playerCount === 2 ? 'creative' : 'multiplayer');
    expect(opening.belief?.practice).toBe(practice);
    expect(opening.belief?.stories).toHaveLength(practice ? 3 : 0);
    if (playerCount === 1) expect(opening).toMatchObject(filters);
    const prepHttp = await request.get('/api/public-state');
    expect(prepHttp.ok()).toBe(true);
    expect((await prepHttp.json()).gameplay.belief).not.toHaveProperty('truth');

    if (playerCount >= 3) {
      const factual = roles.filter((role) => role.role === 'factual');
      expect(factual).toHaveLength(1);
      expect(factual[0]?.dossier?.factual).toBe(true);
      expect(roles.some((role) => role.role === 'fictional')).toBe(true);
    }
    for (const [index, role] of roles.entries()) {
      const screen = players[index]!.page;
      if (role.role === 'factual' || role.role === 'fictional') {
        expect(role.dossier?.narrative).toBeTruthy();
        expect(role.dossier?.factual).toBe(role.role === 'factual');
        await expect(screen.getByText(role.dossier!.narrative, { exact: true })).toBeVisible();
        await expect(tv.page.getByText(role.dossier!.narrative, { exact: true })).toHaveCount(0);
        for (const [otherIndex, other] of players.entries()) {
          if (otherIndex !== index) await expect(other.page.getByText(role.dossier!.narrative, { exact: true })).toHaveCount(0);
        }
      } else {
        expect(role.dossier).toBeUndefined();
      }
    }

    if (playerCount === 3) {
      const storyteller = players[roles.findIndex((role) => role.dossier)]!;
      const before = latestBeliefView(storyteller)!.belief;
      // Discard the captured history so the current-view assertion has to see a new event.
      storyteller.publicFrames.length = 0;
      storyteller.privateFrames.length = 0;
      await storyteller.page.reload();
      await expect.poll(() => latestBeliefView(storyteller)?.belief).toEqual(before);
      await expect(storyteller.page.getByText(before!.dossier!.narrative, { exact: true })).toBeVisible();
    }

    await openBeliefVoting(host);
    await expectBeliefStage(tv, 'voting');
    await waitForRoles(players);
    const voters = players.filter((client) => latestBeliefView(client)?.belief?.canVote);
    expect(voters).toHaveLength(latestBelief(tv)!.belief!.eligibleVotes);
    expect(voters.length).toBeGreaterThan(0);
    if (playerCount < 3) expect(voters).toHaveLength(playerCount);
    for (const storyteller of players.filter((client) => !voters.includes(client))) {
      await expect(beliefButton(storyteller.page, 'Cast vote')).toHaveCount(0);
    }
    if (voters.length > 1) {
      await submitBeliefVote(voters[0]!);
      await expect.poll(() => latestBelief(tv)?.belief?.votesIn).toBe(1);
      expect(latestBelief(tv)?.belief?.truth).toBeUndefined();
      for (const voter of voters.slice(1)) expect(latestBeliefView(voter)?.belief?.vote).toBeUndefined();
      await Promise.all(voters.slice(1).map((client) => submitBeliefVote(client)));
    } else {
      await submitBeliefVote(voters[0]!);
    }
    await expectBeliefStage(tv, 'truth');
    await expect(tv.page.getByRole('heading', { name: 'What really happened' })).toBeVisible();
    const locked = tv.publicFrames.find((state) => state.gameplay?.phase === 'vote-lock')?.gameplay;
    expect(locked?.belief?.votesIn).toBe(voters.length);
    expect(locked?.belief?.truth).toBeUndefined();
    const revealed = latestBelief(tv)!.belief!;
    expect(revealed.stories.some((story) => story.id === revealed.truth?.storyId)).toBe(true);
    expect(revealed.truth?.explanation).toBeTruthy();
    expect(revealed.truth?.sources).toBeUndefined();
    expect(revealed.tallies?.[revealed.stories[0]!.id]).toBe(voters.length);
    expect(Object.values(revealed.tallies ?? {}).reduce((total, count) => total + count, 0)).toBe(voters.length);
    const revealHttp = await request.get('/api/public-state');
    expect(revealHttp.ok()).toBe(true);
    expect((await revealHttp.json()).gameplay.belief.truth.storyId).toBe(revealed.truth?.storyId);

    await finishBeliefCase(host);
    const final = await expectBeliefStage(tv, 'complete');
    const evidence = tv.publicFrames.find((state) => state.gameplay?.phase === 'evidence')?.gameplay?.belief?.truth;
    expect(evidence?.sources?.length).toBeGreaterThan(0);
    await expect(tv.page.getByRole('heading', { name: 'Case closed' })).toBeVisible();
    if (playerCount < 3) await expect(tv.page.getByText('Practice scores are personal.')).toBeVisible();
    for (const [index, player] of identities.entries()) {
      const points = voters.includes(players[index]!)
        ? revealed.truth!.storyId === revealed.stories[0]!.id ? 100 : 0
        : revealed.stories[0]!.playerId === player.id ? 300 : 0;
      expect(final.scores[player.id]).toBe(points);
    }
    expect(room().players.map(({ id, displayName }) => ({ id, displayName }))).toEqual(identities);

    // Check every projected frame, not just the final payload or what Vue chose to render.
    expect(tv.privateFrames).toHaveLength(0);
    for (const client of [tv, ...players]) {
      const frames = client.publicFrames.filter(({ gameplay }) => gameplay?.gameId === 'beyond-belief');
      expect(frames.length).toBeGreaterThan(0);
      for (const frame of frames) {
        const { gameplay } = frame;
        const belief = gameplay!.belief;
        const publicPayload = JSON.stringify(frame);
        expect(publicPayload).not.toMatch(/"(?:dossier|responses|caveat|vote|hostToken|playerToken|reconnectToken)"\s*:/);
        if (['intro', 'howto', 'round-intro', 'roles', 'preparation', 'storytellers', 'presentation', 'interrogation', 'consideration', 'voting', 'vote-lock'].includes(gameplay!.phase)) {
          expect(belief?.truth).toBeUndefined();
          if (gameplay!.phase !== 'vote-lock') expect(belief?.tallies).toBeUndefined();
          expect(gameplay?.votedPlayerIds ?? []).toHaveLength(0);
          if (!practice) {
            for (const role of roles) {
              if (!role.dossier) continue;
              for (const secret of [role.dossier.narrative, ...role.dossier.responses.map(({ answer }) => answer)]) {
                if (secret) expect(publicPayload).not.toContain(JSON.stringify(secret));
              }
            }
          }
        }
      }
      if (client !== tv) {
        for (const frame of client.privateFrames) {
          if (frame?.gameId !== 'beyond-belief' || !frame.belief) continue;
          if (frame.belief.dossier) expect(frame.belief.dossier.narrative).toBe(roles[players.indexOf(client)]?.dossier?.narrative);
          if (frame.belief.vote) expect(voters).toContain(client);
        }
      }
    }
    await returnToMenu(host.page, tv.page);
  });
}

test('a balanced three-player match gives everyone each role before ranking them', async ({ openClient }) => {
  test.setTimeout(120_000);
  const tv = await openClient('/screen', VIEWPORTS.tv1080);
  const players = [];
  for (const name of ['Harper', 'Ada', 'Bea']) {
    const client = await openClient('/play', VIEWPORTS.iphone);
    await joinPlayer(client.page, name);
    players.push(client);
  }
  const host = players[0]!;
  await configureBelief(host.page, { rotation: 'balanced' });
  await startBelief(host.page);
  await openBeliefCase(host);
  const rolesSeen = players.map(() => new Set<string>());
  const caseIds = new Set<string>();
  for (let index = 0; index < players.length; index += 1) {
    const game = await expectBeliefStage(tv, 'preparation');
    expect(game.roundNumber).toBe(index + 1);
    expect(game.roundCount).toBe(players.length);
    caseIds.add(game.belief!.roundId);
    const roles = await waitForRoles(players);
    roles.forEach(({ role }, playerIndex) => rolesSeen[playerIndex]!.add(role));

    await openBeliefVoting(host);
    await waitForRoles(players);
    const voters = players.filter((client) => latestBeliefView(client)?.belief?.canVote);
    expect(voters).toHaveLength(1);
    await submitBeliefVote(voters[0]!);
    await expectBeliefStage(host, 'truth');
    await advanceBelief(host, 'Show the evidence', 'evidence');
    await advanceBelief(host, 'Show round points', 'scoring');
    await advanceBelief(host, 'Show standings', 'leaderboard');
    if (index < players.length - 1) {
      expect(latestBelief(host)?.rankings).toBeNull();
      await advanceBelief(host, 'Open the next case', 'round-intro');
      await advanceBelief(host, 'Assign roles', 'roles');
      await advanceBelief(host, 'Start preparation', 'preparation');
    } else {
      await advanceBelief(host, 'Finish game', 'complete');
    }
  }
  expect(caseIds.size).toBe(players.length);
  expect(rolesSeen.map((roles) => [...roles].sort())).toEqual(
    players.map(() => ['factual', 'fictional', 'investigator']),
  );
  const result = await expectBeliefStage(tv, 'complete');
  expect(result.belief?.comparable).toBe(true);
  expect(Object.values(result.belief!.opportunities)).toEqual(
    players.map(() => ({ factual: 1, fictional: 1, investigator: 1 })),
  );
  expect(result.rankings).toHaveLength(players.length);
  await expect(tv.page.getByRole('heading', { name: 'Case closed' })).toBeVisible();
});

test('the host sees pause, resume, and end controls separate from the player view', async ({ openClient }) => {
  const tv = await openClient('/screen', VIEWPORTS.tv1080);
  const host = await openClient('/play', VIEWPORTS.iphone);
  const guest = await openClient('/play', VIEWPORTS.iphone);
  await joinPlayer(host.page, 'Harper');
  await joinPlayer(guest.page, 'Ada');
  await configureBelief(host.page);
  await startBelief(host.page);
  await openBeliefCase(host, { practice: true });
  await expectBeliefStage(guest, 'presentation');
  await expect(beliefButton(guest.page, 'Host')).toHaveCount(0);
  await expect(beliefButton(guest.page, 'Hear the next story')).toHaveCount(0);

  await beliefButton(host.page, 'Host').click();
  await beliefButton(host.page, 'Pause').click();
  await expectBeliefStage(tv, 'paused');
  await expect(tv.page.getByRole('heading', { name: 'Investigation paused' })).toBeVisible();
  await expect(beliefButton(guest.page, 'Resume')).toHaveCount(0);
  await beliefButton(host.page, 'Resume').click();
  await expectBeliefStage(tv, 'presentation');

  const menu = beliefButton(host.page, 'Host');
  if (!(await beliefButton(host.page, 'End game').isVisible())) await menu.click();
  await beliefButton(host.page, 'End game').click();
  const confirmation = host.page.getByRole('dialog').filter({
    has: host.page.getByRole('heading', { name: 'End this game?' }),
  });
  await expect(confirmation).toBeVisible();
  await expectBeliefStage(tv, 'presentation');
  await confirmation.getByRole('button', { name: 'End game', exact: true }).click();
  await expectBeliefStage(tv, 'aborted');
  await expect(tv.page.getByRole('heading', { name: 'Case ended early' })).toBeVisible();
  await returnToMenu(host.page, tv.page);
});

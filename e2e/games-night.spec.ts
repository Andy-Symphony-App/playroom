import { expect } from '@playwright/test';
import {
  beliefTest as test,
  configureBelief,
  expectBeliefStage,
  finishBeliefCase,
  latestBeliefView,
  openBeliefCase,
  openBeliefVoting,
  startBelief,
  submitBeliefVote,
} from './framework/beyond-belief';
import { VIEWPORTS } from './framework/contexts';
import { inspectTestServer } from './framework/inspect';
import { finishDoodlePage, runDoodlePremiereAsHost, startDoodle } from './framework/lost-in-doodle';
import { joinPlayer, returnToMenu } from './framework/session';
import { configureShakeIt, playShakeQuestion, waitForBuzzers } from './framework/shake-it';
import {
  configureWordMischief,
  finishCompetitiveRound,
  skipMischiefIntros,
  waitForNextWriting,
} from './framework/word-mischief';

test('four players finish all four games, transfer host, and play again without rejoining', async ({ openClient, baseURL }) => {
  test.setTimeout(720_000);
  const screen = await openClient('/screen', VIEWPORTS.tv1080);
  const operator = await openClient('/operator/players', VIEWPORTS.operator);
  const host = await openClient('/play', VIEWPORTS.iphone);
  const ada = await openClient('/play', VIEWPORTS.iphoneLarge);
  const bea = await openClient('/play', VIEWPORTS.ipadPortrait);
  const cal = await openClient('/play', VIEWPORTS.ipadLandscape);

  await joinPlayer(host.page, 'Host');
  await expect(host.page.getByText('You are the host')).toBeVisible();
  await joinPlayer(ada.page, 'Ada');
  await joinPlayer(bea.page, 'Bea');
  await joinPlayer(cal.page, 'Cal');
  await expect(operator.page.getByText('4 connected of 4 registered · Host is hosting')).toBeVisible();
  await expect(operator.page.getByRole('heading', { name: 'Players' })).toBeVisible();
  const firstRoom = screen.publicFrames.at(-1)!;
  const firstPlayers = await inspectTestServer(baseURL!);

  await configureShakeIt(host.page, { questions: 5, intro: 1, buzzers: 8, answers: 10 });
  for (let question = 0; question < 5; question += 1) {
    await playShakeQuestion(host.page, baseURL!, true);
    if (question < 4) {
      await waitForBuzzers(host.page);
    }
  }
  await expect(screen.page.getByText('Winner')).toBeVisible({ timeout: 25000 });
  await expect(host.page.getByText('Score 500', { exact: true })).toBeVisible();
  await returnToMenu(host.page, screen.page);

  await configureWordMischief(host.page, { rounds: 3, writing: 15, progression: 'automatic' });
  for (let round = 0; round < 3; round += 1) {
    if (round === 0) {
      await skipMischiefIntros(host.page);
    } else {
      await waitForNextWriting(host.page);
    }
    await finishCompetitiveRound(
      screen.page,
      [host.page, ada.page, bea.page, cal.page],
      host.page,
    );
    if (round < 2) {
      await waitForNextWriting(host.page);
    }
  }
  await expect(screen.page.getByText('Winner')).toBeVisible({ timeout: 25000 });
  await returnToMenu(host.page, screen.page);

  await configureBelief(host.page);
  await startBelief(host.page);
  await openBeliefCase(host);
  await openBeliefVoting(host);
  const phones = [host, ada, bea, cal];
  await Promise.all(phones.map((client) => expect.poll(() => latestBeliefView(client)?.phase).toBe('voting')));
  const voters = phones.filter((client) => latestBeliefView(client)?.belief?.canVote);
  expect(voters.length).toBeGreaterThan(0);
  await Promise.all(voters.map((client) => submitBeliefVote(client)));
  await finishBeliefCase(host);
  await expectBeliefStage(screen, 'complete');
  await expect(screen.page.getByRole('heading', { name: 'Case closed' })).toBeVisible();
  await returnToMenu(host.page, screen.page);

  await startDoodle(host.page);
  for (let stage = 0; stage < 4; stage += 1) {
    for (const client of phones) await finishDoodlePage(client.page);
  }
  await expect(screen.page.getByText("It's premiere time!")).toBeVisible({ timeout: 25000 });
  await runDoodlePremiereAsHost(host.page);
  await expect(host.page.getByRole('button', { name: 'Return to Menu' }).first()).toBeVisible({ timeout: 20000 });
  await returnToMenu(host.page, screen.page);

  await host.page.getByRole('button', { name: 'Host', exact: true }).click();
  await host.page.getByRole('button', { name: 'Make Ada host' }).click();
  await host.page.getByRole('button', { name: 'Transfer hosting' }).click();
  await expect(ada.page.getByText('You are the host')).toBeVisible();
  await expect(host.page.getByRole('button', { name: 'Host', exact: true })).toHaveCount(0);

  await configureShakeIt(ada.page, { questions: 1, answers: 12 });
  await playShakeQuestion(ada.page, baseURL!, true);
  await expect(screen.page.getByText('Winner')).toBeVisible({ timeout: 20000 });
  await expect(ada.page.getByRole('button', { name: 'Host', exact: true })).toBeVisible();
  await expect(ada.page.getByText('Score 100', { exact: true })).toBeVisible();
  const inspect = await inspectTestServer(baseURL!);
  expect(inspect.players.map((player) => player.displayName).sort()).toEqual(['Ada', 'Bea', 'Cal', 'Host']);
  expect(inspect.players.map(({ id }) => id).sort()).toEqual(firstPlayers.players.map(({ id }) => id).sort());
  expect(inspect.players.every((player) => player.simulated === false)).toBe(true);
  expect(screen.publicFrames.at(-1)?.sessionId).toBe(firstRoom.sessionId);
  await expect(operator.page.getByText('Ada is hosting')).toBeVisible();
});

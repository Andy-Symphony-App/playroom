import { expect, test } from '@playwright/test';
import { closeIsolated, openIsolatedPage, VIEWPORTS } from './framework/contexts';
import { joinPlayer, resetIsolatedSession, returnToMenu } from './framework/session';
import { answerCurrentQuestion, buzz, configureShakeIt, playShakeQuestion, waitForBuzzers } from './framework/shake-it';

test('shake it solo, two-player, scoring, rematch, and return to menu', async ({ browser, page, baseURL }) => {
  test.setTimeout(180_000);
  await resetIsolatedSession(page, baseURL!);
  const screen = await openIsolatedPage(browser, baseURL!, '/screen', VIEWPORTS.tv1080);
  const host = await openIsolatedPage(browser, baseURL!, '/play', VIEWPORTS.iphone);
  await joinPlayer(host.page, 'Riley');
  await configureShakeIt(host.page, { questions: 1, intro: 1, buzzers: 8, answers: 12 });
  await playShakeQuestion(host.page, baseURL!, true);
  await expect(screen.page.getByText('Solo performance')).toBeVisible({ timeout: 20000 });
  await host.page.getByRole('button', { name: 'Rematch' }).click();
  await expect(screen.page.getByText('Get ready')).toBeVisible({ timeout: 15000 });
  await expect(host.page.getByRole('button', { name: 'Buzz' })).toBeVisible({ timeout: 30000 });
  await host.page.getByRole('button', { name: 'Host', exact: true }).click();
  await host.page.getByRole('button', { name: 'End game' }).click();
  await host.page.getByRole('button', { name: 'End game' }).last().click();
  await returnToMenu(host.page, screen.page);

  const ada = await openIsolatedPage(browser, baseURL!, '/play', VIEWPORTS.iphone);
  await joinPlayer(ada.page, 'Ada');
  await configureShakeIt(host.page, { questions: 1, answers: 12 });
  await buzz(ada.page);
  await expect(ada.page.getByText('correct', { exact: false })).toHaveCount(0);
  await answerCurrentQuestion(ada.page, baseURL!, true);
  await expect(screen.page.getByText('Winner')).toBeVisible({ timeout: 20000 });
  await returnToMenu(host.page, screen.page);
  await closeIsolated([screen, host, ada]);
});

test('twelve players can complete a Shake It question', async ({ browser, page, baseURL }) => {
  test.setTimeout(180_000);
  await resetIsolatedSession(page, baseURL!);
  const screen = await openIsolatedPage(browser, baseURL!, '/screen', VIEWPORTS.tv1080);
  const players = [];
  for (let index = 0; index < 12; index += 1) {
    const viewport = index % 2 === 0 ? VIEWPORTS.iphone : VIEWPORTS.ipadPortrait;
    const player = await openIsolatedPage(browser, baseURL!, '/play', viewport);
    await joinPlayer(player.page, index === 0 ? 'Host' : `P${index}`);
    players.push(player);
  }
  await configureShakeIt(players[0]!.page, { questions: 1, answers: 12 });
  await playShakeQuestion(players[11]!.page, baseURL!, true);
  await expect(screen.page.getByText('Winner')).toBeVisible({ timeout: 20000 });
  await closeIsolated([screen, ...players]);
});

test('wrong answers, stealing, pause, skip, and reconnect stay server-authoritative', async ({ browser, page, baseURL }) => {
  test.setTimeout(180_000);
  await resetIsolatedSession(page, baseURL!);
  const screen = await openIsolatedPage(browser, baseURL!, '/screen', VIEWPORTS.tv1080);
  const host = await openIsolatedPage(browser, baseURL!, '/play', VIEWPORTS.iphone);
  const ada = await openIsolatedPage(browser, baseURL!, '/play', VIEWPORTS.ipadPortrait);
  await joinPlayer(host.page, 'Host');
  await joinPlayer(ada.page, 'Ada');
  await configureShakeIt(host.page, { questions: 2, steal: 'yes', answers: 12 });
  await buzz(host.page);
  await answerCurrentQuestion(host.page, baseURL!, false);
  await buzz(ada.page);
  await answerCurrentQuestion(ada.page, baseURL!, true);
  await expect(ada.page.getByText('Score 100', { exact: true })).toBeVisible({ timeout: 25000 });
  await expect(host.page.getByText('Score 0', { exact: true })).toBeVisible();
  await expect(screen.page.getByText('Leaderboard', { exact: true })).toBeVisible({ timeout: 25000 });

  await waitForBuzzers(host.page);
  await host.page.getByRole('button', { name: 'Host', exact: true }).click();
  await host.page.getByRole('button', { name: 'Pause' }).click();
  await expect(screen.page.getByText('Paused')).toBeVisible();
  await host.page.getByRole('button', { name: 'Resume' }).click();
  await host.page.getByRole('button', { name: 'Skip question' }).click();
  await host.page.getByRole('button', { name: 'Close' }).click();
  await ada.page.reload();
  await expect(ada.page.locator('.controller-bar').getByText('Live', { exact: true })).toBeVisible({ timeout: 15000 });
  await expect(ada.page.locator('.controller-bar')).toContainText('Ada');
  await expect(ada.page.getByRole('button', { name: 'Join', exact: true })).toHaveCount(0);
  await closeIsolated([screen, host, ada]);
});

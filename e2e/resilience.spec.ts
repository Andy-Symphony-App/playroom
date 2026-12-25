import { expect, test } from '@playwright/test';
import { closeIsolated, openIsolatedPage, VIEWPORTS } from './framework/contexts';
import { inspectTestServer } from './framework/inspect';
import { joinPlayer, resetIsolatedSession } from './framework/session';
import { configureShakeIt, waitForBuzzers } from './framework/shake-it';

test('refresh, offline recovery, and rapid duplicate buzzes stay consistent', async ({ browser, page, baseURL }) => {
  test.setTimeout(120_000);
  await resetIsolatedSession(page, baseURL!);
  const screen = await openIsolatedPage(browser, baseURL!, '/screen', VIEWPORTS.tv1080);
  const host = await openIsolatedPage(browser, baseURL!, '/play', VIEWPORTS.iphone);
  await joinPlayer(host.page, 'Riley');
  await configureShakeIt(host.page, { questions: 1, buzzers: 12, answers: 30 });
  await waitForBuzzers(host.page);
  const buzz = host.page.getByRole('button', { name: 'Buzz' });
  await buzz.click();
  await buzz.click({ timeout: 400 }).catch(() => undefined);
  await expect(host.page.getByRole('heading', { name: 'Your answer' })).toBeVisible();

  await host.page.reload();
  await expect(host.page.locator('.controller-bar').getByText('Live', { exact: true })).toBeVisible({ timeout: 20000 });
  await expect(host.page.getByRole('heading', { name: 'Your answer' })).toBeVisible({ timeout: 20000 });

  await host.context.setOffline(true);
  await host.page.waitForTimeout(500);
  await host.context.setOffline(false);
  await expect(host.page.locator('.controller-bar').getByText('Live', { exact: true })).toBeVisible({ timeout: 30000 });
  await expect(host.page.getByRole('button', { name: 'Join', exact: true })).toHaveCount(0);
  await expect(host.page.getByText(/^Score \d+/)).toBeVisible();
  const inspect = await inspectTestServer(baseURL!);
  expect(inspect.players.some((player) => player.displayName === 'Riley')).toBe(true);
  await closeIsolated([screen, host]);
});
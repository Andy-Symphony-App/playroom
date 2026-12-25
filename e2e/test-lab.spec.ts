import { expect, test } from '@playwright/test';
import { closeIsolated, openIsolatedPage, VIEWPORTS } from './framework/contexts';
import { joinPlayer, resetIsolatedSession } from './framework/session';
import { configureShakeIt } from './framework/shake-it';

test('test lab simulated players can join and play beside a human host', async ({ browser, page, baseURL }) => {
  test.setTimeout(90_000);
  await resetIsolatedSession(page, baseURL!);
  const lab = await openIsolatedPage(browser, baseURL!, '/operator/test-lab', VIEWPORTS.operator);
  const screen = await openIsolatedPage(browser, baseURL!, '/screen', VIEWPORTS.tv1080);
  const host = await openIsolatedPage(browser, baseURL!, '/play', VIEWPORTS.iphone);
  await expect(lab.page.getByRole('heading', { name: 'Test Lab' })).toBeVisible();
  await joinPlayer(host.page, 'Human');
  await expect(host.page.getByText('You are the host')).toBeVisible();
  await lab.page.getByRole('button', { name: 'Add simulated player' }).click();
  await expect(lab.page.getByText('Simulated guest')).toBeVisible();
  await expect(lab.page.getByText('Simulated · Connected')).toBeVisible();
  await configureShakeIt(host.page, { questions: 1, buzzers: 8, answers: 10 });
  await lab.page.getByRole('button', { name: 'Start automated play' }).click();
  await expect(screen.page.getByText('Winner')).toBeVisible({ timeout: 25000 });
  await closeIsolated([lab, screen, host]);
});

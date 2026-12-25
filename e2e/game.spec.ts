import { expect, test } from '@playwright/test';
import { resetPlayroomSession } from './reset';
import { answerCurrentQuestion, configureShakeIt, playShakeQuestion } from './framework/shake-it';

test('a host and player can finish a short Shake It game', async ({ browser, page, baseURL }) => {
  await resetPlayroomSession(page);
  const screen = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await screen.goto('/screen');

  const host = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await host.goto('/play');
  await host.getByPlaceholder('Display name').fill('Host');
  await host.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(host.locator('.controller-bar')).toContainText('Host');
  await expect(host.getByText('You are the host')).toBeVisible();

  const player = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await player.goto('/play');
  await player.getByPlaceholder('Display name').fill('Ada');
  await player.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(player.locator('.controller-bar')).toContainText('Ada');
  await expect(player.getByRole('button', { name: 'Host', exact: true })).toHaveCount(0);

  await configureShakeIt(host, { questions: 1, intro: 1, buzzers: 8, answers: 8 });

  await expect(screen.getByText('Get ready')).toBeVisible({ timeout: 12000 });
  await expect(host.getByRole('button', { name: 'Buzz' })).toBeVisible({ timeout: 15000 });
  await expect(player.getByRole('button', { name: 'Buzz' })).toBeVisible({ timeout: 15000 });
  await player.getByRole('button', { name: 'Buzz' }).click();
  await expect(player.getByRole('heading', { name: 'Your answer' })).toBeVisible();
  await expect(player.locator('.prompt')).toBeVisible();
  await expect(player.getByText('correct', { exact: false })).toHaveCount(0);
  await answerCurrentQuestion(player, baseURL!, true);
  await expect(screen.getByText('Winner')).toBeVisible({ timeout: 20000 });
  await host.getByRole('button', { name: 'Return to Menu' }).click();
  await expect(screen.getByText('Choose a Game')).toBeVisible();

  await screen.close();
  await host.close();
  await player.close();
});

test('one player can finish a solo game and rematch without rejoining', async ({ browser, page, baseURL }) => {
  await resetPlayroomSession(page);
  const screen = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await screen.goto('/screen');

  const host = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await host.goto('/play');
  await host.getByPlaceholder('Display name').fill('Riley');
  await host.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(host.getByText('You are the host')).toBeVisible();

  await configureShakeIt(host, { questions: 1, intro: 1, buzzers: 8, answers: 8 });
  await expect(screen.getByText('Solo', { exact: true })).toBeVisible({ timeout: 12000 });
  await playShakeQuestion(host, baseURL!, true);
  await expect(screen.getByText('Solo performance')).toBeVisible({ timeout: 20000 });
  await expect(host.getByRole('heading', { name: 'Your performance' })).toBeVisible();

  await host.getByRole('button', { name: 'Rematch' }).click();
  await expect(host.getByRole('button', { name: 'Join', exact: true })).toHaveCount(0);
  await expect(host.getByRole('button', { name: 'Buzz' })).toBeVisible({ timeout: 15000 });

  await screen.close();
  await host.close();
});

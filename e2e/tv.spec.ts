import { expect, test } from '@playwright/test';
import { resetPlayroomSession } from './reset';

test('renders the welcome screen and joining QR at 1080p', async ({ page }) => {
  await resetPlayroomSession(page);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/screen');
  await expect(page.getByRole('heading', { name: 'Playroom' })).toBeVisible();
  await expect(page.getByText('Scan to join', { exact: true })).toBeVisible();
  await expect(page.locator('img[alt="Scan to join Playroom"]')).toBeVisible();
});

test('host navigation updates the television and players stay connected', async ({ browser, page }) => {
  await resetPlayroomSession(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Launch Playroom' })).toBeVisible();
  await page.goto('/operator/household');
  await expect(page.getByRole('heading', { name: 'Household' })).toBeVisible();
  await page.goto('/operator/content');
  await expect(page.getByRole('heading', { name: 'Content library' })).toBeVisible();

  const screen = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await screen.goto('/screen');

  const host = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await host.goto('/play');
  await host.getByPlaceholder('Display name').fill('Host');
  await host.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(host.getByText('You are the host')).toBeVisible();
  await expect(screen.getByText('Choose a Game')).toBeVisible();
  await expect(screen.getByText('Shake It!')).toBeVisible();
  await expect(screen.getByText('Word Mischief')).toBeVisible();
  await expect(screen.getByText('Coming soon').first()).toBeVisible();

  const player = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await player.goto('/play');
  await player.getByPlaceholder('Display name').fill('Ada');
  await player.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(player.locator('.controller-bar')).toContainText('Ada');
  await expect(screen.getByText('Ada')).toBeVisible();

  await host.getByRole('button', { name: 'Shake It!', exact: true }).click();
  await expect(screen.getByRole('heading', { name: 'Shake It!' })).toBeVisible();
  await expect(player.getByText('Host is setting up Shake It!')).toBeVisible();

  await screen.reload();
  await expect(screen.getByRole('heading', { name: 'Shake It!' })).toBeVisible();
  await expect(screen.getByText('Ada')).toBeVisible();

  await screen.close();
  await host.close();
  await player.close();
});

test('a later player cannot use host controls', async ({ browser, page }) => {
  await resetPlayroomSession(page);
  const host = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await host.goto('/play');
  await host.getByPlaceholder('Display name').fill('Host');
  await host.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(host.getByRole('button', { name: 'Host', exact: true })).toBeVisible();

  await page.goto('/play');
  await page.getByPlaceholder('Display name').fill('Ada');
  await page.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(page.locator('.controller-bar')).toContainText('Ada');
  await expect(page.getByRole('button', { name: 'Host', exact: true })).toHaveCount(0);
  await host.close();
});

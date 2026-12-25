import { expect, test } from '@playwright/test';
import { resetPlayroomSession } from './reset';

test('operator routes load directly and survive refresh', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Launch Playroom' })).toBeVisible();
  await expect(page.getByText('Raw socket')).toHaveCount(0);

  await page.goto('/operator/games');
  await expect(page.getByRole('heading', { name: 'Games' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Shake It!' })).toBeVisible();
  await expect(page.getByText('Coming soon').first()).toBeVisible();

  await page.goto('/operator/household');
  await expect(page.getByRole('heading', { name: 'Household' })).toBeVisible();
  await expect(page.getByText('Loading household…')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'People' })).toBeVisible();

  await page.goto('/operator/content');
  await expect(page.getByRole('heading', { name: 'Content library' })).toBeVisible();

  await page.goto('/operator/settings');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();

  await page.goto('/operator/diagnostics');
  await expect(page.getByRole('heading', { name: 'Diagnostics' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Diagnostics' })).toBeVisible();

  await page.goto('/operator/players');
  await page.getByRole('link', { name: 'Home' }).click();
  await expect(page.getByRole('button', { name: 'Launch Playroom' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Players' })).toBeVisible();
});

test('player joining is obvious after a session reset', async ({ page }) => {
  await resetPlayroomSession(page);
  await page.goto('/operator/players');
  await expect(page.getByRole('img', { name: 'Player joining QR code' })).toBeVisible();
  await expect(page.getByText('Player connection URL', { exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Host pairing QR code' })).toHaveCount(0);
});

test('keyboard users can reach operator navigation', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
});

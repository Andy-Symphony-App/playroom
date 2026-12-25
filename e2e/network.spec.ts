import { expect, test } from '@playwright/test';

test('connection test page confirms the browser reached Playroom', async ({ page }) => {
  await page.goto('/connect-test');
  await expect(page.getByRole('heading', { name: 'Playroom connection test' })).toBeVisible();
  await expect(page.getByText('Reached Playroom')).toBeVisible();
  await expect(page.getByText('Connected')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Join as a player' })).toBeVisible();
});

test('operator dashboard shows network mode and player URL', async ({ page }) => {
  await page.goto('/operator/settings');
  await page.getByRole('button', { name: 'Network' }).click();
  await expect(page.getByRole('heading', { name: 'Network' })).toBeVisible();
  await expect(page.getByText('Mode: local-only')).toBeVisible();

  await page.goto('/operator/players');
  await expect(page.getByText('Player connection URL', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy player URL' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Active session' })).toBeVisible();

  await page.goto('/operator/diagnostics');
  await expect(page.getByRole('heading', { name: 'Phone connection test' })).toBeVisible();
});

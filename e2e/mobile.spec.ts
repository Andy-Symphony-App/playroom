import { expect, test } from '@playwright/test';

test('player join works on a phone-sized viewport', async ({ page }) => {
  await page.goto('/play');
  await expect(page.getByRole('heading', { name: 'Join the room' })).toBeVisible();
  await expect(page.getByPlaceholder('Display name')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Join', exact: true })).toBeVisible();
  await page.getByText('Customise look and household').click();
  await expect(page.getByRole('button', { name: 'Surprise me' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Animals' })).toBeVisible();
});

test('the old host route opens the shared player join screen', async ({ page }) => {
  await page.goto('/host');
  await expect(page).toHaveURL(/\/play$/);
  await expect(page.getByRole('button', { name: 'Join', exact: true })).toBeVisible();
});

test('operator home remains usable on a small display', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Launch Playroom' })).toBeVisible();
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByRole('navigation', { name: 'Operator' }).getByRole('link', { name: 'Household' })).toBeVisible();
});

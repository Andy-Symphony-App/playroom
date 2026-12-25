import { expect, type Page } from '@playwright/test';
import { assertIsolatedServer } from './safety';

export async function resetIsolatedSession(page: Page, baseURL: string): Promise<void> {
  await assertIsolatedServer(baseURL);
  await page.goto('/operator/players');
  await page.getByRole('button', { name: 'Reset session' }).click();
  await page.getByRole('button', { name: 'Reset session' }).last().click();
  await page.getByRole('heading', { name: 'Players' }).waitFor();
}

export async function joinPlayer(page: Page, displayName: string): Promise<void> {
  await page.goto('/play');
  await page.getByPlaceholder('Display name').fill(displayName);
  await page.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(page.locator('.controller-bar')).toContainText(displayName);
}

/** Goes back to the game list from any setup screen. */
export async function openGameList(host: Page): Promise<void> {
  const back = host.getByRole('button', { name: '‹ All games' });
  if (await back.isVisible()) {
    await back.click();
  }
  await expect(host.getByRole('heading', { name: 'Choose a game' })).toBeVisible();
}

export async function expectHost(page: Page): Promise<void> {
  await expect(page.getByText('You are the host')).toBeVisible();
}

export async function returnToMenu(host: Page, screen: Page): Promise<void> {
  const close = host.getByRole('button', { name: 'Close' });
  if (await close.isVisible()) {
    await close.click();
  }
  await host.getByRole('button', { name: 'Return to Menu' }).first().click();
  await expect(screen.getByText('Choose a Game')).toBeVisible();
}

export async function transferHost(host: Page, playerName: string): Promise<void> {
  await host.getByRole('button', { name: `Make ${playerName} host` }).click();
}

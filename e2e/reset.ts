import type { Page } from '@playwright/test';
import { assertIsolatedServer } from './framework/safety';

export async function resetPlayroomSession(page: Page): Promise<void> {
  await page.goto('/operator/players');
  await assertIsolatedServer(new URL(page.url()).origin);
  await page.getByRole('button', { name: 'Reset session' }).click();
  await page.getByRole('button', { name: 'Reset session' }).last().click();
  await page.getByRole('heading', { name: 'Players' }).waitFor();
}

import { expect, type Page } from '@playwright/test';
import { openGameList } from './session';

export async function configureWordMischief(
  host: Page,
  options: { rounds?: number; writing?: number; progression?: 'manual' | 'automatic' } = {},
): Promise<void> {
  await openGameList(host);
  await host.getByRole('button', { name: 'Word Mischief', exact: true }).click();
  await host.getByRole('button', { name: 'Customise Settings' }).click();
  await host.getByLabel('Number of rounds').fill(String(options.rounds ?? 1));
  await host.getByLabel('Writing time').fill(String(options.writing ?? 15));
  await host.getByText('Advanced settings').click();
  await host.getByLabel('Presentation progression').selectOption(options.progression ?? 'automatic');
  await host.getByRole('button', { name: 'Continue to Lobby' }).click();
  await host.getByRole('button', { name: 'Start Word Mischief' }).click();
}

export async function skipMischiefIntros(host: Page): Promise<void> {
  // Intros auto-advance in about 8 seconds. Waiting for writing avoids Skip step,
  // which locks submissions if it is clicked after writing has already started.
  await expect(host.getByRole('button', { name: 'Submit Message' })).toBeVisible({ timeout: 20000 });
}

export async function submitSimpleMessage(page: Page): Promise<void> {
  await expect(page.getByRole('button', { name: 'Submit Message' })).toBeVisible({ timeout: 15000 });
  await page.locator('.bank .cutout.word').first().click();
  const second = page.locator('.bank .cutout.word').nth(1);
  if (await second.isVisible()) {
    await second.click();
  }
  await page.getByRole('button', { name: 'Submit Message' }).click();
}

export async function voteFirstEligible(page: Page): Promise<void> {
  await expect(page.locator('.vote').first()).toBeVisible({ timeout: 20000 });
  await page.locator('.vote').first().click();
  await page.getByRole('button', { name: 'Cast Vote' }).click();
}

/** Competitive rounds: players often reach voting before the TV finishes anonymous reveals. */
export async function waitForVotingPhase(screen: Page, player: Page): Promise<void> {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    if (await screen.getByText('Choose a favourite').isVisible()) {
      return;
    }
    if (await player.getByRole('heading', { name: 'Vote for your favourite' }).isVisible()) {
      return;
    }
    await player.waitForTimeout(250);
  }
  throw new Error('Timed out waiting for Word Mischief voting to open.');
}

export async function finishCompetitiveRound(
  screen: Page,
  players: Page[],
  host: Page,
): Promise<void> {
  for (const player of players) {
    await submitSimpleMessage(player);
  }
  await waitForVotingPhase(screen, host);
  for (const player of players) {
    await voteFirstEligible(player);
  }
}

export async function waitForNextWriting(host: Page): Promise<void> {
  await expect(host.getByRole('button', { name: 'Submit Message' })).toBeVisible({ timeout: 90_000 });
}

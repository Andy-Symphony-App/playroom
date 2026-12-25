import { expect, test } from '@playwright/test';
import { resetPlayroomSession } from './reset';
import { configureWordMischief, skipMischiefIntros, submitSimpleMessage } from './framework/word-mischief';

test('one player can finish solo Word Mischief and rematch without rejoining', async ({ browser, page }) => {
  await resetPlayroomSession(page);
  const screen = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await screen.goto('/screen');

  const host = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await host.goto('/play');
  await host.getByPlaceholder('Display name').fill('Riley');
  await host.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(host.getByText('You are the host')).toBeVisible();

  await configureWordMischief(host, { rounds: 1, writing: 15, progression: 'automatic' });
  await expect(screen.getByText('Word Mischief')).toBeVisible({ timeout: 12000 });
  await skipMischiefIntros(host);
  await submitSimpleMessage(host);
  await expect(screen.getByText('Anonymous message')).toBeVisible({ timeout: 20000 });
  await expect(screen.getByText('Messages complete')).toBeVisible({ timeout: 25000 });
  await host.getByRole('button', { name: 'Rematch' }).click();
  await expect(host.getByRole('button', { name: 'Join', exact: true })).toHaveCount(0);
  await skipMischiefIntros(host);

  await screen.close();
  await host.close();
});

test('two players vote for a favourite at the end of the round', async ({ browser, page }) => {
  await resetPlayroomSession(page);
  const screen = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await screen.goto('/screen');

  const host = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await host.goto('/play');
  await host.getByPlaceholder('Display name').fill('Host');
  await host.getByRole('button', { name: 'Join', exact: true }).click();

  const player = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await player.goto('/play');
  await player.getByPlaceholder('Display name').fill('Ada');
  await player.getByRole('button', { name: 'Join', exact: true }).click();

  await configureWordMischief(host, { rounds: 1, writing: 15, progression: 'automatic' });
  await skipMischiefIntros(host);
  await expect(player.getByRole('button', { name: 'Submit Message' })).toBeVisible({ timeout: 15000 });
  await submitSimpleMessage(host);
  await submitSimpleMessage(player);
  await expect(screen.getByText('Anonymous message')).toBeVisible({ timeout: 20000 });
  await expect(screen.getByText('Choose a favourite')).toBeVisible({ timeout: 30000 });
  for (const voter of [host, player]) {
    await expect(voter.locator('.vote')).toHaveCount(2);
    await expect(voter.locator('.vote .mine')).toHaveCount(1);
    await voter.locator('.vote').filter({ has: voter.locator('.mine') }).click();
    await voter.getByRole('button', { name: 'Cast Vote' }).click();
  }
  await expect(screen.getByText('Authors and scores')).toBeVisible({ timeout: 20000 });
  await expect(screen.getByText('share the round')).toBeVisible();
  await expect(host.getByRole('button', { name: 'Return to Menu' })).toBeVisible({ timeout: 30000 });
  await host.getByRole('button', { name: 'Return to Menu' }).click();
  await expect(screen.getByText('Choose a Game')).toBeVisible();

  await screen.close();
  await host.close();
  await player.close();
});

test('three players can vote in a competitive Word Mischief round', async ({ browser, page }) => {
  await resetPlayroomSession(page);
  const screen = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await screen.goto('/screen');

  const pages = [];
  for (const name of ['Host', 'Bea', 'Cal']) {
    const player = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await player.goto('/play');
    await player.getByPlaceholder('Display name').fill(name);
    await player.getByRole('button', { name: 'Join', exact: true }).click();
    pages.push(player);
  }
  const host = pages[0]!;
  await configureWordMischief(host, { rounds: 1, writing: 15, progression: 'automatic' });
  await expect(screen.getByText('Word Mischief')).toBeVisible({ timeout: 12000 });
  await skipMischiefIntros(host);
  for (const player of pages) {
    await submitSimpleMessage(player);
  }
  await expect(screen.getByText('Choose a favourite')).toBeVisible({ timeout: 30000 });
  for (const player of pages) {
    await player.locator('.vote').first().click();
    await player.getByRole('button', { name: 'Cast Vote' }).click();
  }
  await expect(screen.getByText('Authors and scores')).toBeVisible({ timeout: 20000 });

  await screen.close();
  for (const player of pages) {
    await player.close();
  }
});

test('twelve players can join a Word Mischief lobby', async ({ browser, page }) => {
  await resetPlayroomSession(page);
  const screen = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await screen.goto('/screen');
  const host = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await host.goto('/play');
  await host.getByPlaceholder('Display name').fill('Host');
  await host.getByRole('button', { name: 'Join', exact: true }).click();
  const extras = [];
  for (let index = 1; index < 12; index += 1) {
    const player = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await player.goto('/play');
    await player.getByPlaceholder('Display name').fill(`P${index}`);
    await player.getByRole('button', { name: 'Join', exact: true }).click();
    extras.push(player);
  }
  await host.getByRole('button', { name: 'Word Mischief', exact: true }).click();
  await host.getByRole('button', { name: 'Play Now' }).click();
  await expect(screen.getByText('P11')).toBeVisible();
  await expect(host.getByRole('button', { name: 'Start Word Mischief' })).toBeEnabled();
  await screen.close();
  await host.close();
  for (const player of extras) {
    await player.close();
  }
});

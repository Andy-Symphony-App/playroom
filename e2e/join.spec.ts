import { expect, test } from '@playwright/test';
import { resetPlayroomSession } from './reset';

test('stale session credentials return the player to joining without clearing the saved profile', async ({ browser, page }) => {
  await resetPlayroomSession(page);
  const player = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await player.goto('/play');
  await player.getByPlaceholder('Display name').fill('Riley');
  await player.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(player.locator('.controller-bar')).toContainText('Riley');
  await expect(player.getByText('You are the host')).toBeVisible();

  await resetPlayroomSession(page);
  await player.evaluate(() => {
    localStorage.setItem(
      'playroom.player',
      JSON.stringify({
        sessionId: 'expired-session',
        playerId: 'expired-player',
        reconnectToken: 'expired-reconnect-token',
      }),
    );
    localStorage.setItem(
      'playroom.profile',
      JSON.stringify({
        displayName: 'Riley',
        avatar: 'comet',
        colour: '#f5c542',
        householdProfileId: null,
      }),
    );
  });

  await player.goto('/play');
  await expect(player.getByText('This session is no longer active.')).toHaveCount(0);
  await expect(player.getByRole('button', { name: 'Join', exact: true })).toBeVisible();
  await expect(player.getByPlaceholder('Display name')).toHaveValue('Riley');

  await player.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(player.locator('.controller-bar')).toContainText('Riley');
  await expect(player.getByText('You are the host')).toBeVisible();
  await player.close();
});

test('emoji avatars can be chosen and shown on the television lobby', async ({ browser, page }) => {
  await resetPlayroomSession(page);
  const screen = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await screen.goto('/screen');
  const player = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await player.goto('/play');
  await player.getByPlaceholder('Display name').fill('Riley');
  await player.getByText('Customise look and household').click();
  await player.getByPlaceholder('Use the emoji keyboard').fill('fox');
  await player.getByRole('button', { name: 'Use custom emoji' }).click();
  await expect(player.getByText('Enter one emoji.')).toBeVisible();
  await player.getByPlaceholder('Use the emoji keyboard').fill('🌵');
  await player.getByRole('button', { name: 'Use custom emoji' }).click();
  await expect(player.locator('.preview .avatar .glyph')).toHaveText('🌵');
  await player.getByRole('button', { name: '🐼' }).click();
  await player.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(player.locator('.controller-bar')).toContainText('Riley');
  await expect(player.locator('.avatar .glyph').first()).toHaveText('🐼');
  await player.getByRole('button', { name: 'Shake It!', exact: true }).click();
  await player.getByRole('button', { name: 'Play Now' }).click();
  await expect(screen.locator('.avatar .glyph').first()).toHaveText('🐼');
  await screen.close();
  await player.close();
});

test('a reconnecting player keeps the same identity in the current session', async ({ browser, page }) => {
  await resetPlayroomSession(page);
  const player = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await player.goto('/play');
  await player.getByPlaceholder('Display name').fill('Morgan');
  await player.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(player.locator('.controller-bar')).toContainText('Morgan');
  await player.reload();
  await expect(player.locator('.controller-bar')).toContainText('Morgan');
  await expect(player.getByRole('button', { name: 'Join', exact: true })).toHaveCount(0);
  await player.close();
});

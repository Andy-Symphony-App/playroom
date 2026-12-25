import { expect, test } from '@playwright/test';
import { resetPlayroomSession } from './reset';
import { finishDoodlePage as finishPage, runDoodlePremiereAsHost as runPremiereAsHost, startDoodle } from './framework/lost-in-doodle';

test('one player can practise Lost in Doodle through gallery download', async ({ browser, page }) => {
  await resetPlayroomSession(page);
  const screen = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await screen.goto('/screen');
  const host = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await host.goto('/play');
  await host.getByPlaceholder('Display name').fill('Riley');
  await host.getByRole('button', { name: 'Join', exact: true }).click();
  await startDoodle(host);
  await expect(screen.getByText('Lost in Doodle')).toBeVisible({ timeout: 15000 });
  await expect(host.getByText('Solo practice')).toBeVisible({ timeout: 20000 });

  for (let stage = 0; stage < 4; stage += 1) {
    await finishPage(host);
  }

  await expect(screen.getByText("It's premiere time!")).toBeVisible({ timeout: 20000 });
  await host.getByRole('button', { name: 'Start premiere' }).click();
  for (let step = 0; step < 6; step += 1) {
    await host.getByRole('button', { name: 'Next Reveal' }).click();
  }
  await expect(host.getByRole('button', { name: 'Download comic' })).toBeVisible({ timeout: 15000 });
  const download = host.waitForEvent('download');
  await host.getByRole('button', { name: 'Download comic' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/lost-in-doodle-story-01\.png/);
  await expect(host.getByRole('button', { name: 'Play Again' })).toBeVisible();
  await screen.close();
  await host.close();
});

test('solo drawing survives refresh and orientation change', async ({ browser, page }) => {
  await resetPlayroomSession(page);
  const host = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await host.goto('/play');
  await host.getByPlaceholder('Display name').fill('Riley');
  await host.getByRole('button', { name: 'Join', exact: true }).click();
  await startDoodle(host);
  const canvas = host.getByLabel('Drawing canvas');
  await expect(canvas).toBeVisible({ timeout: 20000 });
  const box = await canvas.boundingBox();
  if (box) {
    await host.mouse.move(box.x + 40, box.y + 40);
    await host.mouse.down();
    await host.mouse.move(box.x + 140, box.y + 90, { steps: 8 });
    await host.mouse.up();
  }
  await host.waitForTimeout(400);
  await host.reload();
  await expect(host.getByLabel('Drawing canvas')).toBeVisible({ timeout: 20000 });
  await host.setViewportSize({ width: 844, height: 390 });
  await expect(host.getByRole('button', { name: 'Submit Drawing' })).toBeVisible();
  await host.getByRole('button', { name: 'Submit Drawing' }).click();
  await expect(host.getByText('Page locked')).toBeVisible({ timeout: 10000 });
  await host.close();
});

test('three players can finish a private doodle game with host transfer', async ({ browser, page }) => {
  test.setTimeout(300_000);
  await resetPlayroomSession(page);
  const screen = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await screen.goto('/screen');
  const host = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const ada = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const bea = await browser.newPage({ viewport: { width: 834, height: 1194 } });
  for (const [player, name] of [[host, 'Riley'], [ada, 'Ada'], [bea, 'Bea']] as const) {
    await player.goto('/play');
    await player.getByPlaceholder('Display name').fill(name);
    await player.getByRole('button', { name: 'Join', exact: true }).click();
  }
  await startDoodle(host);
  for (let stage = 0; stage < 4; stage += 1) {
    await finishPage(host);
    await finishPage(ada);
    await finishPage(bea);
  }
  await expect(screen.getByText("It's premiere time!")).toBeVisible({ timeout: 20000 });
  await host.getByRole('button', { name: 'Host', exact: true }).click();
  await host.getByRole('button', { name: 'Make Ada host' }).click();
  await host.getByRole('button', { name: 'Transfer hosting' }).click();
  // The former host's controls drawer closes itself once hosting moves.
  await expect(host.getByRole('button', { name: 'Close' })).toBeHidden({ timeout: 5000 });
  await expect(ada.getByRole('button', { name: 'Start premiere' })).toBeVisible({ timeout: 15000 });
  await ada.getByRole('button', { name: 'Start premiere' }).click();
  await ada.getByRole('button', { name: 'Host', exact: true }).click();
  await ada.getByRole('button', { name: 'Replay drawing' }).click();
  await ada.getByRole('button', { name: 'Close' }).click();
  await runPremiereAsHost(ada);
  await expect(ada.getByRole('button', { name: 'Download comic' }).first()).toBeVisible({ timeout: 20000 });
  await expect(ada.getByRole('button', { name: 'Play Again' })).toBeVisible();
  await screen.close();
  await host.close();
  await ada.close();
  await bea.close();
});

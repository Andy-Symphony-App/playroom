import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { resetPlayroomSession } from './reset';
import { openGameList } from './framework/session';
import { expectInViewport } from './framework/usability';

const outDir = path.resolve('playtest-output/phase7-lost-in-doodle-2026-12-25');

async function startDoodle(host: import('@playwright/test').Page) {
  await openGameList(host);
  await host.getByRole('button', { name: 'Lost in Doodle', exact: true }).click();
  await expectInViewport(host.getByRole('button', { name: 'Play Now' }));
  await host.getByRole('button', { name: 'Play Now' }).click();
  await expectInViewport(host.getByRole('button', { name: 'Start Lost in Doodle' }));
  await host.getByRole('button', { name: 'Start Lost in Doodle' }).click();
}

async function finishPage(page: import('@playwright/test').Page) {
  const canvas = page.getByLabel('Drawing canvas');
  const sentence = page.getByLabel('Your sentence');
  await expect(canvas.or(sentence)).toBeVisible({ timeout: 25000 });
  if (await canvas.isVisible()) {
    await expectInViewport(page.getByRole('button', { name: /Submit Drawing|Confirm blank drawing/ }));
    const box = await canvas.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.6, { steps: 8 });
      await page.mouse.up();
    }
    await page.getByRole('button', { name: /Submit Drawing|Confirm blank drawing/ }).click();
    if (await page.getByRole('button', { name: 'Confirm blank drawing' }).isVisible()) {
      await page.getByRole('button', { name: 'Confirm blank drawing' }).click();
    }
    await expect(page.getByText('Page locked').or(sentence).or(page.getByRole('button', { name: 'Start premiere' }))).toBeVisible({ timeout: 10000 });
    return;
  }
  await expectInViewport(page.getByRole('button', { name: 'Submit Interpretation' }));
  await sentence.fill('Then the teapot decided to chair the meeting.');
  await page.getByRole('button', { name: 'Submit Interpretation' }).click();
  await expect(page.getByText('Page locked').or(canvas).or(page.getByRole('button', { name: 'Start premiere' }))).toBeVisible({ timeout: 10000 });
}

test('captures Lost in Doodle television, phone, and comic export', async ({ browser, page }) => {
  mkdirSync(outDir, { recursive: true });
  await resetPlayroomSession(page);
  const screen = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await screen.goto('/screen');
  const host = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await host.goto('/play');
  await host.getByPlaceholder('Display name').fill('Riley');
  await host.getByRole('button', { name: 'Join', exact: true }).click();
  await startDoodle(host);
  await expect(host.getByLabel('Drawing canvas')).toBeVisible({ timeout: 20000 });
  await expectInViewport(host.getByRole('button', { name: 'Submit Drawing' }));
  await host.screenshot({ path: path.join(outDir, 'iphone-doodle-draw.png'), fullPage: false });
  await screen.screenshot({ path: path.join(outDir, 'tv-1080-doodle-draw.png') });

  await finishPage(host);
  await expect(host.getByLabel('Your sentence')).toBeVisible({ timeout: 15000 });
  await expectInViewport(host.getByRole('button', { name: 'Submit Interpretation' }));
  await host.screenshot({ path: path.join(outDir, 'iphone-doodle-write.png'), fullPage: false });
  await finishPage(host);
  await finishPage(host);
  await finishPage(host);
  await expect(screen.getByText("It's premiere time!")).toBeVisible({ timeout: 20000 });
  await screen.screenshot({ path: path.join(outDir, 'tv-1080-doodle-premiere.png') });
  await expectInViewport(host.getByRole('button', { name: 'Start premiere' }));
  await host.getByRole('button', { name: 'Start premiere' }).click();
  await expectInViewport(host.getByRole('button', { name: 'Next Reveal' }));
  await host.getByRole('button', { name: 'Next Reveal' }).click();
  await host.getByRole('button', { name: 'Host' }).click();
  await host.getByRole('button', { name: 'Skip animation' }).click();
  await host.getByRole('button', { name: 'Close' }).click();
  await screen.screenshot({ path: path.join(outDir, 'tv-1080-doodle-reveal.png') });
  for (let step = 0; step < 5; step += 1) {
    await host.getByRole('button', { name: 'Next Reveal' }).click();
  }
  await expect(host.getByRole('button', { name: 'Download comic' })).toBeVisible({ timeout: 15000 });
  const download = host.waitForEvent('download');
  await host.getByRole('button', { name: 'Download comic' }).click();
  const file = await download;
  await file.saveAs(path.join(outDir, 'lost-in-doodle-story-01.png'));
  await expectInViewport(host.getByRole('button', { name: 'Play Again' }));
  await host.screenshot({ path: path.join(outDir, 'iphone-doodle-gallery.png'), fullPage: false });
  await screen.screenshot({ path: path.join(outDir, 'tv-1080-doodle-gallery.png') });
  await screen.close();
  await host.close();
});

for (const [device, viewport] of [
  ['iphone-small', { width: 375, height: 667 }],
  ['iphone-standard', { width: 390, height: 844 }],
  ['ipad-portrait', { width: 834, height: 1194 }],
] as const) {
  test(`Lost in Doodle keeps primary actions visible on ${device}`, async ({ browser, page }) => {
    await resetPlayroomSession(page);
    const host = await browser.newPage({ viewport });
    await host.goto('/play');
    await host.getByPlaceholder('Display name').fill('Riley');
    await host.getByRole('button', { name: 'Join', exact: true }).click();
    await startDoodle(host);
    await expect(host.getByLabel('Drawing canvas')).toBeVisible({ timeout: 20000 });
    await expectInViewport(host.getByRole('button', { name: 'Submit Drawing' }));
    await host.screenshot({ path: path.join(outDir, `${device}-doodle-draw.png`) });
    await finishPage(host);
    await expectInViewport(host.getByRole('button', { name: 'Submit Interpretation' }));
    await host.close();
  });
}

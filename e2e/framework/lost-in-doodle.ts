import { expect, type Page } from '@playwright/test';
import { openGameList } from './session';

export async function startDoodle(host: Page): Promise<void> {
  await openGameList(host);
  await host.getByRole('button', { name: 'Lost in Doodle', exact: true }).click();
  await host.getByRole('button', { name: 'Play Now' }).click();
  await host.getByRole('button', { name: 'Start Lost in Doodle' }).click();
}

export async function finishDoodlePage(page: Page): Promise<void> {
  const canvas = page.getByLabel('Drawing canvas');
  const sentence = page.getByLabel('Your sentence');
  const watchTv = page.getByText('Watch the TV');
  // "Page locked" lingers from the previous stage, so wait for the next editable page or the premiere.
  await expect(canvas.or(sentence).or(watchTv).first()).toBeVisible({ timeout: 25000 });
  if (await watchTv.isVisible()) return;
  if (await canvas.isVisible()) {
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
    await expect(page.getByText('Page locked').or(sentence).or(watchTv)).toBeVisible({ timeout: 10000 });
    return;
  }
  await sentence.fill('Then the teapot decided to chair the meeting.');
  await page.getByRole('button', { name: 'Submit Interpretation' }).click();
  await expect(page.getByText('Page locked').or(canvas).or(watchTv)).toBeVisible({ timeout: 10000 });
}

/** Drives the premiere, awards, and gallery from the host phone until the game is complete. */
export async function runDoodlePremiereAsHost(host: Page): Promise<void> {
  for (let step = 0; step < 150; step += 1) {
    if (await host.getByRole('button', { name: /Play Again|Return to Menu/ }).first().isVisible()) return;
    let clicked = false;
    for (const name of ['Start premiere', 'Open gallery', 'Finish game']) {
      const button = host.getByRole('button', { name, exact: true });
      if (await button.isVisible() && await button.isEnabled()) {
        await button.click();
        clicked = true;
        break;
      }
    }
    if (clicked) continue;
    const next = host.getByRole('button', { name: 'Next Reveal' });
    if (await next.isVisible()) {
      await expect(next).toBeEnabled({ timeout: 6000 });
      await next.click();
      continue;
    }
    await host.locator('header').getByRole('button', { name: 'Host', exact: true }).click();
    const skipAwards = host.getByRole('button', { name: 'Skip awards' });
    if (await skipAwards.isVisible()) await skipAwards.click();
    await host.getByRole('button', { name: 'Close' }).click();
    await host.waitForTimeout(150);
  }
}

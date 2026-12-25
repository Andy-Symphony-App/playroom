import { expect, test, type Page } from '@playwright/test';
import { configureWordMischief, skipMischiefIntros } from './framework/word-mischief';
import { resetPlayroomSession } from './reset';

async function pinch(page: Page, from: number, to: number) {
  await page.locator('.builder').evaluate((el, gap) => {
    const box = el.getBoundingClientRect();
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    const touches = (spread: number) => [
      new Touch({ identifier: 1, target: el, clientX: cx - spread / 2, clientY: cy }),
      new Touch({ identifier: 2, target: el, clientX: cx + spread / 2, clientY: cy }),
    ];
    const fire = (type: string, list: Touch[]) =>
      el.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : list, changedTouches: list, bubbles: true, cancelable: true }));
    fire('touchstart', touches(gap.from));
    fire('touchmove', touches((gap.from + gap.to) / 2));
    fire('touchmove', touches(gap.to));
    fire('touchend', touches(gap.to));
  }, { from, to });
}

test('the message builder pinch-zooms, scrolls a long message, and goes side by side in landscape', async ({ browser, page }) => {
  test.setTimeout(120_000);
  await resetPlayroomSession(page);
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await phone.goto('/play');
  await phone.getByPlaceholder('Display name').fill('Riley');
  await phone.getByRole('button', { name: 'Join', exact: true }).click();
  await configureWordMischief(phone, { rounds: 1, writing: 180, progression: 'manual' });
  await skipMischiefIntros(phone);

  const bank = phone.locator('.bank');
  const canvas = phone.locator('.message');
  await expect(bank.locator('.cutout').filter({ hasText: /^[.,!?']$/ })).toHaveCount(0);

  const firstWord = bank.locator('.cutout.word').first();
  const before = (await firstWord.boundingBox())!.height;
  await expect(phone.locator('.builder .prompt')).toHaveCount(0);
  await expect(phone.getByRole('button', { name: /bigger words|smaller words/i })).toHaveCount(0);
  await pinch(phone, 100, 150);
  await expect(phone.locator('.builder')).toHaveAttribute('data-zoom', '1.5');
  expect((await firstWord.boundingBox())!.height).toBeGreaterThan(before * 1.3);

  for (let index = 0; index < 18; index += 1) {
    await bank.locator('.cutout.word').first().click();
  }
  await expect(canvas.locator('.in-message')).toHaveCount(18);
  const scroll = await canvas.evaluate((el) => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight, scrollTop: el.scrollTop }));
  expect(scroll.scrollHeight).toBeGreaterThan(scroll.clientHeight);
  expect(scroll.scrollTop).toBeGreaterThan(0);
  const canvasBox = (await canvas.boundingBox())!;
  const lastBox = (await canvas.locator('.in-message').last().boundingBox())!;
  expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(canvasBox.y + canvasBox.height + 2);

  await canvas.evaluate((el) => el.scrollTo({ top: 0 }));
  await expect.poll(() => canvas.evaluate((el) => el.scrollTop)).toBe(0);

  await pinch(phone, 150, 125);
  await expect(phone.locator('.builder')).toHaveAttribute('data-zoom', '1.25');
  expect(await phone.evaluate(() => localStorage.getItem('playroom.wm.zoom'))).toBe('1.25');

  await phone.setViewportSize({ width: 844, height: 390 });
  await expect
    .poll(async () => {
      const left = (await canvas.boundingBox())!;
      const right = (await bank.boundingBox())!;
      return right.x >= left.x + left.width - 2 && left.height > 150;
    })
    .toBe(true);
  await expect(phone.getByRole('button', { name: 'Submit Message' })).toBeInViewport();
  await phone.screenshot({ path: 'test-reports/word-mischief-landscape.png' });

  await phone.close();
});

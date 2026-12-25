import { expect, test, type Page } from '@playwright/test';
import { closeIsolated, openIsolatedPage, VIEWPORTS } from './framework/contexts';
import { joinPlayer, resetIsolatedSession } from './framework/session';
import { answerCurrentQuestion } from './framework/shake-it';
import { composeSentence, expectInViewport, expectTvFits, messageTiles, shot, tapPrimary } from './framework/usability';

const PHONES = {
  'iphone-small': VIEWPORTS.iphoneSmall,
  'iphone-small-safari': { width: 375, height: 548 },
  'iphone-standard': VIEWPORTS.iphone,
  'iphone-standard-safari': { width: 390, height: 664 },
  'iphone-large': VIEWPORTS.iphoneLarge,
  'ipad-portrait': VIEWPORTS.ipadPortrait,
  'ipad-landscape': VIEWPORTS.ipadLandscape,
};

test.use({ actionTimeout: 20_000 });

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** The host taps each manual step until the results appear. */
async function playThroughPresentation(host: Page, prefix: string): Promise<string[]> {
  const steps: string[] = [];
  const next = host.getByRole('button', { name: /^(Next message|Start voting|Show who wrote them|Show round results|Show standings|Next round|Finish game)$/ });
  const rematch = button(host, 'Rematch');
  for (let index = 0; index < 12; index += 1) {
    await expect(next.or(rematch)).toBeVisible({ timeout: 45_000 });
    if (await rematch.isVisible()) return steps;
    await expectInViewport(next);
    const label = (await next.innerText()).trim();
    if (index === 0) await shot(host, `${prefix}-wm-next-message`);
    steps.push(label);
    await next.click();
    await host.waitForTimeout(900);
    if (label === 'Start voting') return steps;
  }
  return steps;
}

for (const [device, viewport] of Object.entries(PHONES)) {
  test(`solo games can be joined, set up and started without scrolling on ${device}`, async ({ browser, page, baseURL }) => {
    test.setTimeout(240_000);
    await resetIsolatedSession(page, baseURL!);
    const host = await openIsolatedPage(browser, baseURL!, '/play', viewport);
    const phone = host.page;

    await expectInViewport(button(phone, 'Join'), { enabled: false });
    await phone.getByPlaceholder('Display name').fill('Riley');
    await tapPrimary(phone, 'Join', `${device}-01-join`);

    await expectInViewport(button(phone, 'Shake It!'));
    await expectInViewport(button(phone, 'Word Mischief'));
    await shot(phone, `${device}-02-choose-a-game`);
    await button(phone, 'Shake It!').click();
    await expectInViewport(button(phone, 'Customise Settings'));
    await tapPrimary(phone, 'Play Now', `${device}-03-shake-set-up`);
    await expectInViewport(button(phone, 'Start Shake It!'));
    await shot(phone, `${device}-04-shake-lobby`);

    await button(phone, 'Change settings').click();
    await phone.getByLabel('Question quantity').fill('1');
    await tapPrimary(phone, 'Continue to Lobby', `${device}-05-shake-settings`);
    await tapPrimary(phone, 'Start Shake It!');
    await expect(phone.locator('main.ctl')).toHaveClass(/theme-shake/);
    await tapPrimary(phone, 'Buzz', `${device}-06-shake-buzz`);
    await expect(phone.locator('button.answer').first()).toBeVisible();
    for (const choice of await phone.locator('button.answer').all()) await expectInViewport(choice);
    await shot(phone, `${device}-07-shake-answer`);
    await answerCurrentQuestion(phone, baseURL!, true);
    await expectInViewport(button(phone, 'Rematch'));
    await expectInViewport(button(phone, 'Return to Menu'));
    await shot(phone, `${device}-08-shake-results`);
    await button(phone, 'Return to Menu').click();

    await button(phone, 'Word Mischief').click();
    await expectInViewport(button(phone, 'Play Now'));
    await tapPrimary(phone, 'Customise Settings', `${device}-09-wm-set-up`);
    await phone.getByLabel('Number of rounds').fill('1');
    await phone.getByLabel('Writing time').fill('150');
    await tapPrimary(phone, 'Continue to Lobby', `${device}-10-wm-settings`);
    await tapPrimary(phone, 'Start Word Mischief', `${device}-11-wm-lobby`);

    const submit = button(phone, 'Submit Message');
    await expectInViewport(submit, { enabled: false });
    await expectInViewport(phone.locator('.bank'), { enabled: false });
    const writingCanvas = (await phone.locator('.message').boundingBox())!;
    const writingBank = (await phone.locator('.bank').boundingBox())!;
    const phoneLayout = viewport.width < 768 || viewport.height <= 540;
    if (viewport.width / viewport.height >= 1.3) {
      // Landscape puts the page and the word bank side by side.
      expect(writingBank.x).toBeGreaterThanOrEqual(writingCanvas.x + writingCanvas.width - 2);
      expect(writingCanvas.height).toBeGreaterThanOrEqual(140);
    } else {
      expect(writingCanvas.height).toBeLessThanOrEqual(phoneLayout ? 200 : 280);
      expect(writingCanvas.height).toBeGreaterThanOrEqual(phoneLayout ? 80 : 140);
      expect(writingBank.height).toBeGreaterThan(writingCanvas.height);
    }
    await expect(phone.locator('.bank .cutout').filter({ hasText: /^[.,!?']$/ })).toHaveCount(0);
    // Every private tile and connector should be visible without scrolling the bank.
    expect(
      await phone.locator('.bank').evaluate((bank) => {
        const box = bank.getBoundingClientRect();
        return [...bank.querySelectorAll('.cutout')].every((tile) => {
          const rect = tile.getBoundingClientRect();
          return rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1 && rect.left >= box.left - 1 && rect.right <= box.right + 1;
        });
      }),
    ).toBe(true);
    await composeSentence(phone, baseURL!, 'Riley');
    await expectInViewport(submit);
    await expect(phone.locator('main.ctl')).toHaveClass(/theme-mischief/);
    // The word bank must be big enough to browse, not a single clipped row.
    expect((await phone.locator('.bank').boundingBox())!.height).toBeGreaterThanOrEqual(120);
    await expect(button(phone, 'Undo')).toHaveCount(0);
    await expect(button(phone, 'Clear')).toHaveCount(0);
    await expect(button(phone, 'Shuffle')).toHaveCount(0);
    await expect(phone.getByRole('button', { name: /^Redraw/ })).toHaveCount(0);
    await expect(phone.getByRole('button', { name: 'Select words to redraw' })).toHaveCount(0);
    // Composition can leave fewer bank tiles, so check a currently visible tile.
    await expect
      .poll(async () =>
        phone.locator('.bank .cutout').evaluateAll((tiles) =>
          tiles.some((tile) => {
            const rect = tile.getBoundingClientRect();
            const height = window.visualViewport?.height ?? window.innerHeight;
            return rect.height >= 26 && rect.top >= 0 && rect.bottom <= height;
          }),
        ),
      )
      .toBe(true);

    const canvas = phone.locator('.message');
    const first = messageTiles(phone).first();
    const second = messageTiles(phone).nth(1);
    const firstText = (await first.innerText()).trim();
    const secondText = (await second.innerText()).trim();
    const secondBox = (await second.boundingBox())!;
    const firstBox = (await first.boundingBox())!;
    await phone.mouse.move(secondBox.x + secondBox.width / 2, secondBox.y + secondBox.height / 2);
    await phone.mouse.down();
    await phone.mouse.move(firstBox.x + 4, firstBox.y + firstBox.height / 2, { steps: 8 });
    await phone.mouse.up();
    await expect(messageTiles(phone).first()).toHaveText(secondText);
    await expect(messageTiles(phone).nth(1)).toHaveText(firstText);

    const count = await messageTiles(phone).count();
    const removeBox = (await messageTiles(phone).first().boundingBox())!;
    const canvasBox = (await canvas.boundingBox())!;
    await phone.mouse.move(removeBox.x + removeBox.width / 2, removeBox.y + removeBox.height / 2);
    await phone.mouse.down();
    await phone.mouse.move(canvasBox.x + canvasBox.width / 2, canvasBox.y + canvasBox.height + 36, { steps: 8 });
    await phone.mouse.up();
    await expect(messageTiles(phone)).toHaveCount(count - 1);
    await shot(phone, `${device}-12-wm-builder`);
    await submit.click();
    await expect(phone.getByText('Message locked in')).toBeVisible();
    await shot(phone, `${device}-13-wm-locked`);

    await playThroughPresentation(phone, device);
    await expectInViewport(button(phone, 'Rematch'));
    await expectInViewport(button(phone, 'Return to Menu'));
    await shot(phone, `${device}-14-wm-results`);
    await button(phone, 'Return to Menu').click();
    await expectInViewport(button(phone, 'Shake It!'));
    await closeIsolated([host]);
  });
}

test('a whole multiplayer games night is playable with visible actions and a readable television', async ({ browser, page, baseURL }) => {
  test.setTimeout(420_000);
  await resetIsolatedSession(page, baseURL!);
  const tv = await openIsolatedPage(browser, baseURL!, '/screen', VIEWPORTS.tv720);
  const host = await openIsolatedPage(browser, baseURL!, '/play', { width: 375, height: 548 });
  const ada = await openIsolatedPage(browser, baseURL!, '/play', VIEWPORTS.ipadLandscape);
  const bea = await openIsolatedPage(browser, baseURL!, '/play', VIEWPORTS.iphoneLarge);
  const players: Array<[Page, string]> = [
    [host.page, 'Harper'],
    [ada.page, 'Ada'],
    [bea.page, 'Bea'],
  ];
  const tvShot = async (name: string) => {
    await tv.page.waitForTimeout(600);
    await expectTvFits(tv.page);
    await shot(tv.page, `tv-${name}`);
  };

  await tvShot('01-welcome');
  await joinPlayer(host.page, 'Harper');
  await tvShot('02-choose-a-game');
  await joinPlayer(ada.page, 'Ada');
  await joinPlayer(bea.page, 'Bea');
  await shot(ada.page, 'multi-guest-waiting');

  // Shake It!
  await button(host.page, 'Shake It!').click();
  await tvShot('03-shake-info');
  await tapPrimary(host.page, 'Customise Settings');
  await host.page.getByLabel('Question quantity').fill('1');
  await expectInViewport(button(host.page, 'Continue to Lobby'));
  await tvShot('04-shake-config');
  await button(host.page, 'Continue to Lobby').click();
  await expectInViewport(button(host.page, 'Start Shake It!'));
  await shot(host.page, 'multi-shake-lobby-host');
  await tvShot('05-shake-lobby');
  await button(host.page, 'Start Shake It!').dblclick();
  await tapPrimary(ada.page, 'Buzz', 'multi-shake-buzz-ipad');
  await tvShot('06-shake-question');
  await expect(ada.page.locator('button.answer').first()).toBeVisible();
  for (const choice of await ada.page.locator('button.answer').all()) await expectInViewport(choice);
  await answerCurrentQuestion(ada.page, baseURL!, true);
  await tvShot('07-shake-reveal');
  await expectInViewport(button(host.page, 'Rematch'));
  await shot(host.page, 'multi-shake-results-host');
  await tvShot('08-shake-winner');
  await button(host.page, 'Return to Menu').click();

  // Word Mischief, competitive, manual progression.
  await button(host.page, 'Word Mischief').click();
  await button(host.page, 'Customise Settings').click();
  await host.page.getByLabel('Number of rounds').fill('1');
  await host.page.getByLabel('Writing time').fill('150');
  await button(host.page, 'Continue to Lobby').click();
  await expectInViewport(button(host.page, 'Start Word Mischief'));
  await shot(host.page, 'multi-wm-lobby-host');
  await tvShot('09-wm-lobby');
  await button(host.page, 'Start Word Mischief').click();
  for (const [index, [phone, name]] of players.entries()) {
    await expectInViewport(button(phone, 'Submit Message'), { enabled: false });
    await composeSentence(phone, baseURL!, name, index);
    await expectInViewport(button(phone, 'Submit Message'));
    await shot(phone, `multi-wm-builder-${name.toLowerCase()}`);
    if (index === 1) await tvShot('10-wm-writing');
    await button(phone, 'Submit Message').click();
  }

  const next = button(host.page, 'Next message');
  await expectInViewport(next);
  await shot(host.page, 'multi-wm-next-message-host');
  await tvShot('11-wm-reveal');
  await next.click();
  await expect(tv.page.getByText('Anonymous message 2 of 3')).toBeVisible();
  await expectInViewport(next);
  await next.click();
  await tapPrimary(host.page, 'Start voting');
  for (const [index, [phone]] of players.entries()) {
    await expect(phone.locator('.vote').first()).toBeVisible({ timeout: 30_000 });
    await expectInViewport(button(phone, 'Choose a message to vote'), { enabled: false });
    await phone.locator('.vote').first().click();
    await expectInViewport(button(phone, 'Cast Vote'));
    if (index === 0) {
      await shot(phone, 'multi-wm-vote-host');
      await tvShot('12-wm-voting');
    }
    await button(phone, 'Cast Vote').click();
  }
  await expect(tv.page.getByText('Authors and scores')).toBeVisible({ timeout: 30_000 });
  await tvShot('13-wm-authors');
  await playThroughPresentation(host.page, 'multi');
  await expectInViewport(button(host.page, 'Rematch'));
  await expectInViewport(button(host.page, 'Return to Menu'));
  await shot(host.page, 'multi-wm-results-host');
  await shot(bea.page, 'multi-wm-results-guest');
  await tvShot('14-wm-winner');
  await button(host.page, 'Rematch').click();
  await expectInViewport(button(host.page, 'Submit Message'), { enabled: false });

  // Host controls, reconnect and hosting transfer still work.
  await button(host.page, 'Host').click();
  await expectInViewport(button(host.page, 'Pause'));
  await shot(host.page, 'multi-host-controls');
  await button(host.page, 'Pause').click();
  await expect(tv.page.getByText('Paused')).toBeVisible();
  await button(host.page, 'Resume').click();
  await button(host.page, 'Make Ada host').click();
  await button(host.page, 'Transfer hosting').click();
  await expect(button(ada.page, 'Host')).toBeVisible();
  await ada.page.reload();
  await expect(button(ada.page, 'Host')).toBeVisible({ timeout: 15_000 });
  await expectInViewport(button(ada.page, 'Submit Message'), { enabled: false });
  await closeIsolated([tv, host, ada, bea]);
});

test('twelve players still fit the television lobby', async ({ browser, page, baseURL }) => {
  test.setTimeout(240_000);
  await resetIsolatedSession(page, baseURL!);
  const tv = await openIsolatedPage(browser, baseURL!, '/screen', VIEWPORTS.tv720);
  const phones = [];
  for (let index = 0; index < 12; index += 1) {
    const phone = await openIsolatedPage(browser, baseURL!, '/play', VIEWPORTS.iphoneSmall);
    await joinPlayer(phone.page, index === 0 ? 'Harper' : `Player ${index}`);
    phones.push(phone);
  }
  const host = phones[0]!.page;
  await button(host, 'Word Mischief').click();
  await button(host, 'Play Now').click();
  await expectInViewport(button(host, 'Start Word Mischief'));
  await shot(host, 'twelve-lobby-host');
  await expectTvFits(tv.page);
  await shot(tv.page, 'tv-15-twelve-player-lobby');
  await closeIsolated([tv, ...phones]);
});

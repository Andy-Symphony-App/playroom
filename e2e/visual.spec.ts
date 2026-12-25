import { expect, test } from '@playwright/test';
import { closeIsolated, openIsolatedPage, VIEWPORTS } from './framework/contexts';
import { joinPlayer, openGameList, resetIsolatedSession, returnToMenu } from './framework/session';
import { configureShakeIt, waitForBuzzers } from './framework/shake-it';
import { configureWordMischief, skipMischiefIntros } from './framework/word-mischief';

test.use({ actionTimeout: 15_000 });

function joiningScreenshotOptions(page: import('@playwright/test').Page) {
  return { fullPage: true, mask: [page.getByAltText('Scan to join Playroom')], maskColor: '#f4efe4' };
}

function gameplayScreenshotOptions(page: import('@playwright/test').Page, showPrompt = false) {
  return {
    fullPage: true,
    mask: [
      page.locator('.timer-readout'),
      page.locator('.timer'),
      page.locator('.timer-badge'),
      ...(showPrompt ? [] : [page.locator('.prompt')]),
      page.locator('.choices'),
      page.locator('button.answer'),
      page.locator('.answers'),
      page.locator('.bank'),
      page.locator('.message'),
    ],
  };
}

const captureViewports = [
  ['iphone-small', VIEWPORTS.iphoneSmall],
  ['iphone', VIEWPORTS.iphone],
  ['iphone-large', VIEWPORTS.iphoneLarge],
  ['ipad-portrait', VIEWPORTS.ipadPortrait],
  ['ipad-landscape', VIEWPORTS.ipadLandscape],
] as const;

test('television and player visual baselines', async ({ browser, page, baseURL }) => {
  test.setTimeout(360_000);
  await resetIsolatedSession(page, baseURL!);

  for (const [name, viewport] of [
    ['tv-720', VIEWPORTS.tv720],
    ['tv-1080', VIEWPORTS.tv1080],
    ['tv-4k', VIEWPORTS.tv4k],
  ] as const) {
    const screen = await openIsolatedPage(browser, baseURL!, '/screen', viewport);
    await expect(screen.page.getByRole('heading', { name: 'Playroom' })).toBeVisible();
    await expect(screen.page).toHaveScreenshot(`${name}-welcome.png`, joiningScreenshotOptions(screen.page));
    await screen.context.close();
  }

  for (const [name, viewport] of captureViewports) {
    const player = await openIsolatedPage(browser, baseURL!, '/play', viewport);
    await expect(player.page.getByRole('heading', { name: 'Join the room' })).toBeVisible({ timeout: 30000 });
    await expect(player.page.getByRole('button', { name: 'Join', exact: true })).toBeVisible();
    await expect(player.page).toHaveScreenshot(`${name}-join.png`, { fullPage: true });
    await player.context.close();
  }

  const screen = await openIsolatedPage(browser, baseURL!, '/screen', VIEWPORTS.tv1080);
  const host = await openIsolatedPage(browser, baseURL!, '/play', VIEWPORTS.iphone);
  await joinPlayer(host.page, 'Riley');
  await expect(host.page.getByRole('heading', { name: 'Choose a game' })).toBeVisible();
  await host.page.locator('[data-game="shake-it"]').click();
  await expect(host.page.getByRole('button', { name: 'Play Now' })).toBeVisible({ timeout: 15000 });
  await host.page.getByRole('button', { name: 'All games' }).click();
  await expect(screen.page.getByRole('heading', { name: 'Choose a Game' })).toBeVisible({ timeout: 15000 });
  await expect(screen.page.locator('.host-banner')).toBeHidden();
  await expect.poll(async () => {
    const categories = await screen.page.locator('.categories').boundingBox();
    const qr = await screen.page.locator('.join-strip').boundingBox();
    return categories && qr ? categories.y + categories.height <= qr.y : false;
  }).toBe(true);
  await expect(screen.page).toHaveScreenshot('tv-1080-main-menu.png', joiningScreenshotOptions(screen.page));

  await configureShakeIt(host.page, { questions: 1, buzzers: 20, answers: 20, difficulty: 'easy', category: 'UK Geography', format: 'multiple' });
  await waitForBuzzers(host.page);
  await expect(screen.page.getByText('UK Geography · easy')).toBeVisible();
  await expect(screen.page).toHaveScreenshot('tv-1080-shake-buzzers.png', gameplayScreenshotOptions(screen.page));
  await expect(host.page).toHaveScreenshot('iphone-shake-buzzer.png', gameplayScreenshotOptions(host.page));
  await host.page.getByRole('button', { name: 'Buzz' }).click();
  await expect(host.page.getByRole('heading', { name: 'Your answer' })).toBeVisible();
  await expect(host.page.locator('button.answer').first()).toBeVisible();
  await expect(host.page).toHaveScreenshot('iphone-shake-answers.png', gameplayScreenshotOptions(host.page));
  await host.page.getByRole('button', { name: 'Host', exact: true }).click();
  await expect(host.page.getByRole('heading', { name: 'Host controls' })).toBeVisible();
  await expect(host.page).toHaveScreenshot('iphone-shake-host-controls.png', gameplayScreenshotOptions(host.page));
  await host.page.getByRole('button', { name: 'Pause' }).click();
  await expect(screen.page.getByText('Paused')).toBeVisible();
  await expect(screen.page.getByText('UK Geography · easy')).toBeVisible();
  await expect(screen.page).toHaveScreenshot('tv-1080-shake-paused.png', gameplayScreenshotOptions(screen.page));
  await expect(host.page).toHaveScreenshot('iphone-shake-paused.png', gameplayScreenshotOptions(host.page));
  await host.page.getByRole('button', { name: 'End game' }).click();
  await host.page.getByRole('button', { name: 'End game' }).last().click();
  await returnToMenu(host.page, screen.page);

  await configureWordMischief(host.page, { rounds: 1, writing: 20, progression: 'manual' });
  await skipMischiefIntros(host.page);
  // A mask hides text but not the layout shifts from a different number of wrapped lines.
  // Keep the real prompt in usability tests; the visual baseline compares a fixed headline.
  const prompt = 'Write a formal complaint from a dog who has been banned from the sofa.';
  await Promise.all([screen.page, host.page].map((current) =>
    current.locator('.prompt').evaluate((element, value) => { element.textContent = value; }, prompt),
  ));
  await expect(screen.page).toHaveScreenshot('tv-1080-mischief-writing.png', gameplayScreenshotOptions(screen.page, true));
  await expect(host.page).toHaveScreenshot('iphone-mischief-builder.png', gameplayScreenshotOptions(host.page, true));
  await closeIsolated([screen, host]);
  await resetIsolatedSession(page, baseURL!);

  const extras = [];
  const twelveScreen = await openIsolatedPage(browser, baseURL!, '/screen', VIEWPORTS.tv1080);
  for (let index = 0; index < 12; index += 1) {
    const player = await openIsolatedPage(browser, baseURL!, '/play', VIEWPORTS.iphone);
    await joinPlayer(player.page, index === 0 ? 'Host' : `P${index}`);
    extras.push(player);
  }
  await openGameList(extras[0]!.page);
  await extras[0]!.page.getByRole('button', { name: 'Shake It!', exact: true }).click();
  await extras[0]!.page.getByRole('button', { name: 'Play Now' }).click();
  await expect(twelveScreen.page.getByText('P11')).toBeVisible();
  await expect(twelveScreen.page).toHaveScreenshot('tv-1080-twelve-player-lobby.png', joiningScreenshotOptions(twelveScreen.page));
  await closeIsolated([twelveScreen, ...extras]);
});

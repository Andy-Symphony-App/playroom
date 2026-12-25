import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const base = 'http://127.0.0.1:7420';
const out = path.resolve('playtest-output/phase5-word-mischief-2026-12-24');
mkdirSync(out, { recursive: true });

async function shot(page, name) {
  await page.screenshot({ path: path.join(out, `${name}.png`), fullPage: true });
}

async function reset(page) {
  await page.goto(`${base}/operator/players`);
  await page.getByRole('button', { name: 'Reset session' }).click();
  await page.getByRole('button', { name: 'Reset session' }).last().click();
  await page.getByRole('heading', { name: 'Players' }).waitFor();
}

async function configure(host) {
  await host.getByRole('button', { name: 'Main menu' }).click();
  await host.getByRole('button', { name: 'Party' }).click();
  await host.getByRole('button', { name: 'Word Mischief' }).click();
  await host.getByRole('button', { name: 'Configure' }).click();
  await host.getByLabel('Number of rounds').fill('1');
  await host.getByLabel('Writing time').fill('20');
  await host.getByText('Advanced settings').click();
  await host.getByLabel('Presentation progression').selectOption('automatic');
  await host.getByRole('button', { name: 'Save configuration' }).click();
  await host.getByRole('button', { name: 'Open lobby preview' }).click();
}

async function skipToWriting(host) {
  await host.getByRole('button', { name: 'Host', exact: true }).waitFor();
  await host.getByRole('button', { name: 'Host', exact: true }).click();
  for (let index = 0; index < 5; index += 1) {
    if (await host.getByRole('button', { name: 'Submit message' }).isVisible()) {
      break;
    }
    await host.getByRole('button', { name: 'Skip round' }).click();
    await host.waitForTimeout(250);
  }
  await host.getByRole('button', { name: 'Close' }).click();
  await host.getByRole('button', { name: 'Submit message' }).waitFor({ timeout: 15000 });
}

const browser = await chromium.launch();
const operator = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await reset(operator);

const tv1080 = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const iphone = await browser.newPage({ viewport: { width: 390, height: 844 } });
const ipad = await browser.newPage({ viewport: { width: 834, height: 1194 } });
const ipadLand = await browser.newPage({ viewport: { width: 1194, height: 834 } });
await tv1080.goto(`${base}/screen`);
await iphone.goto(`${base}/play`);
await shot(tv1080, 'tv-1080-welcome');
await shot(iphone, 'iphone-join');

await iphone.getByPlaceholder('Display name').fill('Riley');
await iphone.getByRole('button', { name: 'Join session' }).click();
await iphone.getByText('You are the host').waitFor();
await configure(iphone);
await tv1080.getByText('Solo lobby').waitFor();
await shot(tv1080, 'tv-1080-solo-lobby');
await shot(iphone, 'iphone-solo-lobby');

await iphone.getByRole('button', { name: 'Start Word Mischief' }).click();
await tv1080.getByText('Private words. Ridiculous prompts. Anonymous reveals.').waitFor({ timeout: 8000 });
await shot(tv1080, 'tv-1080-intro');
await skipToWriting(iphone);
await shot(tv1080, 'tv-1080-writing');
await shot(iphone, 'iphone-word-builder');
await ipad.goto(`${base}/play`);
await ipad.getByPlaceholder('Display name').waitFor();
await ipadLand.goto(`${base}/play`);
await shot(ipad, 'ipad-join');
await iphone.locator('.bank .tile').nth(0).click();
await iphone.locator('.bank .tile').nth(1).click();
await shot(iphone, 'iphone-draft');
await iphone.getByRole('button', { name: 'Submit message' }).click();
await tv1080.getByText('Anonymous message').waitFor({ timeout: 15000 });
await shot(tv1080, 'tv-1080-anonymous-reveal');
await tv1080.getByText('Messages complete').waitFor({ timeout: 45000 });
await shot(tv1080, 'tv-1080-solo-results');
await shot(iphone, 'iphone-solo-results');

await reset(operator);
await iphone.goto(`${base}/play`);
await iphone.getByPlaceholder('Display name').fill('Host');
await iphone.getByRole('button', { name: 'Join session' }).click();
await iphone.getByText('You are the host').waitFor();
const player = await browser.newPage({ viewport: { width: 390, height: 844 } });
await player.goto(`${base}/play`);
await player.getByPlaceholder('Display name').fill('Ada');
await player.getByRole('button', { name: 'Join session' }).click();
const third = await browser.newPage({ viewport: { width: 1194, height: 834 } });
await third.goto(`${base}/play`);
await third.getByPlaceholder('Display name').fill('Bea');
await third.getByRole('button', { name: 'Join session' }).click();
await configure(iphone);
await tv1080.getByText('Multiplayer lobby').waitFor();
await shot(tv1080, 'tv-1080-competitive-lobby');
await iphone.getByRole('button', { name: 'Start Word Mischief' }).click();
await skipToWriting(iphone);
await player.getByRole('button', { name: 'Submit message' }).waitFor({ timeout: 15000 });
await third.getByRole('button', { name: 'Submit message' }).waitFor({ timeout: 15000 });
await shot(third, 'ipad-word-builder');
await ipadLand.goto(`${base}/play`);
await shot(ipadLand, 'ipad-landscape-join');
await shot(third, 'ipad-competitive-wait');
for (const page of [iphone, player, third]) {
  await page.locator('.bank .tile').first().click();
  await page.getByRole('button', { name: 'Submit message' }).click();
}
await tv1080.getByText('Anonymous message').waitFor({ timeout: 15000 });
await shot(tv1080, 'tv-1080-competitive-reveal');
await tv1080.getByText('Choose a favourite').waitFor({ timeout: 30000 });
await shot(tv1080, 'tv-1080-voting');
await shot(player, 'iphone-voting');
for (const page of [iphone, player, third]) {
  await page.locator('.vote').first().click();
}
await tv1080.getByText('Authors and scores').waitFor({ timeout: 20000 });
await shot(tv1080, 'tv-1080-authors');
await tv1080.getByText('Winner').waitFor({ timeout: 25000 });
await shot(tv1080, 'tv-1080-winner');
await shot(iphone, 'iphone-competitive-results');
await third.getByRole('heading', { name: 'Game over' }).waitFor({ timeout: 15000 });
await shot(third, 'ipad-competitive-results');

await browser.close();

import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const base = 'http://127.0.0.1:7420';
const out = path.resolve('playtest-output/phase4-2026-12-24');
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
  await host.getByRole('button', { name: 'Quiz' }).click();
  await host.getByRole('button', { name: 'Shake It!' }).click();
  await host.getByRole('button', { name: 'Configure' }).click();
  await host.getByLabel('Question quantity').fill('1');
  await host.getByText('Advanced settings').click();
  await host.getByLabel('Question introduction duration').fill('1');
  await host.getByLabel('Buzzer window duration').fill('8');
  await host.getByLabel('Answer duration').fill('8');
  await host.getByRole('button', { name: 'Save configuration' }).click();
  await host.getByRole('button', { name: 'Open lobby preview' }).click();
}

const browser = await chromium.launch();
const operator = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await reset(operator);

const tv720 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const tv1080 = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const tv4k = await browser.newPage({ viewport: { width: 3840, height: 2160 } });
await tv720.goto(`${base}/screen`);
await tv1080.goto(`${base}/screen`);
await tv4k.goto(`${base}/screen`);
await shot(tv720, 'tv-720-welcome');
await shot(tv1080, 'tv-1080-welcome');
await shot(tv4k, 'tv-4k-welcome');

const host = await browser.newPage({ viewport: { width: 390, height: 844 } });
await host.goto(`${base}/play`);
await shot(host, 'iphone-join');
await host.getByPlaceholder('Display name').fill('Riley');
await host.getByRole('button', { name: 'Join session' }).click();
await host.getByText('You are the host').waitFor();
await configure(host);
await tv1080.getByText('Solo lobby').waitFor();
await shot(tv1080, 'tv-1080-solo-lobby');
await shot(host, 'iphone-solo-lobby');

await host.getByRole('button', { name: 'Start Shake It!' }).click();
await tv1080.getByText('Shake It!').waitFor({ timeout: 8000 });
await shot(tv1080, 'tv-1080-intro');
await tv1080.getByText('How to play').waitFor({ timeout: 8000 });
await shot(tv1080, 'tv-1080-howto');
await tv1080.getByText('Get ready').waitFor({ timeout: 8000 });
await shot(tv1080, 'tv-1080-countdown');
await shot(tv720, 'tv-720-countdown');
await shot(tv4k, 'tv-4k-countdown');
await host.getByRole('button', { name: 'Buzz' }).waitFor({ timeout: 15000 });
await shot(tv1080, 'tv-1080-buzzers');
await shot(host, 'iphone-buzzer');
await host.getByRole('button', { name: 'Buzz' }).click();
await host.getByRole('heading', { name: 'Your answer' }).waitFor();
await shot(host, 'iphone-answer');
await shot(tv1080, 'tv-1080-answering');
await host.locator('.answer').first().click();
await tv1080.getByText('Solo performance').waitFor({ timeout: 20000 });
await shot(tv1080, 'tv-1080-solo-performance');
await shot(tv4k, 'tv-4k-solo-performance');
await shot(host, 'iphone-solo-performance');

const ipad = await browser.newPage({ viewport: { width: 834, height: 1194 } });
await ipad.goto(`${base}/play`);
await shot(ipad, 'ipad-rejoin-or-wait');

await shot(host, 'iphone-solo-rematch-ready');
await host.getByRole('button', { name: 'Rematch' }).click();
await host.getByRole('button', { name: 'Buzz' }).waitFor({ timeout: 15000 });
await shot(host, 'iphone-rematch-buzzer');

await reset(operator);
await host.goto(`${base}/play`);
await host.getByPlaceholder('Display name').fill('Host');
await host.getByRole('button', { name: 'Join session' }).click();
await host.getByText('You are the host').waitFor();
const player = await browser.newPage({ viewport: { width: 390, height: 844 } });
await player.goto(`${base}/play`);
await player.getByPlaceholder('Display name').fill('Ada');
await player.getByRole('button', { name: 'Join session' }).click();
await player.getByRole('heading', { name: 'Ada', exact: true }).waitFor();
await configure(host);
await tv1080.getByText('Multiplayer lobby').waitFor();
await shot(tv1080, 'tv-1080-multiplayer-lobby');
await host.getByRole('button', { name: 'Start Shake It!' }).click();
await player.getByRole('button', { name: 'Buzz' }).waitFor({ timeout: 15000 });
await shot(tv1080, 'tv-1080-multiplayer-buzzers');
await player.getByRole('button', { name: 'Buzz' }).click();
await player.locator('.answer').first().click();
await tv1080.getByText('Winner').waitFor({ timeout: 20000 });
await shot(tv1080, 'tv-1080-winner');
await shot(tv720, 'tv-720-winner');
await shot(player, 'iphone-multiplayer-result');

await browser.close();

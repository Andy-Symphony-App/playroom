import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import { inspectTestServer } from './inspect';

const SHOT_DIR = process.env.PLAYROOM_SHOTS ?? path.join('test-results', 'usability-shots');

/** Viewport-only screenshot: what the person actually sees, never a full-page capture. */
export async function shot(page: Page, name: string): Promise<void> {
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SHOT_DIR, `${name}.png`) });
}

/**
 * Asserts a control is usable as the page stands. Playwright scrolls before it clicks,
 * so call this first: nothing here scrolls.
 */
export async function expectInViewport(target: Locator, options: { enabled?: boolean } = {}): Promise<void> {
  await expect(target).toBeVisible({ timeout: 30_000 });
  if (options.enabled !== false) {
    await expect(target).toBeEnabled();
  }
  await expect
    .poll(async () =>
      target.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        const view = window.visualViewport;
        const width = view?.width ?? window.innerWidth;
        const height = view?.height ?? window.innerHeight;
        const problems: string[] = [];
        if (rect.top < -0.5 || rect.left < -0.5 || rect.bottom > height + 0.5 || rect.right > width + 0.5) {
          problems.push(`outside viewport ${Math.round(rect.top)}-${Math.round(rect.bottom)} of ${Math.round(height)}`);
        }
        if (rect.height < 40) problems.push(`only ${Math.round(rect.height)}px tall`);
        const midX = rect.left + rect.width / 2;
        const midY = rect.top + rect.height / 2;
        const inset = Math.min(rect.height / 2, rect.width / 2);
        for (const [x, y] of [
          [midX, midY],
          [midX, rect.top + 4],
          [midX, rect.bottom - 4],
          [rect.left + inset, midY],
          [rect.right - inset, midY],
        ] as Array<[number, number]>) {
          const hit = document.elementFromPoint(x, y);
          if (!hit || (hit !== element && !element.contains(hit))) {
            problems.push('covered by another element');
            break;
          }
        }
        if (window.scrollY !== 0) problems.push('page is scrolled');
        return problems.join(', ');
      }),
    )
    .toBe('');
}

/** Checks, taps, and optionally records the screen before the tap. */
export async function tapPrimary(page: Page, name: string | RegExp, screenshot?: string): Promise<void> {
  const button = page.getByRole('button', { name, exact: typeof name === 'string' });
  await expectInViewport(button);
  if (screenshot) await shot(page, screenshot);
  await button.click();
}

/** Nothing on the television may be clipped or pushed off screen. */
export async function expectTvFits(screen: Page): Promise<void> {
  await expect
    .poll(async () =>
      screen.evaluate(() => {
        const selector =
          '.tv h1, .choices article, .scores article, .join-hero, .join-strip, .stack article, .progress article, ' +
          '.tv .artwork, .settings article, .lobby-players article, .start-line, .categories article, .game-card, .message-card, .step, .performance dl';
        return [...document.querySelectorAll(selector)]
          .filter((element) => {
            const rect = element.getBoundingClientRect();
            return rect.width > 0 && (rect.top < -2 || rect.left < -2 || rect.bottom > innerHeight + 2 || rect.right > innerWidth + 2);
          })
          .map((element) => `${element.tagName}.${element.className}`)
          .join(' | ');
      }),
    )
    .toBe('');
}

const PATTERNS = [
  ['the', 'noun', 'was', 'adjective', '!'],
  ['I', 'was', 'adjective', 'because', 'the', 'noun', 'was', 'adjective', '.'],
  ['my', 'noun', 'is', 'adverb', 'adjective', '.'],
];

/** Builds a readable sentence from whatever private words this player was dealt. */
export async function composeSentence(page: Page, baseURL: string, displayName: string, pattern = 0): Promise<void> {
  const inspect = await inspectTestServer(baseURL);
  const tiles = (inspect.players.find((player) => player.displayName === displayName)?.view?.tiles ?? []) as Array<{
    id: string;
    value: string;
    category?: string;
  }>;
  const used = new Set<string>();
  for (const part of PATTERNS[pattern % PATTERNS.length]!) {
    let value = part;
    if (part === 'noun' || part === 'adjective' || part === 'adverb') {
      const tile = tiles.find((entry) => entry.category === part && !used.has(entry.id));
      if (!tile && part === 'adverb') continue;
      if (!tile) throw new Error(`The word bank needs a usable ${part} to compose a sample message.`);
      used.add(tile.id);
      value = tile.value;
    }
    const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    await page.locator('.bank .cutout').filter({ hasText: new RegExp(`^\\s*${escaped}\\s*$`) }).first().click();
  }
}

export function messageTiles(page: Page): Locator {
  return page.locator('.message .cutout');
}

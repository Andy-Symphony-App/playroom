import type { Browser, BrowserContext, Page } from '@playwright/test';

export interface ViewportSize {
  width: number;
  height: number;
}

export const VIEWPORTS = {
  iphoneSmall: { width: 375, height: 667 },
  iphone: { width: 390, height: 844 },
  iphoneLarge: { width: 430, height: 932 },
  ipadPortrait: { width: 834, height: 1194 },
  ipadLandscape: { width: 1194, height: 834 },
  tv720: { width: 1280, height: 720 },
  tv1080: { width: 1920, height: 1080 },
  tv4k: { width: 3840, height: 2160 },
  operator: { width: 1440, height: 900 },
} as const;

export interface IsolatedPage {
  context: BrowserContext;
  page: Page;
}

export async function openIsolatedPage(
  browser: Browser,
  baseURL: string,
  path: string,
  viewport: ViewportSize,
): Promise<IsolatedPage> {
  const context = await browser.newContext({
    viewport,
    reducedMotion: 'reduce',
    baseURL,
  });
  const page = await context.newPage();
  await page.goto(path);
  return { context, page };
}

export async function closeIsolated(pages: IsolatedPage[]): Promise<void> {
  for (const entry of pages) {
    await entry.context.close();
  }
}

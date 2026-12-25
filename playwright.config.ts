import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PLAYROOM_TEST_PORT ?? 4177);
const dbPath = process.env.PLAYROOM_DB_PATH ?? path.join(os.tmpdir(), `playroom-e2e-${process.pid}.sqlite`);
const backupDir = path.join(os.tmpdir(), `playroom-e2e-backups-${process.pid}`);
// The optional deployment smoke reads the built bundle, but still uses isolated data and port.
const useBuiltBundle = process.env.PLAYROOM_TEST_USE_PRODUCTION_BUNDLE === '1';
const webDist = useBuiltBundle
  ? fileURLToPath(new URL('./apps/web/dist', import.meta.url))
  : path.join(os.tmpdir(), `playroom-e2e-web-${port}`);
if (!Number.isInteger(port) || port < 1 || port > 65535 || port === 7420) {
  throw new Error('Playwright needs a valid isolated port other than 7420.');
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: {
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.02,
      animations: 'disabled',
    },
  },
  snapshotPathTemplate: '{testDir}/visual-baselines/{projectName}/{arg}{ext}',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: useBuiltBundle
      ? 'pnpm start'
      : 'pnpm typecheck && pnpm --filter @playroom/web exec vite build --outDir "$PLAYROOM_WEB_DIST" --emptyOutDir && pnpm start',
    env: {
      PLAYROOM_WEB_DIST: webDist,
      PLAYROOM_TEST: '1',
      PLAYROOM_PORT: String(port),
      PLAYROOM_PUBLIC_PORT: String(port),
      PLAYROOM_ADVERTISED_URL: `http://127.0.0.1:${port}`,
      PLAYROOM_DB_PATH: dbPath,
      PLAYROOM_BACKUP_DIR: backupDir,
      PLAYROOM_ENABLE_SIMULATION: '1',
    },
    url: `http://127.0.0.1:${port}/api/health`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
  projects: [
    {
      name: 'tv-1080p',
      testMatch: /(tv|game|network|operator|join|word-mischief|word-mischief-builder|shake-it|beyond-belief|lost-in-doodle|games-night|resilience|test-lab|usability)\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } },
    },
    {
      name: 'iphone',
      testMatch: /mobile\.spec\.ts/,
      use: { ...devices['iPhone 14'], browserName: 'chromium' },
    },
    {
      name: 'ipad',
      testMatch: /mobile\.spec\.ts/,
      use: { ...devices['iPad Pro 11'], browserName: 'chromium' },
    },
    {
      name: 'visual',
      testMatch: /(visual|beyond-belief-visual|lost-in-doodle-visual)\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } },
    },
  ],
});

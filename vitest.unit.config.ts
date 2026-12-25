import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'unit',
    include: [
      'packages/**/*.test.ts',
      'games/**/*.test.ts',
      'apps/server/src/**/*.unit.test.ts',
      'apps/web/src/**/*.test.ts',
    ],
    environment: 'node',
  },
});

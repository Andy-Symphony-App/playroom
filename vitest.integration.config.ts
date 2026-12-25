import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'integration',
    include: ['apps/server/src/**/*.integration.test.ts'],
    environment: 'node',
    testTimeout: 40000,
    hookTimeout: 20000,
  },
});

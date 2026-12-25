import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { assertIsolatedTestConfig, loadConfig, productionDatabasePath } from './config.js';

describe('test isolation', () => {
  it('refuses production port and database when test mode is on', () => {
    const config = loadConfig({
      PLAYROOM_TEST: '1',
      PLAYROOM_PORT: '7420',
      PLAYROOM_PUBLIC_PORT: '7420',
      PLAYROOM_DB_PATH: ':memory:',
    });
    expect(() => assertIsolatedTestConfig(config)).toThrow(/7420/);

    const productionDb = loadConfig({
      PLAYROOM_TEST: '1',
      PLAYROOM_PORT: '4177',
      PLAYROOM_PUBLIC_PORT: '4177',
      PLAYROOM_DB_PATH: productionDatabasePath(),
    });
    expect(() => assertIsolatedTestConfig(productionDb)).toThrow(/production household database/);
  });

  it('allows an isolated temporary database on a test port', () => {
    const config = loadConfig({
      PLAYROOM_TEST: '1',
      PLAYROOM_PORT: '4177',
      PLAYROOM_PUBLIC_PORT: '4177',
      PLAYROOM_DB_PATH: path.join('/tmp', 'playroom-test.sqlite'),
    });
    expect(() => assertIsolatedTestConfig(config)).not.toThrow();
  });
});

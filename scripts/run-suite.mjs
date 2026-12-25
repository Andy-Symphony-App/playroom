import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const suite = process.argv[2] ?? 'all';
const started = Date.now();
const reportDir = path.resolve('test-reports');
mkdirSync(reportDir, { recursive: true });

const commands = {
  quick: [
    ['pnpm', ['test:unit']],
    ['pnpm', ['test:integration']],
  ],
  'shake-it': [
    ['pnpm', ['exec', 'vitest', 'run', '--config', 'vitest.unit.config.ts', 'games/shake-it']],
    ['pnpm', ['exec', 'vitest', 'run', '--config', 'vitest.integration.config.ts', 'apps/server/src/game.integration.test.ts']],
    ['pnpm', ['exec', 'playwright', 'test', 'e2e/game.spec.ts', 'e2e/shake-it.spec.ts']],
  ],
  'word-mischief': [
    ['pnpm', ['exec', 'vitest', 'run', '--config', 'vitest.unit.config.ts', 'games/word-mischief']],
    ['pnpm', ['exec', 'vitest', 'run', '--config', 'vitest.integration.config.ts', 'apps/server/src/word-mischief.integration.test.ts']],
    ['pnpm', ['exec', 'playwright', 'test', 'e2e/word-mischief.spec.ts']],
  ],
  'lost-in-doodle': [
    ['pnpm', ['exec', 'vitest', 'run', '--config', 'vitest.unit.config.ts', 'games/lost-in-doodle', 'packages/drawing']],
    ['pnpm', ['exec', 'vitest', 'run', '--config', 'vitest.integration.config.ts', 'apps/server/src/lost-in-doodle.integration.test.ts']],
    ['pnpm', ['exec', 'playwright', 'test', 'e2e/lost-in-doodle.spec.ts']],
  ],
  'beyond-belief': [
    ['pnpm', ['exec', 'vitest', 'run', '--config', 'vitest.unit.config.ts', 'games/beyond-belief']],
    ['pnpm', ['exec', 'vitest', 'run', '--config', 'vitest.integration.config.ts', 'apps/server/src/beyond-belief.integration.test.ts']],
    ['pnpm', ['exec', 'playwright', 'test', 'e2e/beyond-belief.spec.ts', 'e2e/beyond-belief-visual.spec.ts']],
  ],
  'games-night': [['pnpm', ['exec', 'playwright', 'test', 'e2e/games-night.spec.ts']]],
  visual: [['pnpm', ['exec', 'playwright', 'test', '--project=visual']]],
  'visual-update': [['pnpm', ['exec', 'playwright', 'test', '--project=visual', '--update-snapshots']]],
  network: [
    ['pnpm', ['exec', 'vitest', 'run', '--config', 'vitest.integration.config.ts', 'apps/server/src/network.integration.test.ts', 'apps/server/src/qa.integration.test.ts']],
    ['pnpm', ['exec', 'playwright', 'test', 'e2e/network.spec.ts', 'e2e/resilience.spec.ts', 'e2e/join.spec.ts']],
  ],
  soak: [['pnpm', ['exec', 'vitest', 'run', '--config', 'vitest.integration.config.ts', 'apps/server/src/soak.integration.test.ts']]],
  all: [
    ['pnpm', ['lint']],
    ['pnpm', ['typecheck']],
    ['pnpm', ['test:unit']],
    ['pnpm', ['test:integration']],
    ['pnpm', ['test:e2e']],
    ['pnpm', ['test:visual']],
    ['pnpm', ['test:soak']],
    ['pnpm', ['build']],
  ],
};

if (suite === 'soak') {
  process.env.PLAYROOM_SOAK = '1';
}
if (suite === 'all') {
  process.env.PLAYROOM_SOAK = '1';
}

const selected = commands[suite];
if (!selected) {
  console.error(`Unknown suite: ${suite}`);
  process.exit(1);
}

const results = [];
let failed = false;
for (const [command, args] of selected) {
  const startedCommand = Date.now();
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    env: process.env,
    shell: false,
  });
  const entry = {
    command: [command, ...args].join(' '),
    status: result.status === 0 ? 'passed' : 'failed',
    durationMs: Date.now() - startedCommand,
    exitCode: result.status,
  };
  results.push(entry);
  if (result.status !== 0) {
    failed = true;
    break;
  }
}

const report = {
  suite,
  startedAt: new Date(started).toISOString(),
  durationMs: Date.now() - started,
  hostname: os.hostname(),
  node: process.version,
  productionPortUntouched: 7420,
  physicalHardware: 'unverified',
  results,
  reproduction: `pnpm test:${suite === 'visual-update' ? 'visual:update' : suite}`,
};

writeFileSync(path.join(reportDir, `${suite}.json`), JSON.stringify(report, null, 2));
writeFileSync(
  path.join(reportDir, `${suite}.md`),
  [
    `# Playroom ${suite} report`,
    '',
    `- Duration: ${report.durationMs} ms`,
    `- Physical hardware: unverified`,
    `- Production port 7420: not targeted`,
    '',
    ...results.map((entry) => `- ${entry.status}: \`${entry.command}\` (${entry.durationMs} ms)`),
    '',
    `Reproduce with \`${report.reproduction}\`.`,
    '',
  ].join('\n'),
);

process.exit(failed ? 1 : 0);

import { expect, type Page, type TestInfo } from '@playwright/test';
import {
  advanceBelief,
  beliefButton,
  beliefTest as test,
  configureBelief,
  expectBeliefStage,
  finishBeliefCase,
  latestBeliefView,
  openBeliefCase,
  openBeliefVoting,
  startBelief,
  submitBeliefVote,
} from './framework/beyond-belief';
import { VIEWPORTS } from './framework/contexts';
import { joinPlayer } from './framework/session';
import { expectInViewport } from './framework/usability';

async function capture(page: Page, info: TestInfo, name: string) {
  const file = info.outputPath(`${name}.png`);
  // Capture the real text and the visible viewport. Case selection is seeded by
  // the session, so these captures are evidence, not pixel baselines.
  await page.screenshot({ animations: 'disabled', fullPage: false, path: file });
  await info.attach(name, { path: file, contentType: 'image/png' });
}

for (const [device, viewport] of [
  ['iphone-small', VIEWPORTS.iphoneSmall],
  ['iphone-standard', VIEWPORTS.iphone],
  ['ipad-portrait', VIEWPORTS.ipadPortrait],
  ['ipad-landscape', VIEWPORTS.ipadLandscape],
] as const) {
  test(`Beyond Belief keeps controller actions above the fold on ${device}`, async ({ openClient }, info) => {
    const host = await openClient('/play', viewport);
    await joinPlayer(host.page, 'Harper');
    await configureBelief(host.page, {
      checkPrimary: true,
      beforeSettings: async () => await capture(host.page, info, `${device}-settings`),
    });
    await expectInViewport(beliefButton(host.page, 'Start Beyond Belief'));
    await capture(host.page, info, `${device}-lobby`);
    await startBelief(host.page, true);
    await openBeliefCase(host, { practice: true, checkPrimary: true });
    await openBeliefVoting(host, true, async (phase) => {
      if (phase === 'presentation') await capture(host.page, info, `${device}-presentation`);
    });

    const vote = beliefButton(host.page, 'Cast vote');
    await expectInViewport(vote, { enabled: false });
    await expect(vote).toBeDisabled();
    await submitBeliefVote(host, {
      checkPrimary: true,
      beforeCast: async () => await capture(host.page, info, `${device}-voting`),
    });
    await finishBeliefCase(host, true);
    await expectInViewport(beliefButton(host.page, 'Rematch'));
    await expectInViewport(beliefButton(host.page, 'Return to Menu'));
    await capture(host.page, info, `${device}-complete`);
  });
}

test('Beyond Belief fits the active story, ballot, evidence, and scores on 1080p and 4K', async ({ openClient }, info) => {
  test.setTimeout(120_000);
  const televisions = [
    { name: 'tv-1080p', client: await openClient('/screen', VIEWPORTS.tv1080) },
    { name: 'tv-4k', client: await openClient('/screen', VIEWPORTS.tv4k) },
  ];
  const players = [];
  for (const [name, viewport] of [
    ['Harper', VIEWPORTS.iphoneSmall], ['Ada', VIEWPORTS.iphone], ['Bea', VIEWPORTS.ipadPortrait], ['Cal', VIEWPORTS.ipadLandscape],
  ] as const) {
    const client = await openClient('/play', viewport);
    await joinPlayer(client.page, name);
    players.push(client);
  }
  const host = players[0]!;
  const captureStage = async (phase: string, heading: string) => {
    await Promise.all(televisions.map(async ({ name, client }) => {
      await expectBeliefStage(client, phase);
      const stage = client.page.getByRole('region', { name: 'Beyond Belief' });
      await expect(stage.getByRole('heading', { name: heading, exact: true })).toBeVisible();
      await capture(client.page, info, `${name}-${phase}`);
      // Keep capturing later stages if a size regression is found.
      await expect.configure({ soft: true }).poll(() => stage.evaluate((element) => {
        const overflow = [...element.querySelectorAll('.case-body, .hero')]
          .map((panel) => ({
            horizontal: panel.scrollWidth - panel.clientWidth,
            vertical: panel.scrollHeight - panel.clientHeight,
          }))
          .filter(({ horizontal, vertical }) => horizontal > 2 || vertical > 2);
        const clipped = [...element.querySelectorAll('h1, .paper, footer')]
          .some((child) => {
            const rect = child.getBoundingClientRect();
            return rect.top < -2 || rect.left < -2 || rect.bottom > innerHeight + 2 || rect.right > innerWidth + 2;
          });
        return { overflow, clipped };
      }), { message: `${name} ${phase} must fit without TV scrolling` }).toEqual({ overflow: [], clipped: false });
    }));
  };

  // The Voyager case has several sources and long titles, exercising evidence layout.
  await configureBelief(host.page, { category: 'space', difficulty: 'easy' });
  await startBelief(host.page);
  await openBeliefCase(host);
  await openBeliefVoting(host, false, async (phase) => {
    if (phase === 'presentation') await captureStage(phase, 'Give your account');
  });
  await captureStage('voting', 'Which story is true?');
  await Promise.all(players.map((client) => expect.poll(() => latestBeliefView(client)?.phase).toBe('voting')));
  const voters = players.filter((client) => latestBeliefView(client)?.belief?.canVote);
  expect(voters).toHaveLength(1);
  await submitBeliefVote(voters[0]!);
  await expectBeliefStage(host, 'truth');
  await captureStage('truth', 'What really happened');
  await advanceBelief(host, 'Show the evidence', 'evidence');
  await captureStage('evidence', 'On the record');
  await advanceBelief(host, 'Show round points', 'scoring');
  await advanceBelief(host, 'Show standings', 'leaderboard');
  await advanceBelief(host, 'Finish game', 'complete');
  await captureStage('complete', 'Case closed');
});

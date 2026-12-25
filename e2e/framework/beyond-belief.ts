import { expect, test as base, type Locator, type Page } from '@playwright/test';
import type { PlayerGameplayView, PublicGameplayState, PublicSessionState } from '../../packages/shared/src/types';
import { closeIsolated, type IsolatedPage, type ViewportSize } from './contexts';
import { openGameList, resetIsolatedSession } from './session';
import { expectInViewport } from './usability';

const GAME = 'beyond-belief';
export const beliefButton = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });

export interface BeliefClient extends IsolatedPage {
  publicFrames: PublicSessionState[];
  privateFrames: (PlayerGameplayView | null)[];
}

/**
 * Capture the real Socket.IO projections before navigation, including frames that the
 * UI ignores. Inspecting the DOM alone cannot detect secrets in an unused payload.
 */
export function trackBeliefClient(entry: IsolatedPage): BeliefClient {
  const client: BeliefClient = { ...entry, publicFrames: [], privateFrames: [] };
  entry.page.on('websocket', (socket) => {
    if (new URL(socket.url()).pathname !== '/socket.io/') return;
    socket.on('framereceived', ({ payload }) => {
      if (typeof payload !== 'string' || !payload.startsWith('42[')) return;
      const [event, state] = JSON.parse(payload.slice(2)) as [string, unknown];
      if (event === 'state:sync') client.publicFrames.push(state as PublicSessionState);
      if (event === 'game:private') client.privateFrames.push(state as PlayerGameplayView | null);
    });
  });
  return client;
}

export function latestBelief(client: BeliefClient): PublicGameplayState | undefined {
  const state = client.publicFrames.at(-1);
  return state?.gameplay?.gameId === GAME ? state.gameplay : undefined;
}

export function latestBeliefView(client: BeliefClient): PlayerGameplayView | undefined {
  const game = latestBelief(client);
  const view = client.privateFrames.at(-1);
  return view?.gameId === GAME && view.phase === game?.phase && view.questionId === game?.belief?.roundId
    ? view
    : undefined;
}

export async function expectBeliefStage(client: BeliefClient, phase: string): Promise<PublicGameplayState> {
  await expect.poll(() => latestBelief(client)?.phase, { message: `Beyond Belief stage on ${client.page.url()}` }).toBe(phase);
  return latestBelief(client)!;
}

export type OpenBeliefClient = (path: '/play' | '/screen' | '/operator/players', viewport: ViewportSize) => Promise<BeliefClient>;

export const beliefTest = base.extend<{ openClient: OpenBeliefClient }>({
  openClient: async ({ browser, page, baseURL }, use) => {
    if (!baseURL) throw new Error('Beyond Belief needs an isolated Playwright server.');
    await resetIsolatedSession(page, baseURL);
    const clients: BeliefClient[] = [];
    try {
      await use(async (path, viewport) => {
        const context = await browser.newContext({ baseURL, viewport, reducedMotion: 'reduce' });
        const client = trackBeliefClient({ context, page: await context.newPage() });
        clients.push(client);
        await client.page.goto(path);
        return client;
      });
    } finally {
      await closeIsolated(clients);
    }
  },
});

export async function configureBelief(
  host: Page,
  { rotation = 'quick', rounds = 1, category = 'any', difficulty = 'any', checkPrimary = false, beforeSettings }: {
    rotation?: 'quick' | 'balanced';
    rounds?: number;
    category?: string;
    difficulty?: 'any' | 'easy' | 'medium' | 'hard';
    checkPrimary?: boolean;
    beforeSettings?: () => Promise<void>;
  } = {},
): Promise<void> {
  await openGameList(host);
  await beliefButton(host, 'Beyond Belief').click();
  const customise = beliefButton(host, 'Customise Settings');
  if (checkPrimary) {
    await expectInViewport(beliefButton(host, 'Play Now'));
    await expectInViewport(customise);
  }
  await customise.click();
  const continueButton = beliefButton(host, 'Continue to Lobby');
  if (checkPrimary) await expectInViewport(continueButton);
  await beforeSettings?.();
  await host.getByRole('combobox', { name: /^Category\b/ }).selectOption(category);
  await host.getByRole('combobox', { name: /^Difficulty\b/ }).selectOption(difficulty);
  await host.getByRole('combobox', { name: /^Role rotation\b/ }).selectOption(rotation);
  if (rotation === 'quick') await host.getByRole('spinbutton', { name: /^(Quick or practice rounds|Number of rounds)\b/ }).fill(String(rounds));
  await host.getByRole('combobox', { name: /^Story progression\b/ }).selectOption('manual');
  const editableVotes = host.getByRole('combobox', { name: /^Allow changing a vote before lock\b/ });
  if (!(await editableVotes.isVisible())) await host.getByText('Advanced settings', { exact: true }).click();
  // With editing disabled, the last ballot ends voting without waiting on the timer.
  await editableVotes.selectOption('off');
  if (checkPrimary) await expectInViewport(continueButton);
  await continueButton.click();
}

export async function startBelief(host: Page, checkPrimary = false): Promise<void> {
  const start = beliefButton(host, 'Start Beyond Belief');
  if (checkPrimary) await expectInViewport(start);
  await start.click();
}

export async function advanceBelief(
  host: BeliefClient,
  label: string | RegExp,
  next: string,
  checkPrimary = false,
): Promise<PublicGameplayState> {
  const button = beliefButton(host.page, label);
  if (checkPrimary) await expectInViewport(button);
  await button.click();
  return await expectBeliefStage(host, next);
}

export async function openBeliefCase(
  host: BeliefClient,
  { practice = false, checkPrimary = false }: { practice?: boolean; checkPrimary?: boolean } = {},
): Promise<void> {
  await expectBeliefStage(host, 'intro');
  await advanceBelief(host, 'How to play', 'howto', checkPrimary);
  await advanceBelief(host, 'Open the first case', 'round-intro', checkPrimary);
  if (practice) {
    await advanceBelief(host, /^(Read the first story|Hear the first story|Assign roles)$/, 'presentation', checkPrimary);
  } else {
    await advanceBelief(host, 'Assign roles', 'roles', checkPrimary);
    await advanceBelief(host, 'Start preparation', 'preparation', checkPrimary);
  }
}

export async function openBeliefVoting(
  host: BeliefClient,
  checkPrimary = false,
  captureStage?: (phase: string) => Promise<void>,
): Promise<void> {
  if (latestBelief(host)?.phase === 'preparation') {
    await advanceBelief(host, 'Meet the storytellers', 'storytellers', checkPrimary);
    await advanceBelief(host, 'Hear the first story', 'presentation', checkPrimary);
  }
  const phase = await expectBeliefStage(host, 'presentation');
  const storyCount = phase.belief!.stories.length;
  expect([2, 3]).toContain(storyCount);
  await captureStage?.('presentation');
  const activeIds = [phase.belief?.activeStoryId];
  for (let index = 1; index < storyCount; index += 1) {
    const previous = activeIds.at(-1);
    const next = beliefButton(host.page, 'Hear the next story');
    if (checkPrimary) await expectInViewport(next);
    await next.click();
    await expect.poll(() => latestBelief(host)?.belief?.activeStoryId).not.toBe(previous);
    activeIds.push(latestBelief(host)?.belief?.activeStoryId);
  }
  expect(activeIds).toEqual(phase.belief!.stories.map((story) => story.id));
  await advanceBelief(host, 'Start questioning', 'interrogation', checkPrimary);
  await captureStage?.('interrogation');
  await advanceBelief(host, 'Finish questioning', 'consideration', checkPrimary);
  await advanceBelief(host, 'Open voting', 'voting', checkPrimary);
}

export function beliefVoteChoice(page: Page, title: string): Locator {
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return page.getByRole('radio', { name: new RegExp(escaped) });
}

export async function submitBeliefVote(client: BeliefClient, { checkPrimary = false, beforeCast }: {
  checkPrimary?: boolean;
  beforeCast?: () => Promise<void>;
} = {}): Promise<void> {
  const game = latestBelief(client);
  expect(game?.phase).toBe('voting');
  const story = game!.belief!.stories[0]!;
  await beliefVoteChoice(client.page, story.title).check();
  const confirm = beliefButton(client.page, 'Cast vote');
  if (checkPrimary) await expectInViewport(confirm);
  await beforeCast?.();
  await confirm.click();
  await expect.poll(() => client.privateFrames.some((frame) =>
    frame?.gameId === GAME && frame.questionId === game?.belief?.roundId && frame.belief?.vote?.storyId === story.id,
  )).toBe(true);
}

export async function finishBeliefCase(
  host: BeliefClient,
  checkPrimary = false,
): Promise<void> {
  await expectBeliefStage(host, 'truth');
  await advanceBelief(host, 'Show the evidence', 'evidence', checkPrimary);
  await advanceBelief(host, 'Show round points', 'scoring', checkPrimary);
  await advanceBelief(host, 'Show standings', 'leaderboard', checkPrimary);
  await advanceBelief(host, 'Finish game', 'complete', checkPrimary);
}

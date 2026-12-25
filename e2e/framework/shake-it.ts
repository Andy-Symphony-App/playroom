import { expect, type Page } from '@playwright/test';
import { inspectTestServer } from './inspect';
import { openGameList } from './session';

export async function configureShakeIt(
  host: Page,
  options: { questions?: number; intro?: number; buzzers?: number; answers?: number; steal?: 'yes' | 'no'; difficulty?: string; format?: 'multiple' | 'boolean' | 'mixed'; category?: string } = {},
): Promise<void> {
  await openGameList(host);
  await host.getByRole('button', { name: 'Shake It!', exact: true }).click();
  await host.getByRole('button', { name: 'Customise Settings' }).click();
  await host.getByLabel('Question quantity').fill(String(options.questions ?? 1));
  if (options.difficulty) await host.getByLabel('Difficulty').selectOption(options.difficulty);
  if (options.format) await host.getByLabel('Question format').selectOption(options.format);
  if (options.category) await host.getByLabel('Categories').selectOption(options.category);
  await host.getByText('Advanced settings').click();
  await host.getByLabel('Question introduction duration').fill(String(options.intro ?? 1));
  await host.getByLabel('Buzzer window duration').fill(String(options.buzzers ?? 8));
  await host.getByLabel('Answer duration').fill(String(options.answers ?? 8));
  if (options.steal) {
    await host.getByLabel('Allow other players to buzz after a wrong answer').selectOption(options.steal);
  }
  await expect(host.getByLabel('Question quantity')).toHaveValue(String(options.questions ?? 1));
  if (options.difficulty) await expect(host.getByLabel('Difficulty')).toHaveValue(options.difficulty);
  if (options.format) await expect(host.getByLabel('Question format')).toHaveValue(options.format);
  if (options.category) await expect(host.getByLabel('Categories')).toHaveValue(options.category);
  await host.getByRole('button', { name: 'Continue to Lobby' }).click();
  await host.getByRole('button', { name: 'Start Shake It!' }).click();
}

export async function waitForBuzzers(page: Page): Promise<void> {
  await expect(page.getByRole('button', { name: 'Buzz' })).toBeVisible({ timeout: 30000 });
}

export async function buzz(page: Page): Promise<void> {
  await waitForBuzzers(page);
  await page.getByRole('button', { name: 'Buzz' }).click();
  await expect(page.getByRole('heading', { name: 'Your answer' })).toBeVisible();
}

export async function answerCurrentQuestion(page: Page, baseURL: string, correct: boolean): Promise<void> {
  await expect(page.locator('button.answer').first()).toBeVisible({ timeout: 10000 });
  const inspect = await inspectTestServer(baseURL);
  const answer = inspect.shake?.correctAnswer;
  const choices = inspect.shake?.choices ?? [];
  if (!answer || choices.length === 0) {
    throw new Error('The isolated test server did not expose the current Shake It! answer.');
  }
  const choice = correct ? answer : (choices.find((entry) => entry !== answer) ?? choices[0]!);
  await page.locator('button.answer').filter({ hasText: choice }).click();
}

export async function playShakeQuestion(page: Page, baseURL: string, correct = true): Promise<void> {
  await buzz(page);
  await answerCurrentQuestion(page, baseURL, correct);
}

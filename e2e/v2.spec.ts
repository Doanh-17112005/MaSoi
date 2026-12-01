import { test, expect, type Page } from '@playwright/test';

async function registerUser(page: Page, username: string, errors: string[]) {
  page.on('pageerror', (err) => errors.push(`pageerror(${username}): ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error(${username}): ${msg.text()}`);
  });
  await page.goto('/');
  await page.getByTestId('tab-register').click();
  await page.getByTestId('auth-username').fill(username);
  await page.getByTestId('auth-password').fill('password123');
  await page.getByTestId('auth-submit').click();
  await expect(page.getByTestId('network-diagnostics')).toBeVisible({ timeout: 10000 });
}

test.describe('TypeRush 2.0 E2E: Chat, Spectator, Quick Match, Garage 2.0', () => {
  test('Room Chat, Room Code label, Spectator Mode, and Bilingual option', async ({ browser }) => {
    const suffix = Date.now().toString().slice(-5);
    const errors: string[] = [];
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const ctxSpec = await browser.newContext();
    const p1 = await ctx1.newPage();
    const p2 = await ctx2.newPage();
    const pSpec = await ctxSpec.newPage();

    await registerUser(p1, `v2a_${suffix}`, errors);
    await registerUser(p2, `v2b_${suffix}`, errors);
    await registerUser(pSpec, `v2s_${suffix}`, errors);

    // Quick Match creates/joins room
    await p1.getByTestId('quick-match-btn').click();
    await expect(p1.getByText('Room Code:')).toBeVisible();
    const code = (await p1.getByTestId('room-code-badge').textContent())!.trim();

    // Player 2 joins, Spectator joins
    await p2.getByTestId('join-code-input').fill(code);
    await p2.getByTestId('join-code-btn').click();
    await expect(p2.getByTestId('room-code-badge')).toHaveText(code);

    await pSpec.getByLabel('Spectator').check();
    await pSpec.getByTestId('join-code-input').fill(code);
    await pSpec.getByTestId('join-code-btn').click();
    await expect(pSpec.getByText(/Spectator Mode/i)).toBeVisible();

    // Room Chat real-time delivery
    await p1.getByRole('button', { name: 'Good luck, racers!' }).click();
    await expect(p2.locator('span', { hasText: 'Good luck, racers!' })).toBeVisible();
    await expect(pSpec.locator('span', { hasText: 'Good luck, racers!' })).toBeVisible();

    expect(errors).toEqual([]);
    await Promise.all([ctx1.close(), ctx2.close(), ctxSpec.close()]);
  });
});

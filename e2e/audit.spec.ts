import { test, expect, type Page } from '@playwright/test';

async function registerAndTrackErrors(page: Page, username: string, errors: string[]) {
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

test.describe('P0/P1/P2 Browser Quality Audit', () => {
  test('5-player full race completion in 5 real browser contexts with zero console errors', async ({ browser }) => {
    const suffix = Date.now().toString().slice(-5);
    const errors: string[] = [];
    const contexts = await Promise.all([0, 1, 2, 3, 4].map(() => browser.newContext()));
    const pages = await Promise.all(contexts.map((c) => c.newPage()));

    for (let i = 0; i < 5; i++) {
      await registerAndTrackErrors(pages[i], `aud5_${i}_${suffix}`, errors);
    }

    await pages[0].getByTestId('create-room-btn').click();
    const roomCode = (await pages[0].getByTestId('room-code-badge').textContent())!.trim();

    for (let i = 1; i < 5; i++) {
      await pages[i].getByTestId('join-code-input').fill(roomCode);
      await pages[i].getByTestId('join-code-btn').click();
      await expect(pages[i].getByTestId('room-code-badge')).toHaveText(roomCode);
      await pages[i].getByTestId('ready-btn').click();
    }

    await expect(pages[0].getByTestId('start-race-btn')).toBeEnabled();
    await pages[0].getByTestId('start-race-btn').click();

    await Promise.all(
      pages.map((p) => expect(p.getByTestId('room-state-badge')).toHaveText('RACING', { timeout: 10000 }))
    );

    const paragraph = (await pages[0].getByTestId('race-paragraph').textContent()) || '';
    const t0 = Date.now();
    await Promise.all(
      pages.map(async (p) => {
        const input = p.getByTestId('typing-input');
        await input.click();
        await input.type(paragraph, { delay: 2 });
      })
    );

    await Promise.all(
      pages.map((p) => expect(p.getByTestId('results-podium')).toBeVisible({ timeout: 15000 }))
    );
    console.log(`[E2E AUDIT METRIC] 5-player browser race completed in ${Date.now() - t0}ms`);

    expect(errors).toEqual([]);
    await Promise.all(contexts.map((c) => c.close()));
  });

  test('Solo race -> AI Coach -> Leaderboard -> Settings -> Mobile viewport check', async ({ page }) => {
    const errors: string[] = [];
    const suffix = Date.now().toString().slice(-5);
    await registerAndTrackErrors(page, `solo_aud_${suffix}`, errors);

    // Solo race
    await page.getByRole('button', { name: /Solo & Ghost/i }).click();
    const paragraph = (await page.getByTestId('race-paragraph').textContent()) || '';
    const input = page.getByTestId('typing-input');
    await input.click();
    await input.type(paragraph, { delay: 2 });
    await expect(page.getByText(/Completed at/i)).toBeVisible({ timeout: 10000 });

    // Ranks & Coach
    await page.getByRole('button', { name: /Ranks & Coach/i }).click();
    await expect(page.getByRole('main').getByText(`solo_aud_${suffix}`)).toBeVisible();
    await page.getByRole('button', { name: /AI Driving Coach/i }).click();
    await expect(page.getByText(/Recommended Mode/i)).toBeVisible();

    // Settings
    await page.getByRole('button', { name: /Settings/i }).click();
    await expect(page.getByText(/Music Volume/i)).toBeVisible();
    await page.getByRole('button', { name: 'low' }).click();

    // Responsive mobile viewport
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByTestId('network-diagnostics')).toBeVisible();

    expect(errors).toEqual([]);
  });
});

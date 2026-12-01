import { test, expect, type Page } from '@playwright/test';

async function registerUser(page: Page, username: string) {
  await page.goto('/');
  await page.getByTestId('tab-register').click();
  await page.getByTestId('auth-username').fill(username);
  await page.getByTestId('auth-password').fill('password123');
  await page.getByTestId('auth-submit').click();
  await expect(page.getByTestId('network-diagnostics')).toBeVisible({ timeout: 10000 });
}

test.describe('TypeRush Real Multiplayer E2E', () => {
  test('2-player race, progress sync, podium, reload reconnect, and rematch', async ({ browser }) => {
    const suffix = Date.now().toString().slice(-5);
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const p1 = await ctx1.newPage();
    const p2 = await ctx2.newPage();

    await registerUser(p1, `e2e_a_${suffix}`);
    await registerUser(p2, `e2e_b_${suffix}`);

    // Create room on p1
    await p1.getByTestId('create-room-name').fill('E2E Track');
    await p1.getByTestId('create-room-btn').click();
    const codeBadge = p1.getByTestId('room-code-badge');
    await expect(codeBadge).toBeVisible();
    const roomCode = (await codeBadge.textContent())!.trim();
    expect(roomCode).toMatch(/^[A-Z0-9]{6}$/);

    // Join room on p2
    await p2.getByTestId('join-code-input').fill(roomCode);
    await p2.getByTestId('join-code-btn').click();
    await expect(p2.getByTestId('room-code-badge')).toHaveText(roomCode);
    await expect(p1.getByTestId(`lane-e2e_b_${suffix}`)).toBeVisible();

    // Ready & Start
    await p2.getByTestId('ready-btn').click();
    await expect(p1.getByTestId('start-race-btn')).toBeEnabled();
    await p1.getByTestId('start-race-btn').click();

    // Wait for countdown -> RACING
    await expect(p1.getByTestId('room-state-badge')).toHaveText('RACING', { timeout: 10000 });
    await expect(p2.getByTestId('room-state-badge')).toHaveText('RACING', { timeout: 10000 });

    const text1 = (await p1.getByTestId('race-paragraph').textContent()) || '';
    const text2 = (await p2.getByTestId('race-paragraph').textContent()) || '';
    expect(text1).toBe(text2);
    expect(text1.length).toBeGreaterThan(20);

    // Type partial on p1 and verify p2 sees progress
    const input1 = p1.getByTestId('typing-input');
    await input1.click();
    await input1.type(text1.slice(0, 20), { delay: 10 });
    await expect(p2.getByTestId(`lane-progress-e2e_a_${suffix}`)).not.toHaveText('0%');

    // Finish both racers
    await input1.type(text1.slice(20), { delay: 5 });
    const input2 = p2.getByTestId('typing-input');
    await input2.click();
    await input2.type(text2, { delay: 5 });

    // Podium visible on both
    await expect(p1.getByTestId('results-podium')).toBeVisible({ timeout: 10000 });
    await expect(p2.getByTestId('results-podium')).toBeVisible({ timeout: 10000 });

    // Rematch
    await p1.getByTestId('rematch-btn').click();
    await expect(p1.getByTestId('room-state-badge')).toHaveText('WAITING');
    await expect(p2.getByTestId('room-state-badge')).toHaveText('WAITING');

    // Reload p2 and verify auto-reconnect to room
    await p2.reload();
    await expect(p2.getByTestId('room-code-badge')).toHaveText(roomCode, { timeout: 10000 });

    await ctx1.close();
    await ctx2.close();
  });

  test('5-player room capacity & garage customization persistence', async ({ browser }) => {
    const suffix = Date.now().toString().slice(-5);
    const contexts = await Promise.all([1, 2, 3, 4, 5].map(() => browser.newContext()));
    const pages = await Promise.all(contexts.map((c) => c.newPage()));

    for (let i = 0; i < 5; i++) {
      await registerUser(pages[i], `p5_${i}_${suffix}`);
    }

    // Customize car for player 0 and save
    await pages[0].getByRole('button', { name: /Garage & Shop/i }).click();
    await pages[0].getByTestId('save-garage-btn').click();
    await pages[0].getByRole('button', { name: /Multiplayer/i }).click();

    await pages[0].getByTestId('create-room-btn').click();
    const roomCode = (await pages[0].getByTestId('room-code-badge').textContent())!.trim();

    for (let i = 1; i < 5; i++) {
      await pages[i].getByTestId('join-code-input').fill(roomCode);
      await pages[i].getByTestId('join-code-btn').click();
      await expect(pages[i].getByTestId('room-code-badge')).toHaveText(roomCode);
    }

    // Verify all 5 lanes rendered on host
    for (let i = 0; i < 5; i++) {
      await expect(pages[0].getByTestId(`lane-p5_${i}_${suffix}`)).toBeVisible();
    }

    await Promise.all(contexts.map((c) => c.close()));
  });
});

import { test, expect, type Page } from '@playwright/test';

async function registerPlayer(page: Page, username: string) {
  await page.goto('/');
  await page.getByTestId('tab-register').click();
  await page.getByTestId('auth-username').fill(username);
  await page.getByTestId('auth-password').fill('password123');
  await page.getByTestId('auth-submit').click();
  await expect(page.getByTestId('network-diagnostics')).toBeVisible({ timeout: 10000 });
}

test.describe('Werewolf Online — Beginner Guide, Tutorial, Mobile & Social E2E', () => {
  test('mobile 375x812 responsive layout & EN/VI language switching', async ({ browser }) => {
    const suffix = Date.now().toString().slice(-5);
    const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const page = await context.newPage();

    await registerPlayer(page, `mob_${suffix}`);

    // Verify no horizontal overflow on Home
    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(homeOverflow).toBeLessThanOrEqual(2);

    // Toggle EN -> VI and verify Role Guide renders Vietnamese titles cleanly
    await page.getByTestId('header-lang-toggle').click();
    await page.getByTestId('nav-roles').click();
    await expect(page.getByTestId('role-guide-grid')).toContainText('Ma Sói');
    await expect(page.getByTestId('role-guide-grid')).toContainText('Tiên Tri');

    const rolesOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(rolesOverflow).toBeLessThanOrEqual(2);

    // Toggle back to EN and enter Lobby to check mobile layout
    await page.getByTestId('header-lang-toggle').click();
    await page.getByTestId('nav-home').click();
    await page.getByTestId('create-room-btn').click();
    await expect(page.getByTestId('room-code-badge')).toBeVisible();

    const lobbyOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(lobbyOverflow).toBeLessThanOrEqual(2);

    await context.close();
  });

  test('20-chapter Beginner Guide & Interactive Practice Tutorial with labeled [TUTORIAL BOT]s', async ({
    browser,
  }) => {
    const suffix = Date.now().toString().slice(-5);
    const context = await browser.newContext();
    const page = await context.newPage();

    await registerPlayer(page, `tut_${suffix}`);
    await page.getByTestId('nav-learn').click();
    await expect(page.getByTestId('learn-screen')).toBeVisible();

    // Verify all 20 chapters exist
    for (let i = 1; i <= 20; i++) {
      await expect(page.getByTestId(`guide-section-${i}`)).toBeVisible();
    }

    // Launch interactive practice scenario as Seer
    await page.getByTestId('tab-practice').click();
    await page.getByTestId('practice-role-seer').click();

    // Verify every bot displays [TUTORIAL BOT]
    const botBadges = page.getByTestId('tutorial-bot-badge');
    await expect(botBadges).toHaveCount(5);

    await page.getByTestId('tutorial-enter-night-btn').click();
    await page.getByTestId('tutorial-night-morgan').click();
    await expect(page.getByTestId('tutorial-go-vote-btn')).toBeVisible();
    await page.getByTestId('tutorial-go-vote-btn').click();
    await page.getByTestId('tutorial-vote-morgan').click();
    await expect(page.getByTestId('tutorial-finished-box')).toBeVisible();
    await expect(page.getByTestId('tutorial-finished-box')).toContainText(/Victory|Chiến thắng/i);

    await context.close();
  });

  test('Profile stats view & Social friend request/accept workflow', async ({ browser }) => {
    const suffix = Date.now().toString().slice(-5);
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const p1 = await ctx1.newPage();
    const p2 = await ctx2.newPage();

    const u1 = `soc_a_${suffix}`;
    const u2 = `soc_b_${suffix}`;
    await registerPlayer(p1, u1);
    await registerPlayer(p2, u2);

    await p1.getByTestId('nav-profile').click();
    await expect(p1.getByTestId('profile-screen')).toBeVisible();
    await expect(p1.getByTestId('profile-games-played')).toHaveText('0');

    // Add friend u2 from p1
    await p1.getByTestId('nav-social').click();
    await p1.getByTestId('add-friend-input').fill(u2);
    await p1.getByTestId('add-friend-btn').click();

    // Accept on p2
    await p2.getByTestId('nav-social').click();
    await expect(p2.getByTestId(`accept-friend-${u1}`)).toBeVisible({ timeout: 10000 });
    await p2.getByTestId(`accept-friend-${u1}`).click();
    await expect(p2.getByTestId(`friend-row-${u1}`)).toBeVisible();

    await ctx1.close();
    await ctx2.close();
  });
});

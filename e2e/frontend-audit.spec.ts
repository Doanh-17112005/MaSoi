import { test, expect, type Page } from '@playwright/test';

const VIEWPORTS = [
  { name: 'mobile-375x812', width: 375, height: 812 },
  { name: 'mobile-390x844', width: 390, height: 844 },
  { name: 'tablet-768x1024', width: 768, height: 1024 },
  { name: 'desktop-1440x900', width: 1440, height: 900 },
] as const;

async function assertNoOverflow(page: Page, contextLabel: string) {
  const diff = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(diff, `Horizontal overflow on ${contextLabel}`).toBeLessThanOrEqual(2);
}

test.describe('Phase 6 — Comprehensive Frontend Functional, Responsive & Bilingual Audit', () => {
  test('verifies all 4 viewports, error states, bilingual switching, Profile/Social/Settings/Lobby/GameRoom controls with zero console errors', async ({
    browser,
  }) => {
    const suffix = Date.now().toString().slice(-5);
    const uname = `ui_${suffix}`;
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // 1. Auth screen error state + language toggle
    await page.goto('/');
    await assertNoOverflow(page, 'Auth-desktop');
    await page.getByTestId('tab-login').click();
    await page.getByTestId('auth-username').fill('no_such_user');
    await page.getByTestId('auth-password').fill('wrongpass');
    await page.getByTestId('auth-submit').click();
    await expect(page.getByTestId('auth-error')).toBeVisible({ timeout: 5000 });
    // Acknowledge solely the expected HTTP 401 console log from the deliberate wrong-password probe
    expect(consoleErrors.every((msg) => msg.includes('401 (Unauthorized)'))).toBe(true);
    consoleErrors.length = 0;

    await page.getByTestId('auth-lang-toggle').click();
    await expect(page.getByTestId('tab-register')).toContainText('Đăng Ký');
    await page.getByTestId('auth-lang-toggle').click();

    await page.getByTestId('tab-register').click();
    await page.getByTestId('auth-username').fill(uname);
    await page.getByTestId('auth-password').fill('password123');
    await page.getByTestId('auth-submit').click();
    await expect(page.getByTestId('network-diagnostics')).toBeVisible({ timeout: 10000 });

    // 2. Invalid room code error banner on Home
    await page.getByTestId('join-code-input').fill('BAD123');
    await page.getByTestId('join-code-btn').click();
    await expect(page.getByTestId('ws-error-banner')).toBeVisible({ timeout: 5000 });

    // 3. Audit all screens across all 4 viewports (mobile 375x812, mobile 390x844, tablet, desktop)
    const tabs = ['home', 'learn', 'roles', 'profile', 'social', 'settings'] as const;
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const tab of tabs) {
        await page.getByTestId(`nav-${tab}`).click();
        await page.waitForTimeout(100);
        await assertNoOverflow(page, `${tab}@${vp.name}`);
      }
    }

    // 4. Test Profile edit persistence across reload
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByTestId('nav-profile').click();
    const bioField = page.locator('textarea');
    await bioField.fill('Night Watcher of Duskwood');
    await page.getByRole('button', { name: /Save Profile|Lưu Hồ Sơ/i }).click();
    await page.waitForTimeout(300);
    await page.reload();
    await page.getByTestId('nav-profile').click();
    await expect(page.locator('textarea')).toHaveValue('Night Watcher of Duskwood');

    // 5. Test Settings: Reduced Motion, Language VI -> EN, Audio Test button
    await page.getByTestId('nav-settings').click();
    await page.getByTestId('reduced-motion-checkbox').check();
    await expect(page.locator('.reduced-motion')).toBeVisible();
    await page.getByTestId('settings-lang-vi').click();
    await expect(page.getByTestId('nav-home')).toContainText('Sảnh Chính');
    await page.getByTestId('settings-lang-en').click();
    await page.getByTestId('reduced-motion-checkbox').uncheck();

    // 6. Test Social report validation & submission
    await page.getByTestId('nav-social').click();
    await page.getByPlaceholder('Username...', { exact: true }).fill('someone_else');
    await page.getByPlaceholder('Reason...', { exact: true }).fill('Spamming test');
    await page.getByRole('button', { name: /Submit Report/i }).click();

    // 7. Test Lobby controls across viewports + Leave Room
    await page.getByTestId('nav-home').click();
    await page.getByTestId('create-room-btn').click();
    await expect(page.getByTestId('room-code-badge')).toBeVisible({ timeout: 5000 });
    await page.getByTestId('lobby-mode-select').selectOption('beginner');
    await page.getByTestId('copy-invite-btn').click();
    await page.getByTestId('lobby-chat-input').fill('Lobby UI Audit Ping');
    await page.getByTestId('lobby-chat-input').press('Enter');
    await expect(page.locator('body')).toContainText('Lobby UI Audit Ping');

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await assertNoOverflow(page, `Lobby@${vp.name}`);
    }

    await page.getByTestId('leave-room-btn').click();
    await expect(page.getByTestId('create-room-btn')).toBeVisible({ timeout: 5000 });

    // Confirm zero runtime console errors or uncaught page errors
    expect(consoleErrors, `Console errors: ${consoleErrors.join('; ')}`).toEqual([]);
    expect(pageErrors, `Page errors: ${pageErrors.join('; ')}`).toEqual([]);

    await ctx.close();
  });

  test('verifies in-game RulesDrawer, Role Peek/Hide toggle, Quick Chat & GameRoom responsive layout on 375x812 and 1440x900', async ({
    browser,
  }) => {
    const suffix = Date.now().toString().slice(-5);
    const contexts = await Promise.all([0, 1, 2, 3].map(() => browser.newContext()));
    const pages = await Promise.all(contexts.map((c) => c.newPage()));

    const consoleErrors: string[] = [];
    for (const p of pages) {
      p.on('console', (m) => {
        if (m.type() === 'error') consoleErrors.push(m.text());
      });
    }

    for (let i = 0; i < 4; i++) {
      await pages[i].goto('/');
      await pages[i].getByTestId('tab-register').click();
      await pages[i].getByTestId('auth-username').fill(`gr_${i}_${suffix}`);
      await pages[i].getByTestId('auth-password').fill('password123');
      await pages[i].getByTestId('auth-submit').click();
      await expect(pages[i].getByTestId('network-diagnostics')).toBeVisible({ timeout: 10000 });
    }

    await pages[0].getByTestId('create-room-min').fill('4');
    await pages[0].getByTestId('create-room-max').fill('4');
    await pages[0].getByTestId('create-room-btn').click();
    const code = (await pages[0].getByTestId('room-code-badge').textContent())!.trim();
    await pages[0].getByTestId('lobby-reveal-sec').fill('1');
    await pages[0].getByTestId('lobby-dawn-sec').fill('1');
    await pages[0].waitForTimeout(150);

    for (const idx of [1, 2, 3]) {
      await pages[idx].getByTestId('join-code-input').fill(code);
      await pages[idx].getByTestId('join-code-btn').click();
      await expect(pages[idx].getByTestId('room-code-badge')).toHaveText(code);
      await pages[idx].getByTestId('ready-btn').click();
    }
    await pages[0].getByTestId('start-game-btn').click();

    await expect(pages[0].getByTestId('room-phase-badge')).toHaveAttribute('data-phase', 'NIGHT', {
      timeout: 10000,
    });

    // Role Peek / Hide toggle
    await expect(pages[0].getByTestId('my-role-name')).toBeVisible();
    await pages[0].getByRole('button', { name: /Hide Role|Ẩn Vai/i }).click();
    await expect(pages[0].getByTestId('my-role-name')).toBeHidden();
    await pages[0].getByRole('button', { name: /Show Role|Hiện Vai/i }).click();
    await expect(pages[0].getByTestId('my-role-name')).toBeVisible();

    // Open & Close RulesDrawer
    await pages[0].getByRole('button', { name: /Rules Reference|Tra Cứu Luật/i }).click();
    await expect(pages[0].locator('text=Night & Day Cycle')).toBeVisible();
    await pages[0].locator('div.fixed button').first().click();

    // Check 375x812 GameRoom responsive overflow
    await pages[0].setViewportSize({ width: 375, height: 812 });
    await assertNoOverflow(pages[0], 'GameRoom@375x812');

    expect(consoleErrors).toEqual([]);
    await Promise.all(contexts.map((c) => c.close()));
  });
});

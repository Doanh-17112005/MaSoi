import { test, expect, type Page } from '@playwright/test';

async function registerPlayer(page: Page, username: string, path = '/') {
  await page.goto(path);
  await page.getByTestId('tab-register').click();
  await page.getByTestId('auth-username').fill(username);
  await page.getByTestId('auth-password').fill('password123');
  await page.getByTestId('auth-submit').click();
  await expect(page.getByTestId('network-diagnostics')).toBeVisible({ timeout: 10000 });
}

test.describe('Werewolf Online — Real Multi-Browser Multiplayer E2E', () => {
  test('4 real browser clients complete full game: secrecy, night, day chat, voting, victory, rematch & reconnect', async ({
    browser,
  }) => {
    const suffix = Date.now().toString().slice(-5);
    const usernames = [
      `mw_a_${suffix}`,
      `mw_b_${suffix}`,
      `mw_c_${suffix}`,
      `mw_d_${suffix}`,
    ];
    const contexts = await Promise.all([0, 1, 2, 3].map(() => browser.newContext()));
    const pages = await Promise.all(contexts.map((c) => c.newPage()));

    // Register players 1..3 on Home
    await registerPlayer(pages[0], usernames[0]);
    await registerPlayer(pages[1], usernames[1]);
    await registerPlayer(pages[2], usernames[2]);

    // Host creates 4-player Classic room
    await pages[0].getByTestId('create-room-name').fill('E2E Moon Village');
    await pages[0].getByTestId('create-room-min').fill('4');
    await pages[0].getByTestId('create-room-max').fill('4');
    await pages[0].getByTestId('create-room-btn').click();

    const codeBadge = pages[0].getByTestId('room-code-badge');
    await expect(codeBadge).toBeVisible({ timeout: 10000 });
    const roomCode = (await codeBadge.textContent())!.trim();
    expect(roomCode).toMatch(/^[A-Z0-9]{6}$/);

    // Configure fast reveal/dawn timers in Lobby
    await pages[0].getByTestId('lobby-reveal-sec').fill('1');
    await pages[0].getByTestId('lobby-dawn-sec').fill('1');
    await pages[0].waitForTimeout(200);

    // Players 2 and 3 join via room code
    for (const idx of [1, 2]) {
      await pages[idx].getByTestId('join-code-input').fill(roomCode);
      await pages[idx].getByTestId('join-code-btn').click();
      await expect(pages[idx].getByTestId('room-code-badge')).toHaveText(roomCode, {
        timeout: 10000,
      });
    }

    // Player 4 joins via ?join=CODE invitation link
    await registerPlayer(pages[3], usernames[3], `/?join=${roomCode}`);
    await expect(pages[3].getByTestId('room-code-badge')).toHaveText(roomCode, {
      timeout: 10000,
    });

    // Guests ready up
    for (const idx of [1, 2, 3]) {
      await pages[idx].getByTestId('ready-btn').click();
    }
    await expect(pages[0].getByTestId('start-game-btn')).toBeEnabled({ timeout: 10000 });
    await pages[0].getByTestId('start-game-btn').click();

    // Wait for all 4 browsers to enter NIGHT phase
    for (const p of pages) {
      await expect(p.getByTestId('room-phase-badge')).toHaveAttribute('data-phase', 'NIGHT', {
        timeout: 10000,
      });
    }

    // Inspect each client's private role & verify ZERO hidden role leakage on living seats
    const roles: string[] = [];
    for (let i = 0; i < 4; i++) {
      const role = await pages[i].getByTestId('my-role-name').getAttribute('data-role');
      expect(role).toBeTruthy();
      roles.push(role!);

      for (const uname of usernames) {
        await expect(pages[i].getByTestId(`revealed-role-${uname}`)).toHaveCount(0);
      }
    }

    expect(roles.filter((r) => r === 'werewolf')).toHaveLength(1);
    expect(roles.filter((r) => r === 'seer')).toHaveLength(1);
    expect(roles.filter((r) => r === 'villager')).toHaveLength(2);

    const wolfIdx = roles.findIndex((r) => r === 'werewolf');
    const seerIdx = roles.findIndex((r) => r === 'seer');
    const victimIdx = roles.findIndex((r) => r === 'villager');

    // Werewolf attacks villager; Seer investigates werewolf -> Night resolves early!
    await pages[wolfIdx].getByTestId(`target-${usernames[victimIdx]}`).click();
    await pages[wolfIdx].getByTestId('submit-night-action-btn').click();

    await pages[seerIdx].getByTestId(`target-${usernames[wolfIdx]}`).click();
    await pages[seerIdx].getByTestId('submit-night-action-btn').click();

    // Wait for DISCUSSION on all 4 pages
    for (const p of pages) {
      await expect(p.getByTestId('room-phase-badge')).toHaveAttribute(
        'data-phase',
        'DISCUSSION',
        { timeout: 10000 }
      );
    }

    // Dead victim cannot write in public village chat
    await expect(pages[victimIdx].getByTestId('game-chat-input')).toBeDisabled();

    // Living Seer sends public accusation and another living player sees it
    const otherLivingIdx = [0, 1, 2, 3].find(
      (i) => i !== victimIdx && i !== seerIdx
    )!;
    await pages[seerIdx].getByTestId('game-chat-input').fill(`Trust me, ${usernames[wolfIdx]} is Evil!`);
    await pages[seerIdx].getByTestId('game-chat-send').click();
    await expect(pages[otherLivingIdx].getByTestId('game-chat-feed')).toContainText(
      `Trust me, ${usernames[wolfIdx]} is Evil!`
    );

    // Majority of living players (2 of 3) click skip discussion -> enters VOTING
    const livingIndices = [0, 1, 2, 3].filter((i) => i !== victimIdx);
    const majorityCount = Math.floor(livingIndices.length / 2) + 1;
    for (const idx of livingIndices.slice(0, majorityCount)) {
      await pages[idx].getByTestId('skip-discussion-btn').click();
    }
    for (const p of pages) {
      await expect(p.getByTestId('room-phase-badge')).toHaveAttribute('data-phase', 'VOTING', {
        timeout: 10000,
      });
    }

    // Living players vote to eliminate the Werewolf -> Village Victory!
    for (const idx of livingIndices) {
      await pages[idx].getByTestId(`vote-${usernames[wolfIdx]}`).click();
    }

    for (const p of pages) {
      await expect(p.getByTestId('results-screen')).toBeVisible({ timeout: 10000 });
      await expect(p.getByTestId('results-banner')).toContainText(/Village|Dân Làng/i);
    }

    // Host returns to lobby (rematch)
    await pages[0].getByTestId('rematch-btn').click();
    await expect(pages[0].getByTestId('start-game-btn')).toBeVisible({ timeout: 10000 });

    // Reload Player 2 and verify auto-reconnect restores the exact lobby room
    await pages[1].reload();
    await expect(pages[1].getByTestId('room-code-badge')).toHaveText(roomCode, {
      timeout: 10000,
    });

    await Promise.all(contexts.map((c) => c.close()));
  });

  test('mid-night browser reload preserves secret role & room state, and concurrent rooms remain isolated', async ({
    browser,
  }) => {
    const suffix = Date.now().toString().slice(-5);
    const contexts = await Promise.all([0, 1, 2, 3, 4].map(() => browser.newContext()));
    const pages = await Promise.all(contexts.map((c) => c.newPage()));

    for (let i = 0; i < 5; i++) {
      await registerPlayer(pages[i], `iso_${i}_${suffix}`);
    }

    // Room A (players 0..3)
    await pages[0].getByTestId('create-room-name').fill('Room Alpha');
    await pages[0].getByTestId('create-room-min').fill('4');
    await pages[0].getByTestId('create-room-max').fill('4');
    await pages[0].getByTestId('create-room-btn').click();
    const codeA = (await pages[0].getByTestId('room-code-badge').textContent())!.trim();
    await pages[0].getByTestId('lobby-reveal-sec').fill('1');
    await pages[0].waitForTimeout(150);

    for (const idx of [1, 2, 3]) {
      await pages[idx].getByTestId('join-code-input').fill(codeA);
      await pages[idx].getByTestId('join-code-btn').click();
      await expect(pages[idx].getByTestId('room-code-badge')).toHaveText(codeA);
      await pages[idx].getByTestId('ready-btn').click();
    }

    // Room B (player 4)
    await pages[4].getByTestId('create-room-name').fill('Room Beta');
    await pages[4].getByTestId('create-room-btn').click();
    const codeB = (await pages[4].getByTestId('room-code-badge').textContent())!.trim();
    expect(codeB).not.toBe(codeA);
    await pages[4].getByTestId('lobby-chat-input').fill('ROOM_B_ISOLATED_CHAT');
    await pages[4].getByTestId('lobby-chat-input').press('Enter');

    // Start Room A -> NIGHT
    await pages[0].getByTestId('start-game-btn').click();
    await expect(pages[1].getByTestId('room-phase-badge')).toHaveAttribute('data-phase', 'NIGHT', {
      timeout: 10000,
    });
    const roleBeforeReload = await pages[1].getByTestId('my-role-name').getAttribute('data-role');

    // Reload Player 2 mid-night
    await pages[1].reload();
    await expect(pages[1].getByTestId('room-code-badge')).toHaveText(codeA, {
      timeout: 10000,
    });
    await expect(pages[1].getByTestId('room-phase-badge')).toHaveAttribute('data-phase', 'NIGHT');
    const roleAfterReload = await pages[1].getByTestId('my-role-name').getAttribute('data-role');
    expect(roleAfterReload).toBe(roleBeforeReload);

    // Ensure Room A never saw Room B chat
    await expect(pages[0].locator('body')).not.toContainText('ROOM_B_ISOLATED_CHAT');

    await Promise.all(contexts.map((c) => c.close()));
  });
});

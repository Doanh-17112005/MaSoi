# TypeRush — Test Report

**Verified After Final Edit:** 2026-11-22

## 1. Production Build
- **Command:** `npm run build`
- **Exit Code:** `0`
- **Bundle Sizes:**
  - `dist/client/index.html`: `0.51 kB` (gzip `0.34 kB`)
  - `dist/client/assets/index-C0NnEekG.css`: `35.17 kB` (gzip `6.58 kB`)
  - `dist/client/assets/index-M0A0wbT1.js`: `304.38 kB` (gzip `91.65 kB`)
  - `server/dist/`: compiled cleanly via `tsc -p server/tsconfig.json`

## 2. Unit & Integration Tests (Vitest)
- **Command:** `npx vitest run`
- **Exit Code:** `0`
- **Result:** `4 passed (4)` files, `8 passed (8)` tests in `9.32s`:
  - `server/tests/core.test.ts` (4 tests): WPM/accuracy/progress math, room code & rank tiers, scrypt/HMAC auth, atomic purchases & duplicate reward prevention.
  - `server/tests/api.test.ts` (1 test): `/api/health`, solo race recording, AI coach telemetry, daily mission duplicate claim rejection, cosmetic purchase & garage save, clubs, tournaments.
  - `server/tests/multiplayer.test.ts` (1 test): Real WebSocket 2-player race, malformed JSON rejection, non-host start rejection, synchronized countdown & paragraph, rematch, 5-player capacity & 6th-player rejection.
  - `server/tests/audit.test.ts` (2 tests): Out-of-order `TYPE_UPDATE` seq protection, paste-burst rejection, host transfer on leave, mid-race disconnect/reconnect (`8ms`), 3 concurrent rooms isolation, 5-player race WS throughput (`78ms`, `289` msgs, `-1.46 MB` heap delta).

## 3. End-to-End Browser Tests (Playwright Chromium)
- **Command:** `npx playwright test`
- **Exit Code:** `0`
- **Result:** `4 passed (4)` in `39.5s`:
  - `e2e/multiplayer.spec.ts` (2 specs): 2-player full race + progress sync + podium + rematch + reload reconnect; 5-player capacity + garage persistence.
  - `e2e/audit.spec.ts` (2 specs): 5-player full race completion across 5 real browser contexts (`2809ms` race phase) with 0 console/page errors; Solo race -> AI Coach -> Leaderboard -> Settings (Music/SFX/Low graphics) -> Mobile viewport (`390x844`) with 0 console/page errors.

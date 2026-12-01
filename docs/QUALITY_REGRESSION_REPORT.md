# TypeRush 2.0 — Quality Regression Report

**Last Verified:** 2026-11-24

## 1. Production Build
- `npm run build` -> exit code `0` (`320.78 kB` JS / `95.59 kB` gzip, `37.11 kB` CSS).

## 2. Vitest Unit & Integration Suite
- `npx vitest run` -> exit code `0` (`5 passed (5)` files, `10 passed (10)` tests, `9.08s`):
  - `core.test.ts`: 4/4 passed
  - `api.test.ts`: 1/1 passed
  - `multiplayer.test.ts`: 1/1 passed
  - `audit.test.ts`: 2/2 passed (mid-race reconnect `7ms`; 5-player race `72ms`, `314` WS msgs, `-1.23 MB` heap delta)
  - `v2.test.ts`: 2/2 passed (Arcade power-ups, Boss Battle HP, Spectator isolation, Ranked MMR, Garage 2.0 loadouts/favorites, Racing Pass idempotency, Social report)

## 3. Playwright Browser E2E Suite
- `npx playwright test` -> exit code `0` (`5 passed (5)`, `42.4s`):
  - `audit.spec.ts` (2 specs): 5-player race (`2845ms` active race) + Solo/Coach/Leaderboard/Settings/Mobile (`390x844`), 0 console/page errors.
  - `multiplayer.spec.ts` (2 specs): 2-player race + reload reconnect + rematch; 5-player capacity + garage persistence.
  - `v2.spec.ts` (1 spec): Quick Match, `Room Code:` label, Spectator Mode, real-time Room Chat delivery across 3 browser contexts, 0 console/page errors.

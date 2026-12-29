# Werewolf Online (Ma Sói Online) — Repository Migration Audit

## 1. Existing Repository Audit (`D:\xe`)

- **Original Project**: TypeRush (`typerush@1.0.0`, git branch `main`, commit `fa536bb`)
- **Frontend Framework**: React `19.1.0`, Vite `7.x` (`@vitejs/plugin-react`), Tailwind CSS `4.1.4` (`@tailwindcss/vite`), `lucide-react` `0.503.0`
- **Backend Server**: Express `5.1.0` (`express` with `app.set('trust proxy', 1)` and `/{*splat}` SPA fallback)
- **WebSocket Layer**: `ws` `8.18.1` attached to Node HTTP server at `/ws`, 15s WS ping/pong heartbeat, 5s client RTT `PING`/`PONG`, 80 msgs/sec socket rate limiter, 16KB frame limit
- **Database**: Built-in Node.js SQLite (`node:sqlite` `DatabaseSync`, Node `v24.15.0`) in WAL mode with `foreign_keys = ON` and `BEGIN IMMEDIATE` transactions
- **Authentication**: Custom scrypt password hashing (`salt:hash` with `crypto.timingSafeEqual`) + HMAC-SHA256 signed Base64URL session tokens + Express `requireAuth` middleware + HTTP auth rate limiter
- **Room Management**: In-memory `RoomManager` with 6-character alphanumeric room codes, public/private visibility, host authority, host transfer on leave, ready/unready, kick, reconnect grace timers, spectator support
- **Testing Infrastructure**:
  - Unit & Integration: Vitest `3.1.2` (`server/tests/**/*.test.ts`)
  - E2E: Playwright `1.51.1` / CLI `1.65.1` (`e2e/**/*.spec.ts`, Chromium installed)
- **Baseline Verification (Pre-Migration)**:
  - `npm test`: **PASS** (5 test files, 10 tests passed in 8.99s)
  - `npm run build`: **PASS** (`vite build` + `tsc -p server/tsconfig.json`)
- **Deployment & Cloudflare Tunnel Compatibility**:
  - `Dockerfile` exposes port `3001`, binds `HOST=0.0.0.0`, serves built SPA (`dist/client`), `/api`, and `/ws` from a single HTTP port.
  - Frontend uses relative `/api/...` and dynamic `${protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`, making it natively compatible with Cloudflare Tunnel (`cloudflared`), Nginx, Caddy, and LAN play without hardcoded ports or localhost URLs.
  - `app.set('trust proxy', 1)` ensures rate limiting and IP inspection work properly behind Cloudflare proxy headers.

---

## 2. Reusable Infrastructure Retained

| Component | Reuse Decision | Notes |
|---|---|---|
| `server/src/index.ts` | **Reused & Adapted** | Single-port Express + `ws` server, graceful shutdown, CORS/origin checks supporting `WEREWOLF_CORS_ORIGIN` (with `TYPERUSH_CORS_ORIGIN` fallback) |
| `server/src/auth.ts` | **Reused & Adapted** | `scrypt` password hashing, HMAC-SHA256 bearer tokens (`WEREWOLF_SESSION_SECRET` / `TYPERUSH_SESSION_SECRET`), `requireAuth`, `createRateLimiter` |
| `server/src/ws/handler.ts` | **Reused & Replaced Protocol** | Kept heartbeat, rate limit, payload limit, `PING`/`PONG`, `AUTH` + auto-reconnect; replaced all racing WS commands with Werewolf commands |
| `server/src/db.ts` | **Reused Pattern, Replaced Schema** | Kept `node:sqlite` WAL + transactions; migrated from racing tables to 15 Werewolf persistence tables |
| `server/src/game/roomManager.ts` | **Reused Pattern, Rewritten Engine** | Kept 6-char room code generation, public/private rooms, host transfer, reconnect timers, kick; integrated authoritative `WerewolfMatch` engine, per-recipient state sanitization, channel-isolated chat, and match persistence |
| `client/src/lib/api.ts`, `wsClient.ts` | **Reused & Adapted** | Kept token storage, `apiFetch`, auto-reconnecting `WsClient` with RTT diagnostics; updated message types |
| `client/src/components/NetworkDiagnostics.tsx` | **Reused & Re-themed** | Adapted to dark-fantasy theme |

---

## 3. Racing-Specific Systems Removed

### Shared & Server Files Removed
- `shared/catalog.ts` (vehicles, cosmetics, racing maps, typing paragraphs, arcade power-ups)
- `shared/gameLogic.ts` (WPM, accuracy, typing prefix matching, racing progress, nitro combo)
- `server/tests/core.test.ts`, `api.test.ts`, `multiplayer.test.ts`, `v2.test.ts`, `audit.test.ts` (TypeRush tests replaced with Werewolf tests)

### Client Files Removed
- `client/src/components/CarSprite.tsx`
- `client/src/components/RacingTrack.tsx`
- `client/src/components/TypingArea.tsx`
- `client/src/screens/GarageShopScreen.tsx`
- `client/src/screens/SoloGhostScreen.tsx`
- `client/src/screens/MultiplayerRoomScreen.tsx`
- `client/src/screens/ProgressionSocialScreen.tsx`

### Racing Database Tables Replaced
- `owned_vehicles`, `owned_cosmetics`, `transactions`, `race_history`, `clubs`, `club_members`, `tournaments`, `tournament_participants`, `daily_claims`, `garage_loadouts`, `favorite_vehicles`, `racing_pass_claims`

### Stale Racing Docs & E2E Tests Removed
- `e2e/multiplayer.spec.ts`, `e2e/v2.spec.ts`, `e2e/audit.spec.ts`
- `docs/TYPERUSH_2_ROADMAP.md`, `docs/COMPLETION_TRACKER.md`, `docs/FEATURE_ACCEPTANCE_MATRIX.md`, `docs/FINAL_QUALITY_AUDIT.md`, `docs/FULL_FEATURE_AUDIT.md`, `docs/KNOWN_ISSUES.md`, `docs/PROJECT_STATUS.md`, `docs/QUALITY_REGRESSION_REPORT.md`

---

## 4. Persistence & Server Restart Recovery Semantics

- **Persisted in SQLite (`werewolf.db`)**:
  - User accounts, profiles (display name, avatar, bio, preferred language), lifetime stats (`games_played`, `wins`, `losses`, `xp`), per-role stats (`player_role_stats`), unlocked `achievements`, `friends`, `room_invitations`, `blocked_users`, `reports`.
  - Match records (`game_sessions`, `player_sessions`, `role_assignments`, `game_events`, `night_actions`, `votes`, `game_results`) written transactionally and idempotently (`game_results` primary key prevents duplicate reward/result recording).
- **Restart Recovery Policy**:
  - Live WebSocket room state and in-flight phase timers reside in server memory (`RoomManager`) for sub-millisecond phase enforcement and strict secret isolation.
  - On server startup, `AppDatabase.markOrphanedGamesAborted()` marks any `game_sessions` row left in `IN_PROGRESS` as `ABORTED` with `ended_at = Date.now()`, ensuring historical records remain consistent and players are not stuck in ghost matches after a server restart.
  - Mid-game WebSocket disconnects (client network drop or browser refresh) are fully recovered within the 60-second `RECONNECT_GRACE_MS` window without losing assigned role, alive status, or submitted actions.

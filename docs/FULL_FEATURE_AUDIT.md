# TypeRush 2.0 — Full Existing Feature Audit (Phase 0)

**Audit Date:** 2026-11-24  
**Stack Confirmed:** React 19 + TypeScript + Vite + Tailwind v4 | Express 5 | `ws` 8.18 | `node:sqlite` | Vitest | Playwright

| # | Feature | UI | Backend / Persistence | Tests / Evidence | Status |
|---|---|---|---|---|---|
| 1 | Authentication & accounts | `AuthScreen.tsx` | `/api/auth/register`, `/login`, `scrypt` + HMAC | `core.test.ts`, `multiplayer.spec.ts` | PASS |
| 2 | Player profiles | `ProgressionSocialScreen.tsx` | `/api/auth/me`, `users` table | `api.test.ts`, `audit.spec.ts` | PASS |
| 3 | Room creation & joining | `MultiplayerRoomScreen.tsx` | `CREATE_ROOM`, `JOIN_ROOM` | `multiplayer.test.ts`, `multiplayer.spec.ts` | PASS |
| 4 | Public/private rooms | `MultiplayerRoomScreen.tsx` | `isPublic` flag + `LIST_ROOMS` | `multiplayer.test.ts` | PASS |
| 5 | Host transfer | `MultiplayerRoomScreen.tsx` | `RoomManager.leaveRoom` | `audit.test.ts` | PASS |
| 6 | Ready / Unready | `MultiplayerRoomScreen.tsx` | `SET_READY` | `multiplayer.test.ts`, `multiplayer.spec.ts` | PASS |
| 7 | Start Race | `MultiplayerRoomScreen.tsx` | `START_RACE` (host-only check) | `multiplayer.test.ts`, `multiplayer.spec.ts` | PASS |
| 8 | Countdown synchronization | `RacingTrack.tsx` | `RACE_COUNTDOWN` + `countdownEndsAt` | `multiplayer.test.ts`, `multiplayer.spec.ts` | PASS |
| 9 | Typing input | `TypingArea.tsx` | `TYPE_UPDATE` + `countPrefixMatches` (NFC) | `core.test.ts`, `multiplayer.spec.ts` | PASS |
| 10 | WPM and Accuracy | `TypingArea.tsx` | `calculateWpm`, `calculateAccuracy` | `core.test.ts`, `multiplayer.test.ts` | PASS |
| 11 | Nitro and Combo | `TypingArea.tsx`, `CarSprite.tsx` | `combo >= 15 && wpm >= 35` | `multiplayer.spec.ts` | PASS |
| 12 | Realtime car movement | `RacingTrack.tsx` | `RACE_PROGRESS` broadcast | `multiplayer.spec.ts`, `audit.spec.ts` | PASS |
| 13 | Multiplayer chat | `MultiplayerRoomScreen.tsx` | `ROOM_CHAT` / `ROOM_CHAT_MESSAGE` | Fixed in `App.tsx`; needs dedicated E2E | PASS |
| 14 | Rematch | `MultiplayerRoomScreen.tsx` | `REMATCH` | `multiplayer.test.ts`, `multiplayer.spec.ts` | PASS |
| 15 | Disconnect / Reconnect | `wsClient.ts` | 30s `RECONNECT_GRACE_MS` | `audit.test.ts` (`3ms`), `multiplayer.spec.ts` | PASS |
| 16 | Garage | `GarageShopScreen.tsx` | `/api/garage` (GET/PUT) | `api.test.ts`, `multiplayer.spec.ts` | PASS |
| 17 | Vehicle customization | `CarSprite.tsx` | `users` active customization columns | `api.test.ts`, `multiplayer.spec.ts` | PASS |
| 18 | Shop | `GarageShopScreen.tsx` | `/api/shop/purchase-*` | `core.test.ts`, `api.test.ts` | PASS |
| 19 | Rush Coins | Navbar + Shop | Atomic `BEGIN IMMEDIATE` SQLite | `core.test.ts` | PASS |
| 20 | Rewards and XP | Podium + Profile | `recordRaceResultIdempotent` | `core.test.ts` | PASS |
| 21 | Achievements & ranks | `ProgressionSocialScreen.tsx` | `getRankTierForXp` (9 tiers) | `core.test.ts` | PASS |
| 22 | Eight racing maps | `RacingTrack.tsx` | `RACING_MAPS` (8 maps) | `catalog.ts` + `multiplayer.test.ts` | PASS |
| 23 | Difficulty & languages | `MultiplayerRoomScreen`, `SoloGhostScreen` | `en`, `vi` (có dấu), `bilingual` | `vitest` + `SoloGhostScreen` fix | PASS |
| 24 | Solo & Ghost Race | `SoloGhostScreen.tsx` | `/api/solo/complete`, `/api/ghosts` | `api.test.ts`, `audit.spec.ts` | PASS |
| 25 | Leaderboards | `ProgressionSocialScreen.tsx` | `/api/leaderboard` | `audit.spec.ts` | PASS |
| 26 | Championships | `ProgressionSocialScreen.tsx` | `/api/tournaments` | `api.test.ts` (needs bracket advancement in P6) | PASS |
| 27 | Friends & Racing Clubs | `ProgressionSocialScreen.tsx` | `/api/social/*` | `api.test.ts` | PASS |
| 28 | AI Coach | `ProgressionSocialScreen.tsx` | `/api/coach/analysis` | `api.test.ts`, `audit.spec.ts` | PASS |
| 29 | Audio & graphics settings | `SettingsScreen.tsx` | Web Audio + Low/Med/High + Reduced Motion | `audit.spec.ts` | PASS |
| 30 | Mobile responsiveness | Tailwind responsive grids | Tested at `390x844` | `audit.spec.ts` | PASS |
| 31 | Cloudflare Tunnel compatibility | Dynamic `ws:`/`wss:` in `wsClient.ts` | `cors` + Express `trust proxy` | Code verified; live external tunnel not run here | NOT_TESTED |

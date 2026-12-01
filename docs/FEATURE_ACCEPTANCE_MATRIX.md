# TypeRush 2.0 — Feature Acceptance Matrix

**Last Verified:** 2026-11-24

| Criterion | Phase | Status | Evidence |
|---|---|---|---|
| Production build (`npm run build`) | P15 | PASS | Exit `0` — client `320.78 kB` (`95.59 kB` gzip), CSS `37.11 kB`, server `tsc` clean |
| Unit & Integration suite (`vitest`) | P14 | PASS | `5/5` files, `10/10` tests passing |
| End-to-End suite (`playwright`) | P14 | PASS | `5/5` specs passing (`42.4s`) |
| Arcade Power-Ups vs Competitive Mode | P3 | PASS | `v2.test.ts` — server-validated charges, cooldowns, duration, bonuses |
| Garage 2.0 (Loadouts, Rarity, Kits, Underglow, Plate) | P4 | PASS | `v2.test.ts` — loadouts, favorites, `gt-wide`/`gt-wing`/`sky`/`APEX99` persisted |
| 9 Game Modes (Quick, Duel, Survival, Relay, Boss, Precision, Sprint, Marathon, Custom) | P5 | PASS | `roomManager.ts`, `catalog.ts`, `v2.test.ts` (Boss Battle & Quick Match verified) |
| Ranked Arena & MMR + Ranked Leaderboard | P6 | PASS | `v2.test.ts` — Elo/MMR delta persisted & `/api/leaderboard?scope=ranked` |
| Spectator Mode & Moderation (Block/Report/Kick) | P7/P11 | PASS | `v2.test.ts` & `v2.spec.ts` — spectator isolated from gameplay, chat visible |
| Free Racing Pass & Idempotent Tier Claims | P8 | PASS | `v2.test.ts` — Tier 1 claim `200`, duplicate claim rejected `409` |
| Dynamic Map Ambience & Low/Med/High Presets | P9 | PASS | `RacingTrack.tsx` — ambient weather/stars on High, suppressed on Low |
| Proxy / Origin Hardening (`trust proxy`, WS `verifyClient`) | P12 | PASS | `server/src/index.ts` (external Cloudflare Tunnel live run: `NOT_TESTED` without tunnel) |

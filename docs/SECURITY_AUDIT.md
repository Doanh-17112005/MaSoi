# WEREWOLF ONLINE — SECURITY AUDIT REPORT (PHASE 4)

**Audit Scope:** Verification of hidden-state authorization, raw WebSocket frame inspection, channel isolation, phase/death/forgery guards, authentication/session enforcement, rate limiting, and social block privacy.  
**Regression Run Reference:** `npm test` (`server/tests/security.test.ts` + `server/tests/security.audit.test.ts` + `server/tests/dbRecovery.audit.test.ts`) -> **44/44 tests PASS**; `npm run test:e2e` -> **7/7 tests PASS**.

---

## Summary Matrix

| # | Security Control Audited | Status | Defect Found | Evidence Test File |
|---:|---|---|---|---|
| 1 | Hidden role isolation | **PASS** | None (Human Mod leak covered by DEFECT-01) | `security.test.ts`, `werewolf-multiplayer.spec.ts`, `dbRecovery.audit.test.ts` |
| 2 | Werewolf chat isolation | **PASS** | DEFECT-06 | `security.test.ts`, `security.audit.test.ts` |
| 3 | Dead chat isolation | **PASS** | None | `security.test.ts`, `security.audit.test.ts` |
| 4 | Private role action privacy | **PASS** | DEFECT-01 | `security.test.ts`, `roles.audit.test.ts`, `stress.audit.test.ts` |
| 5 | Spectator restrictions | **PASS** | DEFECT-06 | `security.test.ts`, `security.audit.test.ts` |
| 6 | Unauthorized API requests | **PASS** | None | `security.audit.test.ts` |
| 7 | Forged / malformed / >16KB WS events | **PASS** | None | `security.test.ts`, `security.audit.test.ts` |
| 8 | Duplicate night actions | **PASS** | None | `roles.audit.test.ts` |
| 9 | Forged votes & immutable votes | **PASS** | None | `security.audit.test.ts`, `security.test.ts` |
| 10 | Actions & reactions after death | **PASS** | DEFECT-06 | `security.test.ts`, `security.audit.test.ts`, `engine.unit.test.ts` |
| 11 | Actions outside the correct phase | **PASS** | None | `security.test.ts`, `roles.audit.test.ts`, `engine.unit.test.ts` |
| 12 | Invalid & private room access | **PASS** | DEFECT-08 | `security.audit.test.ts`, `frontend-audit.spec.ts` |
| 13 | Session misuse & duplicate socket replace | **PASS** | DEFECT-09 | `security.audit.test.ts`, `stress.audit.test.ts`, `wsClient.ts` |
| 14 | Chat spam throttling | **PASS** | None | `security.audit.test.ts` |
| 15 | HTTP & WS rate limiting | **PASS** | DEFECT-08 | `security.audit.test.ts`, `server/src/routes/api.ts` |
| 16 | Blocked user restrictions | **PASS** | DEFECT-06 | `security.audit.test.ts`, `server/src/game/roomManager.ts` |

---

## Detailed Security Verification Records

### 1. Hidden Role Isolation
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/security.test.ts` inspected raw WS `ROOM_STATE` frames for all 6 living players and spectator: `seat.role === null` for every alive player and `privateState.moderatorRoles === undefined`; `dbRecovery.audit.test.ts` verified `db1.getCompletedGameDetails(match.gameId).status === 'IN_PROGRESS'` hides role assignments on REST while match is active; `werewolf-multiplayer.spec.ts` & live tunnel script verified `revealed-role-*` DOM count is `0` across all living clients.
- **Relevant source files:** `server/src/game/roomManager.ts`, `server/src/game/werewolfEngine.ts`, `server/src/db.ts`, `server/src/routes/api.ts`
- **Defect description:** Covered alongside `DEFECT-01` for Human Moderator leave.
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`security.test.ts`, `dbRecovery.audit.test.ts`, `werewolf-multiplayer.spec.ts` PASS)

### 2. Werewolf Chat Isolation
- **Status:** `PASS`
- **Actual test evidence:** `security.test.ts` confirmed non-wolves (`villager`, `seer`) and `spectator` raw WS frames never received `PACK_SECRET_TARGET_V`, and Villager sending on `channel: 'werewolf'` returned `ERROR` (`CHAT_FAILED`). `security.audit.test.ts` verified dead Werewolf `wolves[0]` receives `ERROR` (`CHAT_FAILED`) on attempting pack chat at Night 2 and `wolves[0].rawFrames` never receives `ALIVE_WOLF_NIGHT2_SECRET`.
- **Relevant source files:** `server/src/game/roomManager.ts`, `server/src/ws/handler.ts`
- **Defect description:** `DEFECT-06`: Dead Werewolves remained able to send to and receive from the `werewolf` pack channel during active matches.
- **Root cause:** Pack chat ACL in `getAllowedChatForViewer()` and `sendChat()` checked `rp.role` (`werewolf`/`white_werewolf`) without requiring `rp.alive === true` during active play.
- **Fix applied:** Restricted `werewolf` chat delivery, history retrieval, and sending strictly to living packmates (`rp && rp.alive`) during active games.
- **Regression result:** PASS (`security.audit.test.ts` `3111 ms` PASS)

### 3. Dead Chat Isolation
- **Status:** `PASS`
- **Actual test evidence:** `security.test.ts` verified eliminated `villager` sending `GHOST_CHANNEL_ONLY` on `channel: 'dead'` delivered only to dead viewers/permitted context and NEVER appeared in living `seer.rawFrames` or `spectator.rawFrames`.
- **Relevant source files:** `server/src/game/roomManager.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`security.test.ts` PASS)

### 4. Private Role Action Privacy
- **Status:** `PASS`
- **Actual test evidence:** `security.test.ts` confirmed `teammateIds === []` and `Object.keys(wolfVotes) === []` for non-wolves, `tonightWolfVictimId === null` for everyone except Witch during `WITCH_DECISION`, and `seerResults` strictly isolated to the Seer (`roles.audit.test.ts` #3). `stress.audit.test.ts` #8 proved Human Moderator leaving strips `moderatorRoles` from the succeeding host.
- **Relevant source files:** `server/src/game/werewolfEngine.ts`, `server/src/game/roomManager.ts`
- **Defect description:** `DEFECT-01` (Human Moderator disconnect exposed `moderatorRoles` to replacement lobby host).
- **Root cause:** Missing `handleModeratorLeft()` state cleanup on moderator departure.
- **Fix applied:** Added `WerewolfMatch.handleModeratorLeft()` clearing `moderatorId` and `moderatorRoles` on moderator disconnect/leave.
- **Regression result:** PASS (`security.test.ts`, `stress.audit.test.ts` #8 PASS)

### 5. Spectator Restrictions
- **Status:** `PASS`
- **Actual test evidence:** `security.test.ts` and `security.audit.test.ts` verified spectator receives `myRole: null`, `teammateIds: []`, `tonightWolfVictimId: null`, receives zero `werewolf` or `dead` frames, and is rejected with `CHAT_FAILED` when attempting lobby/in-game chat.
- **Relevant source files:** `server/src/game/roomManager.ts`
- **Defect description:** `DEFECT-06`: Public/lobby chat previously did not filter blocked senders for spectators in `sendChat()`.
- **Root cause:** Spectator delivery loop omitted `isUserBlocked` filtering.
- **Fix applied:** Applied blocklist check cleanly to spectator recipients in `sendChat()`.
- **Regression result:** PASS (`security.audit.test.ts` PASS)

### 6. Unauthorized API Requests
- **Status:** `PASS`
- **Actual test evidence:** `security.audit.test.ts` verified `GET /api/auth/me` and `GET /api/profile` without token return HTTP `401`, and tampered Bearer token (`Bearer forged.invalid.signature`) returns HTTP `401`.
- **Relevant source files:** `server/src/routes/api.ts`, `server/src/auth.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`security.audit.test.ts` PASS)

### 7. Forged / Malformed / Oversized WebSocket Events
- **Status:** `PASS`
- **Actual test evidence:** `security.audit.test.ts` verified unauthenticated WS `LIST_ROOMS` -> `ERROR` (`UNAUTHORIZED`), malformed JSON `{not-json` -> `ERROR` (`INVALID_JSON`), oversized `>16KB` payload -> `ERROR` (`PAYLOAD_TOO_LARGE`); `security.test.ts` verified non-host `START_GAME` -> `START_FAILED` and wrong-role action -> `ACTION_FAILED`.
- **Relevant source files:** `server/src/ws/handler.ts`, `server/src/game/roomManager.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`security.audit.test.ts` & `security.test.ts` PASS)

### 8. Duplicate Night Actions
- **Status:** `PASS`
- **Actual test evidence:** `roles.audit.test.ts` #2 verified second `SUBMIT_NIGHT_ACTION` (`werewolf_kill` on `p4` after already submitting on `p3` in the same night) returns `{ ok: false }`; `roles.audit.test.ts` #4 verified 1-potion Witch limits reject second use on subsequent night.
- **Relevant source files:** `server/src/game/werewolfEngine.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`roles.audit.test.ts` PASS)

### 9. Forged Votes
- **Status:** `PASS`
- **Actual test evidence:** `security.audit.test.ts` verified casting a second vote when `allowVoteChange: false` returns `ERROR` (`VOTE_FAILED`); `security.test.ts` and `engine.unit.test.ts` verified dead voters return `VOTE_FAILED` / `{ ok: false }`.
- **Relevant source files:** `server/src/game/werewolfEngine.ts`, `server/src/game/roomManager.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`security.audit.test.ts` & `security.test.ts` PASS)

### 10. Actions After Death
- **Status:** `PASS`
- **Actual test evidence:** `security.test.ts` verified dead villager cannot send `public` chat (`CHAT_FAILED`) or cast day votes (`VOTE_FAILED`); `security.audit.test.ts` verified dead player sending `SEND_REACTION` returns `ERROR` (`REACTION_FAILED`); `roles.audit.test.ts` #5 verified only the specific dead Hunter matching `hunterShooterId` can fire `HUNTER_SHOT`.
- **Relevant source files:** `server/src/game/roomManager.ts`, `server/src/game/werewolfEngine.ts`
- **Defect description:** `DEFECT-06`: Dead players and night-phase players were not blocked from calling `sendReaction()`.
- **Root cause:** `sendReaction()` lacked phase and alive-player validation.
- **Fix applied:** Rejected `sendReaction()` for dead players or non-active-day phases (`REACTION_FAILED`), and filtered blocked senders per recipient.
- **Regression result:** PASS (`security.audit.test.ts` PASS)

### 11. Actions Outside the Correct Phase
- **Status:** `PASS`
- **Actual test evidence:** `roles.audit.test.ts` #4 verified `witch_skip` rejected during Stage 1 `PACK_AND_ROLES`; `security.test.ts` verified `public` chat rejected during `NIGHT`; `engine.unit.test.ts` verified invalid direct `transitionTo('VOTING')` throws and post-`GAME_FINISHED` actions are rejected; `security.audit.test.ts` verified `SEND_REACTION` rejected during `NIGHT`.
- **Relevant source files:** `server/src/game/werewolfEngine.ts`, `server/src/game/roomManager.ts`
- **Defect description:** None beyond `DEFECT-06` reaction phase check
- **Root cause:** N/A
- **Fix applied:** Included in `DEFECT-06`
- **Regression result:** PASS (`npm test` 44/44)

### 12. Invalid / Private Room Access
- **Status:** `PASS`
- **Actual test evidence:** `security.audit.test.ts` created a private room (`isPublic: false`) and verified `GET /api/rooms` returns `[]` and `GET /api/rooms/:code` returns HTTP `404`; `frontend-audit.spec.ts` verified invalid code `BAD123` triggers `ws-error-banner` without state corruption.
- **Relevant source files:** `server/src/game/roomManager.ts`, `server/src/routes/api.ts`
- **Defect description:** `DEFECT-08`: `GET /api/rooms/:code` previously returned room summary metadata even for private rooms (`isPublic: false`).
- **Root cause:** `RoomManager.getPublicRoomSummary()` did not filter out private rooms (`!room.settings.isPublic`).
- **Fix applied:** Updated `getPublicRoomSummary()` to return `null` when `!room.settings.isPublic` so `/api/rooms/:code` returns HTTP `404`.
- **Regression result:** PASS (`security.audit.test.ts` & `frontend-audit.spec.ts` PASS)

### 13. Session Misuse
- **Status:** `PASS`
- **Actual test evidence:** `security.audit.test.ts` confirmed forged JWT/HMAC tokens return `401`; `stress.audit.test.ts` confirmed authenticating a second WS with an active user's token terminates the first socket with code `4001`; `wsClient.ts` prevents displaced socket reconnect loops (`manualClose = true`).
- **Relevant source files:** `server/src/auth.ts`, `server/src/ws/handler.ts`, `client/src/lib/wsClient.ts`
- **Defect description:** `DEFECT-09`: Client auto-reconnect previously fought close code `4001` (`SESSION_REPLACED`) instead of stopping.
- **Root cause:** Missing `4001`/`SESSION_REPLACED` guard on `manualClose` in `wsClient.ts`.
- **Fix applied:** Set `this.manualClose = true` on `SESSION_REPLACED` and close code `4001`.
- **Regression result:** PASS (`stress.audit.test.ts` #7 & `npm run test:e2e` PASS)

### 14. Chat Spam
- **Status:** `PASS`
- **Actual test evidence:** `security.audit.test.ts` sent 6 consecutive `SEND_CHAT` messages rapidly -> rate limiter rejected burst with `ERROR` (`CHAT_FAILED`).
- **Relevant source files:** `server/src/game/roomManager.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`security.audit.test.ts` PASS)

### 15. Rate Limiting (HTTP & WebSocket)
- **Status:** `PASS`
- **Actual test evidence:** `security.audit.test.ts` test 2 sent 35 rapid `POST /api/auth/login` requests and observed HTTP `429`; `server/src/routes/api.ts` applies `authLimiter` (30 req / 60s) on `/auth/*` and `mutationLimiter` (40 req / 60s) on `PUT /profile` and all `/social/*` mutating endpoints; WS enforces invalid JSON / >16KB payload bounds and chat spam throttling.
- **Relevant source files:** `server/src/routes/api.ts`, `server/src/ws/handler.ts`
- **Defect description:** `DEFECT-08`: Mutating REST routes (`/profile` update and `/social/*` friend/block/report endpoints) lacked rate limiting.
- **Root cause:** Rate-limiter middleware was originally attached only to `/auth/register` and `/auth/login`.
- **Fix applied:** Added `mutationLimiter = createRateLimiter(40, 60_000)` to `PUT /profile`, `/social/friends/request`, `/social/friends/accept`, `/social/block`, and `/social/report`.
- **Regression result:** PASS (`security.audit.test.ts` PASS)

### 16. Blocked User Restrictions
- **Status:** `PASS`
- **Actual test evidence:** `security.audit.test.ts` had `villager` block `seer` via `POST /api/social/block`; `seer` then sent `BLOCKED_USER_MSG_CHECK` -> living `guard` received it, whereas `villager.rawFrames` never contained `BLOCKED_USER_MSG_CHECK`. `roomManager.ts` also blocks room invitations (`sendRoomInvite`) and reactions (`sendReaction`) from blocked senders.
- **Relevant source files:** `server/src/game/roomManager.ts`, `server/src/routes/api.ts`
- **Defect description:** `DEFECT-06`: Blocked-sender filtering omitted spectator recipients in `sendChat()`, omitted recipients in `sendReaction()`, and allowed `sendRoomInvite()` from blocked senders.
- **Root cause:** Blocklist checks were applied only to active room players in `sendChat()`.
- **Fix applied:** Extended bidirectional block checks to spectators in `sendChat()`, all recipients in `sendReaction()`, and `sendRoomInvite()` in `roomManager.ts`.
- **Regression result:** PASS (`security.audit.test.ts` PASS)

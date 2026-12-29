# WEREWOLF ONLINE — MULTIPLAYER STRESS & RELIABILITY REPORT (PHASE 3)

**Test Methodology Notice:** All concurrency, scale, disconnect, and throughput tests in this phase executed against the **real Express + WebSocket (`ws`) + RoomManager + SQLite backend** using **automated independent WebSocket client connections** (`server/tests/stress.audit.test.ts` + `server/tests/room.integration.test.ts`) and **real headless Chromium instances** (`e2e/werewolf-multiplayer.spec.ts` + Cloudflare Tunnel verification). Automated test clients are explicitly identified as test clients and are never presented as human users.

**Observed Final Regression Run (`npm test`, `vitest run` in `D:\xe`):**
- **Total suite result:** 8/8 test files passed, **44/44 tests PASS** (`25.18s`).
- **`server/tests/stress.audit.test.ts`:** **8/8 tests PASS** (`22,118ms`).

---

## Throughput, CPU, Memory & State Consistency Measurements

Metrics below were recorded verbatim from `server/tests/stress.audit.test.ts` (`task-471`) running full synchronized matches (`AUTH` -> `CREATE_ROOM`/`JOIN_ROOM` -> `SET_READY` -> `START_GAME` -> concurrent Night actions -> Witch advance -> `DISCUSSION` -> alive-count cross-client equality check):

| Scenario (Automated Clients) | Match Elapsed | Total Server->Client WS Msgs | Node CPU (user / sys) | Heap Delta | Alive State Consistency | Status |
|---|---:|---:|---:|---:|---|---|
| 4 independent WS clients (`4P`) | `2505 ms` | `46` | `453 ms` / `109 ms` | `+4.24 MB` | `aliveCounts.size === 1` | **PASS** |
| 6 independent WS clients (`6P`) | `2543 ms` | `105` | `453 ms` / `109 ms` | `-1.07 MB` | `aliveCounts.size === 1` | **PASS** |
| 8 independent WS clients (`8P`) | `2752 ms` | `164` | `593 ms` / `141 ms` | `+5.64 MB` | `aliveCounts.size === 1` | **PASS** |
| 12 independent WS clients (`12P`) | `3084 ms` | `342` | `906 ms` / `94 ms` | `-0.19 MB` | `aliveCounts.size === 1` | **PASS** |
| 16 independent WS clients (`16P`) | `3550 ms` | `568` | `1266 ms` / `266 ms` | `-4.32 MB` | `aliveCounts.size === 1` | **PASS** |
| 20 independent WS clients (`20P`) | `3766 ms` | `830` | `1391 ms` / `328 ms` | `+2.50 MB` | `aliveCounts.size === 1` | **PASS** |

*(Note: Full Vitest test durations per bracket including in-memory SQLite server boot/teardown: 4P `2573 ms`, 6P `2560 ms`, 8P `2765 ms`, 12P `3095 ms`, 16P `3566 ms`, 20P `3786 ms`.)*

---

## Scenario-by-Scenario Audit Details

### 1. Player Scaling (4, 6, 8, 12, 16, 20 Independent WS Clients)
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/stress.audit.test.ts` parameterized `it.each([4, 6, 8, 12, 16, 20])` passed all 6 brackets (`2505 ms`–`3766 ms`), with O(N²) filtered room broadcast scaling cleanly (`46` to `830` WS frames per match) and identical `alive` counts across every client.
- **Relevant source files:** `server/src/game/roomManager.ts`, `server/src/ws/handler.ts`, `server/src/game/werewolfEngine.ts`
- **Defect description:** `DEFECT-03` originally risked stalling Stage 1 when White Werewolf appeared in larger compositions (`16P`/`20P`) unless betrayal/`skip` was handled properly.
- **Root cause:** Fixed in `DEFECT-03` (White Werewolf even-night action completion) and test client action loop.
- **Fix applied:** See `DEFECT-03` in `ROLE_ACCEPTANCE_MATRIX.md`.
- **Regression result:** PASS (all 6 scaling tests PASS)

### 2. Multiple Simultaneous Rooms
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/stress.audit.test.ts` test `handles 5 simultaneous rooms (20 concurrent clients)...` created 5 independent 4-player rooms (`instance.roomManager.getRoomCount() === 5`, `getConnectedPlayerCount() === 20`), verified isolated room codes and chat (`werewolf-multiplayer.spec.ts` also verified 2 live browser rooms with zero cross-room chat leak).
- **Relevant source files:** `server/src/game/roomManager.ts`, `server/tests/stress.audit.test.ts`, `e2e/werewolf-multiplayer.spec.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`stress.audit.test.ts` `1837 ms`, `werewolf-multiplayer.spec.ts` `10.1 s`)

### 3. Rapid Join / Leave & Room Cleanup
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/stress.audit.test.ts` sent `LEAVE_ROOM` across all 20 connected clients immediately after room formation -> `instance.roomManager.getRoomCount()` reached `0` cleanly within `120 ms` (`1837 ms` total test).
- **Relevant source files:** `server/src/game/roomManager.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`stress.audit.test.ts` PASS)

### 4. Host & Human Moderator Disconnection
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/room.integration.test.ts` verified lobby Host transfer and host-only moderation; `server/tests/stress.audit.test.ts` test 8 verified Human Moderator (`mod_host`) leaving mid-match transfers lobby host to `mod_p1`, clears `moderatorId === null`, and strips `privateState.moderatorRoles === undefined`.
- **Relevant source files:** `server/src/game/roomManager.ts`, `server/src/game/werewolfEngine.ts`
- **Defect description:** `DEFECT-01`: Removing a Human Moderator transferred room `hostId` without clearing `match.moderatorId`, exposing `moderatorRoles` to the new host and risking paused/human-driven phase stalls.
- **Root cause:** `roomManager` did not notify `WerewolfMatch` on moderator departure to clear `moderatorId` and fall back to automated timers.
- **Fix applied:** Added `WerewolfMatch.handleModeratorLeft()` and triggered automated phase scheduling when moderator disconnects/leaves.
- **Regression result:** PASS (`stress.audit.test.ts` `1934 ms` PASS)

### 5. Player Disconnection During Night & Voting
- **Status:** `PASS`
- **Actual test evidence:** `stress.audit.test.ts` test 8 disconnected a Night participant (`rejoined.ws.close()`), waited past grace period, and verified automatic forfeit (`alive === false` or `GAME_FINISHED` cleanly reached). `roomManager.ts` `handleDisconnectForfeit()` also cleans up `currentVotes`/`skipDiscussionVoters` and calls `haveAllAliveVoted()` / `isSkipDiscussionMajorityReached()` / `checkAutoAdvanceAfterForfeit()`.
- **Relevant source files:** `server/src/game/roomManager.ts`, `server/src/game/werewolfEngine.ts`
- **Defect description:** `DEFECT-02`: `checkAutoAdvanceAfterForfeit()` checked `!match.players.get(hunterShooterId)?.alive`, causing any unrelated forfeit during `HUNTER_SHOT` to cancel the Hunter's shot; Voting/Discussion forfeit also previously lacked majority/all-voted cleanup & auto-advance checks.
- **Root cause:** Inverted liveness check on already-dead `hunterShooterId` and missing vote-map prune on forfeit.
- **Fix applied:** Restricted `HUNTER_SHOT` forfeit cancellation strictly to `forfeitedUserId === match.hunterShooterId || match.getAlivePlayers().length === 0`, pruned `currentVotes`/`skipDiscussionVoters`, and added `haveAllAliveVoted()` and `isSkipDiscussionMajorityReached()`.
- **Regression result:** PASS (`stress.audit.test.ts` #8 PASS)

### 6. Reconnection Before and After 60-Second Grace Period
- **Status:** `PASS`
- **Actual test evidence:** Production default `reconnectGraceMs` is `60_000 ms` (`server/src/game/roomManager.ts`). `stress.audit.test.ts` #8 booted with `{ reconnectGraceMs: 400, lobbyDisconnectGraceMs: 250 }` (configurable `roomOptions` added via `DEFECT-08`): reconnecting at `100 ms` (< grace) restored exact room state with `alive === true`, while staying disconnected `> 450 ms` (> grace) triggered clean forfeit (`alive === false` or `GAME_FINISHED`). `werewolf-multiplayer.spec.ts` #1 and #2 also verified live Chromium mid-night & lobby `page.reload()` reconnections preserving role & room code.
- **Relevant source files:** `server/src/game/roomManager.ts`, `server/src/index.ts`, `client/src/lib/wsClient.ts`, `e2e/werewolf-multiplayer.spec.ts`
- **Defect description:** `DEFECT-08` (no test seam for fast grace-window verification without sleeping 60s) and `DEFECT-09` (client WS could drop commands issued right after `page.reload()` before `AUTH_OK` completed).
- **Root cause:** Fixed grace timeout constant without options override; `wsClient.ts` dropped/sent commands before `AUTH_OK` completed.
- **Fix applied:** Added optional `roomOptions?: RoomManagerOptions` in `createAppServer()`/`RoomManager`; added `isAuthed` + `pendingQueue` flushed upon `AUTH_OK` in `client/src/lib/wsClient.ts`.
- **Regression result:** PASS (`stress.audit.test.ts`, `werewolf-multiplayer.spec.ts`, `frontend-audit.spec.ts` all PASS)

### 7. Duplicate Connections
- **Status:** `PASS`
- **Actual test evidence:** `stress.audit.test.ts` #7 authenticated a second WebSocket with `clients[0].token` while `clients[0]` remained in a room -> older socket immediately closed with code `4001` (`SESSION_REPLACED`), and newer socket received full synced `ROOM_STATE` (`code === roomCodes[0]`).
- **Relevant source files:** `server/src/game/roomManager.ts`, `server/src/ws/handler.ts`, `client/src/lib/wsClient.ts`
- **Defect description:** `DEFECT-09`: Client browser tabs displaced by `SESSION_REPLACED` (`4001`) previously treated the close as transient and auto-reconnected, creating a two-tab ping-pong loop.
- **Root cause:** `wsClient.ts` did not set `this.manualClose = true` upon receiving `SESSION_REPLACED` or WebSocket close code `4001`.
- **Fix applied:** Marked `this.manualClose = true` on `SESSION_REPLACED` and close code `4001` inside `client/src/lib/wsClient.ts`.
- **Regression result:** PASS (`stress.audit.test.ts` #7 PASS, `npm run build` PASS)

### 8. Server Restart Recovery
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/dbRecovery.audit.test.ts` opened SQLite DB, recorded one finished match + one active `IN_PROGRESS` session, closed `db1`, opened `db2` simulating restart -> orphaned `IN_PROGRESS` session automatically transitioned to `ABORTED` with `ended_at` timestamp, `rooms` rows marked `CLOSED`, finished match records intact, `PRAGMA integrity_check === 'ok'`, and `PRAGMA foreign_key_check === []`. (Active in-memory matches are intentionally aborted rather than resumed post-restart.)
- **Relevant source files:** `server/src/db.ts`, `server/src/index.ts`, `server/tests/dbRecovery.audit.test.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`dbRecovery.audit.test.ts` `553 ms` PASS)

### 9. Concurrent Actions
- **Status:** `PASS`
- **Actual test evidence:** `stress.audit.test.ts` submitted Stage 1 night actions concurrently via `Promise.all(...)` across up to 20 simultaneous clients, then verified Witch Stage 2 advance and unanimous transition to `DISCUSSION` with identical living-player sets across all connected clients (`aliveCounts.size === 1`).
- **Relevant source files:** `server/src/game/werewolfEngine.ts`, `server/src/game/roomManager.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`stress.audit.test.ts` all 8 tests PASS)

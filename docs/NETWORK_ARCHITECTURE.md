# Werewolf Online — Network & Security Architecture

## 1. Protocol Stack

- **Transport**: TCP/IP
- **HTTP REST (`/api/*`)**: Express 5 (`app.set('trust proxy', 1)` for Cloudflare / Nginx proxy headers)
- **Realtime Transport (`/ws`)**: RFC 6455 WebSockets (`ws` 8.18.1), automatically selecting `wss://` over `https://`
- **Persistence**: SQLite (`node:sqlite` `DatabaseSync`, WAL mode, `foreign_keys = ON`, `BEGIN IMMEDIATE` transactions)

---

## 2. Game State Machine

```mermaid
stateDiagram-v2
    [*] --> LOBBY: CREATE_ROOM
    LOBBY --> ROLE_ASSIGNMENT: START_GAME (Host + Valid Composition)
    ROLE_ASSIGNMENT --> NIGHT: roleRevealSeconds elapsed
    NIGHT --> NIGHT_RESOLUTION: All actors done or timer expired
    NIGHT_RESOLUTION --> HUNTER_SHOT: Hunter died (eligible rule)
    NIGHT_RESOLUTION --> DAY_ANNOUNCEMENT: No Hunter shot
    HUNTER_SHOT --> DAY_ANNOUNCEMENT: After night shot
    HUNTER_SHOT --> WIN_CHECK: After day shot
    DAY_ANNOUNCEMENT --> WIN_CHECK: Victory detected
    DAY_ANNOUNCEMENT --> DISCUSSION: dawnSeconds elapsed
    DISCUSSION --> VOTING: Majority skip or timer elapsed
    VOTING --> VOTE_RESOLUTION: All alive voted or timer elapsed
    VOTE_RESOLUTION --> VOTING: Tie (revote rule, 1st tie)
    VOTE_RESOLUTION --> HUNTER_SHOT: Hunter voted out
    VOTE_RESOLUTION --> WIN_CHECK: Resolution complete
    WIN_CHECK --> NIGHT: No winner yet (round + 1)
    WIN_CHECK --> GAME_FINISHED: Winner determined
    GAME_FINISHED --> LOBBY: REMATCH (Host)
```

---

## 3. Role Information Isolation & Anti-Cheat

- **Sanitized Per-Recipient Views**: `RoomManager.broadcastState()` invokes `WerewolfMatch.buildPrivateState(viewerId)` individually per socket. No player ever receives another living player's `role`, `seerResults`, `witchPotions`, or `tonightWolfVictimId`.
- **Spectator Isolation**: Spectators receive `EMPTY_PRIVATE_STATE` and cannot view `werewolf` or `dead` chat channels.
- **Human Moderator Rule**: Hidden `moderatorRoles` are populated **exclusively** when `settings.moderatorMode === 'human'` and `viewerId === match.moderatorId` (a non-playing seat). Playing hosts never receive `moderatorRoles`.
- **Chat Channel Isolation**: `RoomManager.sendChat()` validates sender role/alive/phase permissions and delivers `werewolf` and `dead` messages only to eligible sockets (also filtering blocked user IDs per recipient).
- **In-Progress Game API Protection**: `GET /api/games/:id` returns HTTP `403` while `game_sessions.status === 'IN_PROGRESS'`, exposing full role assignments and night-by-night history only after `status === 'FINISHED'`.

---

## 4. Rate Limiting, Reconnection & Restart Recovery

- **WebSocket Protections**: 60 messages/second per socket limit, 16KB frame limit, 15s WS ping/pong heartbeat, 5s client RTT `PING`/`PONG`, per-member chat burst limit (5 messages / 5s) and reaction limit (3 reactions / 3s).
- **Single Session Enforcement**: Re-authenticating with the same user account closes stale sockets (`SESSION_REPLACED`) and rebinds the active room connection.
- **Reconnection Grace Window**: Disconnected players retain their seat, role, and alive status for `60s` (`RECONNECT_GRACE_MS = 60000`) during active matches and `10s` in lobby.
- **Server Restart Recovery**: Completed match history, stats, role statistics, achievements, and social records persist in SQLite. On server boot, `AppDatabase.markOrphanedGamesAborted()` transitions any interrupted `IN_PROGRESS` sessions to `ABORTED` cleanly.

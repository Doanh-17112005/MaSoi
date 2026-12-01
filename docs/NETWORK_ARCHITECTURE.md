# TypeRush — Network Architecture (Computer Networking Reference)

## 1. Implemented Protocol Stack
- **Transport Layer:** TCP/IP
- **Application Layer (Control/REST):** HTTP/1.1 (HTTPS in production) via Express
- **Application Layer (Realtime):** WebSocket (RFC 6455) over HTTP `101 Switching Protocols` Upgrade (`ws://` / `wss://`)
- **Serialization:** UTF-8 JSON frames with `type` discriminator

*(Note: TypeRush uses TCP + HTTP + WebSocket exclusively. It does not use UDP, WebRTC, or MQTT.)*

## 2. Architecture Diagram
```mermaid
flowchart LR
    C1["Client Browser 1 (React + WS)"] <-->|"HTTP REST + WebSocket (TCP)"| S["TypeRush Server (Express + ws)"]
    C2["Client Browser 2 (React + WS)"] <-->|"HTTP REST + WebSocket (TCP)"| S
    C5["Client Browser 5 (React + WS)"] <-->|"HTTP REST + WebSocket (TCP)"| S
    S <--> RM["RoomManager & RaceEngine (Authoritative State)"]
    RM <--> DB["SQLite (node:sqlite WAL)"]
```

## 3. Race State Machine
```mermaid
stateDiagram-v2
    [*] --> WAITING: CREATE_ROOM
    WAITING --> COUNTDOWN: START_RACE (Host, >=2 players, all ready)
    COUNTDOWN --> RACING: Server timer (3.5s)
    RACING --> FINISHED: All connected players finish
    FINISHED --> WAITING: REMATCH
    WAITING --> [*]: Last player leaves
```

## 4. Client/Server Sequence Diagram
```mermaid
sequenceDiagram
    participant H as Host Client
    participant S as Server (ws)
    participant G as Guest Client
    H->>S: AUTH { token }
    S-->>H: AUTH_OK { user, serverTime }
    H->>S: CREATE_ROOM { mapId, difficulty }
    S-->>H: ROOM_STATE { code, state: WAITING }
    G->>S: JOIN_ROOM { code }
    S-->>H: ROOM_STATE { players: [H, G] }
    S-->>G: ROOM_STATE { players: [H, G] }
    G->>S: SET_READY { ready: true }
    H->>S: START_RACE
    S-->>H: RACE_COUNTDOWN { raceId, countdownEndsAt, paragraph }
    S-->>G: RACE_COUNTDOWN { raceId, countdownEndsAt, paragraph }
    Note over S: 3.5s authoritative countdown
    S-->>H: RACE_STARTED { startedAt }
    S-->>G: RACE_STARTED { startedAt }
    H->>S: TYPE_UPDATE { raceId, typedText }
    S-->>H: RACE_PROGRESS { players }
    S-->>G: RACE_PROGRESS { players }
    S-->>H: RACE_FINISHED { results }
    S-->>G: RACE_FINISHED { results }
```

## 5. Heartbeat, Latency & Reconnection
- **WebSocket Ping/Pong:** Server pings every 15s and terminates dead sockets that miss a pong.
- **Application Latency:** Client sends `{ type: "PING", clientTime }` every 5s; server replies `{ type: "PONG", clientTime, serverTime }` so the client computes exact RTT in milliseconds.
- **Reconnection Policy:** Disconnected players in an active race are retained for a 30s grace window (`RECONNECT_GRACE_MS = 30000`) and automatically restored to their room and validated progress upon re-authenticating.

## 6. Example Real Payloads
```json
// Client -> Server
{ "type": "TYPE_UPDATE", "raceId": "f47ac10b-58cc-4372-a567-0e02b2c3d479", "typedText": "Precision beats", "keystrokeDelta": 1, "hadError": false }

// Server -> Client
{ "type": "RACE_PROGRESS", "raceId": "f47ac10b-58cc-4372-a567-0e02b2c3d479", "players": [{ "id": "u1", "typedLength": 15, "progress": 11.2, "wpm": 74, "accuracy": 100, "combo": 15, "nitroActive": true, "finished": false, "finishTimeMs": null, "rank": null }], "serverTime": 1732258012345 }
```

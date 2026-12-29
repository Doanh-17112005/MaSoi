# Werewolf Online — Ma Sói Online

A complete, server-authoritative real-time multiplayer **Werewolf (Ma Sói)** social deduction web game supporting English and Vietnamese, 4–20 players per room, 13 roles (7 Core + 6 Expansion), interactive tutorial, and internet play over LAN or Cloudflare Tunnel.

---

## Core Features

- **Server-Authoritative Game Engine (`WerewolfMatch`)**:
  - Deterministic state machine (`LOBBY -> ROLE_ASSIGNMENT -> NIGHT -> NIGHT_RESOLUTION -> HUNTER_SHOT -> DAY_ANNOUNCEMENT -> DISCUSSION -> VOTING -> VOTE_RESOLUTION -> WIN_CHECK -> GAME_FINISHED`).
  - Cryptographically fair role shuffling (`crypto.randomInt`) and strict per-viewer state sanitization (`buildPrivateState`, channel-isolated chat, zero hidden-role leaks to living players or spectators).
- **13 Implemented Roles**:
  - **Core (7)**: Villager (*Dân Làng*), Werewolf (*Ma Sói*), Seer (*Tiên Tri*), Witch (*Phù Thủy*), Hunter (*Thợ Săn*), Guard (*Bảo Vệ*), Cupid (*Thần Tình Yêu*).
  - **Expansion (6)**: Elder (*Già Làng*), Mayor (*Thị Trưởng*), Jester (*Thằng Ngố*), Serial Killer (*Sát Nhân Hàng Loạt*), White Werewolf (*Sói Trắng*), Bodyguard (*Vệ Sĩ*).
- **5 Game Modes & Flexible Rules**:
  - Classic, Beginner, Advanced, Chaos, and Custom modes.
  - Automated Server Moderator or Non-Playing Human Moderator (with pause/resume, phase advance, announcements, and tie-breaking).
  - Public & Private 6-character rooms, shareable invite links (`/?join=CODE`), Quick Match, Spectator mode, Reconnection (60s active-game grace window).
- **Bilingual UI & Interactive Beginner Academy**:
  - Full English and Vietnamese localization.
  - 20-chapter Beginner Handbook + Interactive Practice Match with clearly labeled `[TUTORIAL BOT]` practice opponents.
- **Persistence & Social**:
  - SQLite (`node:sqlite` WAL) persistence for accounts, profiles, lifetime stats, per-role statistics, achievements, friends, room invitations, blocks, reports, and complete match history.

---

## Quick Start

```bash
cp .env.example .env
npm install
npm run dev
```

- Frontend dev server: `http://127.0.0.1:5173`
- Backend HTTP + WebSocket server: `http://127.0.0.1:3001` (`ws://127.0.0.1:3001/ws`)

### Production Build & Start

```bash
npm run build
npm start
```

---

## Testing

```bash
npm test      # Vitest unit, integration & security suites
npm run test:e2e  # Playwright real multi-browser E2E suites
```

---

## Documentation Index

- [Game Rules Specification](docs/GAME_RULES.md)
- [Network & Security Architecture](docs/NETWORK_ARCHITECTURE.md)
- [Deployment & Cloudflare Tunnel Guide](docs/DEPLOYMENT.md)
- [Migration Audit](docs/WEREWOLF_MIGRATION_AUDIT.md)
- [Test & Acceptance Report](docs/TEST_REPORT.md)

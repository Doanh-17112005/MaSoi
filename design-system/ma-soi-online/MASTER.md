# Design System: Ma Sói Online (Werewolf Online)

Synthesized from the **UI/UX Pro Max** design intelligence database, **Frontend Design**, and **Taste Skill** principles for a real-time multiplayer social deduction tabletop application (4–20 players).

---

## 1. Visual Direction & Scope Boundaries
- **Post-Login Village Hub & Chronicle (`Home`, `Lobby`, `RoleGuide`, `Profile`, `Social`, `Settings`, `Results`, `Learn` handbook):** **Salem Tavern & Moonlit Chronicle** — warm dark-oak surfaces, recessed timber wells, stamped brass borders, burnished gold primary actions, blood-moon crimson tactical triggers, and editorial display serif headings.
- **Preserved Specialized Experiences:**
  - `AuthScreen`: Classic **Retro Pixel-Sky** login/register window with selectable 8-scene pixel sky backdrop (`pixel-window`, `RetroSettingsModal`).
  - `GameRoomScreen` & `LearnToPlayScreen` (Active Practice Stage): Classic **Town of Salem** panoramic village stage (`TownVillageStage`) and translucent wood/parchment HUD overlays.

---

## 2. Semantic Color Tokens (`:root`)
| Token | Hex | Role | Notes |
|---|---|---|---|
| `--salem-bg` | `#17120d` | Canvas Obsidian | Deep charcoal oak backdrop |
| `--salem-surface` | `#271e15` | Card Timber | Primary elevated panel surface |
| `--salem-surface-elevated` | `#31251a` | Active Panel | Hero/modal gradient top |
| `--salem-well` | `#1d150e` | Recessed Well | Inputs, stat cells, chat entries |
| `--salem-border` | `#5e472d` | Carved Oak Border | Primary structural outline |
| `--salem-border-bright` | `#9e7b49` | Stamped Brass | Hover/active & plaque highlight |
| `--salem-gold` | `#e4ac34` | Lantern Gold | Primary CTA & focus indicator (`#1c1208` ink, > 7:1 contrast) |
| `--salem-crimson` | `#b82b2b` | Blood Moon Crimson | Competitive action / Join / Start CTA (`#ffffff` ink) |
| `--salem-ivory` | `#f5ebd6` | Aged Ivory | Primary body text |
| `--salem-muted` | `#c4b08e` | Parchment Muted | Secondary metadata & labels |

---

## 3. Typography Hierarchy (Vietnamese-Complete)
- **Editorial Chronicle Display (`.font-chronicle`):** `Playfair Display` (weights 700–900) — full Vietnamese diacritic support; reserved for main screen titles, lobby room names, and victory announcements.
- **UI Body & Navigation:** `Be Vietnam Pro` (weights 400–800) — high-legibility geometric humanist sans-serif across labels, forms, chat, and controls.
- **Monospace Telemetry & Codes:** `JetBrains Mono` — used strictly for room codes (`6-CHAR`), ping/latency readouts (`ms`), counters, and timers.

---

## 4. Accessibility & Interaction Contract (WCAG Priority)
1. **Focus Visibility:** Never strip outlines without replacement. All interactive elements (`button`, `a`, `input`, `select`, `textarea`, `[tabindex]`) show a high-contrast `2px solid var(--salem-gold)` ring on `:focus-visible`.
2. **Modal Focus Management:** `RetroSettingsModal` moves keyboard focus inside on open, traps `Tab` / `Shift+Tab`, closes on `Escape`, and restores focus to the triggering element on close.
3. **Interactive Affordance:** Enabled buttons, selects, and checkbox labels enforce `cursor: pointer`; transitions are subtle (`150–180ms`) and disabled globally when `.reduced-motion` or `prefers-reduced-motion: reduce` is active.
4. **Zero Legacy Mismatch:** No cold slate-grey (`#27292d` / `#2a2c30`) or neon magenta (`#ff4d8d` / `#ff5a96`) tokens remain outside `AuthScreen` or explicit Faction colors.

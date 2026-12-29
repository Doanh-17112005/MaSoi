# WEREWOLF ONLINE — ROLE ACCEPTANCE MATRIX (PHASE 1)

**Audit Scope:** Verification of all 13 implemented roles (7 Core + 6 Expansion) across 12 required functional criteria: Assignment, Private Role Visibility, Team Information, Legal Actions, Illegal Actions, Action Timing, Target Validation, Death Behavior, Special Ability, Victory Condition, Reconnection, and Game History.  
**Regression Run Reference:** `npm test` (`vitest run`, `server/tests/roles.audit.test.ts` + `engine.unit.test.ts` + `room.integration.test.ts` + `stress.audit.test.ts` + `dbRecovery.audit.test.ts`) -> **8/8 files, 44/44 tests PASS**; `npm run test:e2e` (`playwright test`) -> **7/7 tests PASS**.

---

## Summary Matrix

| # | Role ID | Category | Alignment / Team | Overall Status | Primary Verification Evidence | Defects Found |
|---:|---|---|---|---|---|---|
| 1 | `villager` | Core | Village | **PASS** | `roles.audit.test.ts` #1, `werewolf-multiplayer.spec.ts` | None |
| 2 | `werewolf` | Core | Werewolf | **PASS** | `roles.audit.test.ts` #2, `security.audit.test.ts` | DEFECT-01, DEFECT-06 |
| 3 | `seer` | Core | Village | **PASS** | `roles.audit.test.ts` #3, `dbRecovery.audit.test.ts` | None |
| 4 | `witch` | Core | Village | **PASS** | `roles.audit.test.ts` #4, `edgeCases.audit.test.ts` #2 | None |
| 5 | `hunter` | Core | Village | **PASS** | `roles.audit.test.ts` #5, `edgeCases.audit.test.ts` #4, `stress.audit.test.ts` | DEFECT-02, DEFECT-05 |
| 6 | `guard` | Core | Village | **PASS** | `roles.audit.test.ts` #6, `edgeCases.audit.test.ts` #3, #7 | None |
| 7 | `cupid` | Core | Village | **PASS** | `roles.audit.test.ts` #7, `edgeCases.audit.test.ts` #1, #4 | DEFECT-07 |
| 8 | `elder` | Expansion | Village | **PASS** | `roles.audit.test.ts` #8 | DEFECT-07 |
| 9 | `mayor` | Expansion | Village | **PASS** | `roles.audit.test.ts` #9, #8 | DEFECT-07 |
| 10 | `jester` | Expansion | Jester (Solo) | **PASS** | `roles.audit.test.ts` #10 | None |
| 11 | `serial_killer` | Expansion | Serial Killer (Solo) | **PASS** | `roles.audit.test.ts` #11, `edgeCases.audit.test.ts` #1, #6 | None |
| 12 | `white_werewolf` | Expansion | White Werewolf (Solo) | **PASS** | `roles.audit.test.ts` #12 | DEFECT-03, DEFECT-04 |
| 13 | `bodyguard` | Expansion | Village | **PASS** | `roles.audit.test.ts` #13, `edgeCases.audit.test.ts` #3 | DEFECT-04 |

---

## Detailed Role-by-Role Acceptance Records

### 1. Villager (`villager`)
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/roles.audit.test.ts` test `1. Villager` verified `myRole === 'villager'`, `myTeam === 'village'`, public players expose `role: null` while alive, `allowedActions === []`, `submitNightAction('p1', 'seer_investigate', 'p2').ok === false`, valid daytime vote on `p2`, Village victory (`won === true`), and voter attribution in `summary.roundHistory[0].votes`. Night/lobby reconnect and persistence covered across `stress.audit.test.ts` (pre-grace reconnect keeping alive state), `werewolf-multiplayer.spec.ts` (mid-night browser reload preserving role), and `dbRecovery.audit.test.ts`.
- **Relevant source files:** `shared/roles.ts`, `server/src/game/werewolfEngine.ts`, `server/src/game/roomManager.ts`, `client/src/screens/GameRoomScreen.tsx`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`npm test` 44/44, `npm run test:e2e` 7/7)

### 2. Werewolf (`werewolf`)
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/roles.audit.test.ts` test `2. Werewolf` verified pack `teammateIds` visibility (`['p2']`), packmate-attack rejection (`submitNightAction('p1', 'werewolf_kill', 'p2').ok === false`), duplicate night action rejection, and Werewolf parity win (`2` wolves vs `2` villagers -> `winningTeam === 'werewolf'`). Pack chat secrecy and dead-wolf pack isolation verified in `server/tests/security.test.ts` and `server/tests/security.audit.test.ts`. Reconnect/persistence verified in `werewolf-multiplayer.spec.ts` and `dbRecovery.audit.test.ts`.
- **Relevant source files:** `shared/roles.ts`, `server/src/game/werewolfEngine.ts`, `server/src/game/roomManager.ts`, `server/src/ws/handler.ts`
- **Defect description:** `DEFECT-01` (Human Moderator disconnect could leak `moderatorRoles` upon host reassignment) and `DEFECT-06` (Dead Werewolves could still read/send messages in the private `werewolf` chat channel during active matches).
- **Root cause:** `DEFECT-01`: Removing a human moderator transferred room host without clearing `match.moderatorId` or falling back to automated phase timers. `DEFECT-06`: `getAllowedChatForViewer()` and `sendChat()` checked role membership without verifying `rp.alive`.
- **Fix applied:** `DEFECT-01`: Added `WerewolfMatch.handleModeratorLeft()` and invoked it on moderator leave/forfeit in `roomManager.ts`. `DEFECT-06`: Restricted `werewolf` channel access and history visibility to living packmates (`rp && rp.alive`) during active games.
- **Regression result:** PASS (`security.audit.test.ts` verified dead wolf blocked with `CHAT_FAILED` and omitted from `ALIVE_WOLF_NIGHT2_SECRET` frames; `stress.audit.test.ts` verified `moderatorRoles === undefined` after moderator disconnect).

### 3. Seer (`seer`)
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/roles.audit.test.ts` test `3. Seer` verified `exact_role` investigation (`p3 -> jester`), self-investigation rejection (`p1 -> p1` -> `false`), private `seerResults` isolation (`p3` receives `[]`), and Village victory. `server/tests/engine.unit.test.ts` verified `alignment` investigation (`evil` for wolf) and Elder curse disabling Seer ability. `server/tests/dbRecovery.audit.test.ts` verified `true_sight` achievement and SQLite persistence across restart.
- **Relevant source files:** `shared/roles.ts`, `server/src/game/werewolfEngine.ts`, `server/src/db.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`npm test` 44/44)

### 4. Witch (`witch`)
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/roles.audit.test.ts` test `4. Witch` verified stage-2 timing (`witch_skip` rejected during `PACK_AND_ROLES`, unlocked at `WITCH_DECISION`), exclusive `tonightWolfVictimId` visibility (`p3` for Witch, `null` for others), 1-use Healing Potion preventing wolf kill, 1-use Poison Potion eliminating Werewolf on Night 2 (while second heal is rejected), Village victory, and `witch_poison` recorded in `roundHistory[1].nightActions`. `edgeCases.audit.test.ts` #2 verified `canSelfHeal=false`, `canUseBothPotionsSameNight=true`, and `canPoisonSameAsHeal=false`.
- **Relevant source files:** `shared/roles.ts`, `server/src/game/werewolfEngine.ts`, `server/src/game/roomManager.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`npm test` 44/44)

### 5. Hunter (`hunter`)
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/roles.audit.test.ts` test `5. Hunter` verified Day-vote elimination entering `HUNTER_SHOT`, `pendingHunterShot === true` strictly for Hunter, rejection of non-shooter (`p2`) / self (`p1`) / dead target (`p3`), legal shot killing `p2` -> `winningTeam === 'village'`, and `dayExtraDeaths` recording `cause: 'hunter_shot'`. `edgeCases.audit.test.ts` #4 verified Lover heartbreak chain triggering `HUNTER_SHOT` and `targetCanBeProtected=true`. `stress.audit.test.ts` verified unrelated player disconnect forfeit does not cancel an active Hunter shot.
- **Relevant source files:** `shared/roles.ts`, `shared/types.ts`, `server/src/game/werewolfEngine.ts`, `server/src/game/roomManager.ts`, `client/src/screens/ResultsScreen.tsx`
- **Defect description:**
  - `DEFECT-02`: Disconnection forfeit of any unrelated player cancelled an active `HUNTER_SHOT` phase.
  - `DEFECT-05`: `HUNTER_SHOT` resolution during Dawn (`enterDayAnnouncement()`) failed to transition cleanly through `WIN_CHECK`, and day Hunter/lover extra deaths were pushed into `nightDeaths` instead of day history.
- **Root cause:** `DEFECT-02`: `checkAutoAdvanceAfterForfeit()` checked `!match.players.get(hunterShooterId)?.alive`, which is always true once the Hunter is in `HUNTER_SHOT`. `DEFECT-05`: Missing `transitionTo('WIN_CHECK')` call in `enterDayAnnouncement()` on victory, and shared accumulation into `nightDeaths` rather than a dedicated `dayExtraDeaths` field.
- **Fix applied:** `DEFECT-02`: Auto-skip `HUNTER_SHOT` only when `forfeitedUserId === match.hunterShooterId || match.getAlivePlayers().length === 0`. `DEFECT-05`: Added `dayExtraDeaths` on `RoundHistorySummary`, transitioned `enterDayAnnouncement()` to `WIN_CHECK`, and rendered `dayExtraDeaths` in `ResultsScreen.tsx`.
- **Regression result:** PASS (`roles.audit.test.ts` #5, `edgeCases.audit.test.ts` #4, `stress.audit.test.ts` #8 all PASS)

### 6. Guard (`guard`)
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/roles.audit.test.ts` test `6. Guard` verified self-protection stopping `werewolf_kill`, `lastGuardTargetId` tracking, and rejection of consecutive night protection on the same target (`p1` blocked Night 2, `p3` allowed). `edgeCases.audit.test.ts` #3 verified Guard protection preventing Bodyguard sacrifice on overlap while Witch Poison bypasses Guard. `edgeCases.audit.test.ts` #7 verified remaining valid targets when restrictions apply.
- **Relevant source files:** `shared/roles.ts`, `server/src/game/werewolfEngine.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`npm test` 44/44)

### 7. Cupid (`cupid`)
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/roles.audit.test.ts` test `7. Cupid` verified Night-1-only action timing, rejection of self-link (`allowSelfLink=false`) and duplicate target (`p3, p3`), bidirectional `loverId` visibility restricted to the two lovers, Night 2 absence of Cupid action, and Lover heartbreak cascade (`deathCause === 'lover_heartbreak'`) when linked partner is executed by Day vote. `edgeCases.audit.test.ts` #1 and #4 verified night Lover death cascades and Hunter+Lover chains.
- **Relevant source files:** `shared/roles.ts`, `server/src/game/werewolfEngine.ts`
- **Defect description:** `DEFECT-07`: If Cupid somehow entered Night 1 with fewer than 2 legal targets, `areStage1ActionsComplete()` waited forever instead of skipping Stage 1 wait cleanly.
- **Root cause:** Stage-1 readiness required Cupid action submission unconditionally when alive on round 1 without checking `validTargets.length >= 2`.
- **Fix applied:** Guarded Cupid completion check in `areStage1ActionsComplete()` so `< 2` valid targets does not block Night progression.
- **Regression result:** PASS (`npm test` 44/44)

### 8. Elder (`elder`)
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/roles.audit.test.ts` test `8. Elder` verified `elderLives === 2` on assignment, surviving 1st Werewolf attack (`n1.deaths === []`, `elderLives` decremented to `1`), and when eliminated by Day village vote with `elderPunishVillage: true`, setting `villagePowersDisabled === true` and stripping `seer` `allowedActions` (`[]`). Also tested in `werewolfEngine.ts` vote weight checks for cursed Mayor.
- **Relevant source files:** `shared/roles.ts`, `server/src/game/werewolfEngine.ts`
- **Defect description:** `DEFECT-07`: Even after `villagePowersDisabled` became `true` from Elder's village-execution curse, Mayor still retained 2x daytime vote weight.
- **Root cause:** `getVoteTallies()` and `resolveVoting()` checked `voter.role === 'mayor'` without checking `!this.villagePowersDisabled`.
- **Fix applied:** Applied `(voter.role === 'mayor' && !this.villagePowersDisabled ? 2 : 1)` consistently in both `getVoteTallies()` and `resolveVoting()` and updated `docs/GAME_RULES.md`.
- **Regression result:** PASS (`roles.audit.test.ts` #8 PASS)

### 9. Mayor (`mayor`)
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/roles.audit.test.ts` test `9. Mayor` verified automatic public identity reveal (`pub.mayorRevealed === true`, `pub.role === 'mayor'`) at Day 1 Dawn and 2x daytime vote weight overcoming split votes (`p1 -> p2` weight 2 eliminates `p2` -> Village win). Test `8. Elder` verified Elder curse strips Mayor extra weight interaction cleanly.
- **Relevant source files:** `shared/roles.ts`, `server/src/game/werewolfEngine.ts`
- **Defect description:** `DEFECT-07`: Mayor kept 2x vote weight even when `villagePowersDisabled === true`.
- **Root cause:** Missing `!this.villagePowersDisabled` condition in vote weight calculation.
- **Fix applied:** Enforced `!this.villagePowersDisabled` in `getVoteTallies()` and `resolveVoting()`.
- **Regression result:** PASS (`roles.audit.test.ts` #8 & #9 PASS)

### 10. Jester (`jester`)
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/roles.audit.test.ts` test `10. Jester` verified night Werewolf kill of Jester produces `winningTeam === null` (does NOT trigger Jester victory), whereas daytime vote elimination triggers exclusive solo victory (`winningTeam === 'jester'`, `p1.won === true`, non-Jesters `won === false`).
- **Relevant source files:** `shared/roles.ts`, `server/src/game/werewolfEngine.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`roles.audit.test.ts` #10 PASS)

### 11. Serial Killer (`serial_killer`)
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/roles.audit.test.ts` test `11. Serial Killer` verified nightly `sk_kill`, self-target rejection (`p1 -> p1` -> `false`), blocking pack parity win while alive, and achieving solo `serial_killer` victory (`winningTeam === 'serial_killer'`, `p1.won === true`) when alive count `<= 2` with `0` wolves left. `edgeCases.audit.test.ts` #1 & #6 verified simultaneous kills and wolf-vs-SK mutual draw.
- **Relevant source files:** `shared/roles.ts`, `server/src/game/werewolfEngine.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`roles.audit.test.ts` #11, `edgeCases.audit.test.ts` #1 & #6 PASS)

### 12. White Werewolf (`white_werewolf`)
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/roles.audit.test.ts` test `12. White Werewolf` verified odd night (Round 1) exposes only `['werewolf_kill']`, while even night (Round 2) exposes `['werewolf_kill', 'white_wolf_kill', 'skip']` and waits until White Werewolf submits either betrayal or `skip` before completing Stage 1 (`wolf2.nightComplete === false` until `white_wolf_kill` submitted -> `betray.nightComplete === true`), and verified exclusive solo victory (`winningTeam === 'white_werewolf'`, `p1.won === true`, packmate `p2.won === false`).
- **Relevant source files:** `shared/roles.ts`, `server/src/game/werewolfEngine.ts`, `client/src/screens/GameRoomScreen.tsx`
- **Defect description:**
  - `DEFECT-03`: On even nights, after White Werewolf and pack submitted `werewolf_kill`, Night prematurely marked Stage 1 complete without giving White Werewolf a chance to submit `white_wolf_kill` or `skip`; UI also could not submit `'skip'` without a target selected.
  - `DEFECT-04`: Bodyguard sacrifice protection did not intercept `white_wolf_kill`.
- **Root cause:** `DEFECT-03`: `areStage1ActionsComplete()` checked only generic wolf submission; `'skip'` was absent from even-night `allowedActions` and UI target gate. `DEFECT-04`: `resolveNight()` handled `bodyguardProtectedId` on pack attack and `sk_kill` but omitted `white_wolf_kill`.
- **Fix applied:** `DEFECT-03`: Added `'skip'` to `white_werewolf` even-night `allowedActions`, required (`werewolf_kill` AND (`white_wolf_kill` OR `skip`)) in `areStage1ActionsComplete()`, added `advanceNightStageIfNeeded()` call on `'skip'`, and updated `GameRoomScreen.tsx` action auto-selection and no-target submission for `'skip'`. `DEFECT-04`: Applied `bodyguardProtectedId` interception to `white_wolf_kill`.
- **Regression result:** PASS (`roles.audit.test.ts` #12 PASS)

### 13. Bodyguard (`bodyguard`)
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/roles.audit.test.ts` test `13. Bodyguard` verified self-protect rejection (`p1 -> p1` -> `false`), protecting `p3` from Werewolf attack resulting in Bodyguard self-sacrifice (`deaths: [{ playerId: 'p1', cause: 'bodyguard_sacrifice' }]`, `p3.alive === true`). `edgeCases.audit.test.ts` #3 verified Guard + Bodyguard overlap keeps both Bodyguard and Guarded target alive against wolf attack.
- **Relevant source files:** `shared/roles.ts`, `server/src/game/werewolfEngine.ts`
- **Defect description:** `DEFECT-04`: Bodyguard did not intercept `white_wolf_kill` against a protected fellow packmate/target.
- **Root cause:** `white_wolf_kill` resolution path omitted the `bodyguardProtectedId` sacrifice check.
- **Fix applied:** Added `bodyguardProtectedId` interception check for `white_wolf_kill` inside `resolveNight()`.
- **Regression result:** PASS (`roles.audit.test.ts` #13, `edgeCases.audit.test.ts` #3 PASS)

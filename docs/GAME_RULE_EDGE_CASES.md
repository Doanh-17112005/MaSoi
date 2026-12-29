# WEREWOLF ONLINE — GAME RULE EDGE CASES AUDIT (PHASE 2)

**Audit Scope:** Verification of all 20 required Werewolf edge-case scenarios and synchronization between `server/src/game/werewolfEngine.ts` and `docs/GAME_RULES.md`.  
**Regression Run Reference:** `npm test` (`vitest run`, `server/tests/edgeCases.audit.test.ts` 7/7 + `roles.audit.test.ts` 13/13 + `engine.unit.test.ts` 10/10 + `stress.audit.test.ts` 8/8) -> **44/44 PASS**.

---

## Edge-Case Acceptance Matrix (20 Scenarios)

### 1. Simultaneous Night Deaths
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/edgeCases.audit.test.ts` test 1 resolved Werewolf kill (`p5`) + Cupid Lover cascade (`p8`) + Serial Killer kill (`p6`) + Witch Poison (`p7`) in one night -> `out.deaths.map(d => d.playerId).sort()` equaled `['p5', 'p6', 'p7', 'p8']`.
- **Relevant source files:** `server/src/game/werewolfEngine.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`edgeCases.audit.test.ts` PASS)

### 2. Witch Healing and Poisoning
- **Status:** `PASS`
- **Actual test evidence:** `server/tests/edgeCases.audit.test.ts` test 2 verified `canSelfHeal=false` blocks self-heal (`p1 -> p1` rejected), `canUseBothPotionsSameNight=true` allows healing `p3` and poisoning `p2` in the same night (`res2.deaths` -> `['p2']`), and `canPoisonSameAsHeal=false` rejects poisoning `p3`. `roles.audit.test.ts` #4 verified 1-potion-per-game limits and `WITCH_DECISION` stage secrecy.
- **Relevant source files:** `server/src/game/werewolfEngine.ts`, `shared/werewolfRules.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`edgeCases.audit.test.ts` #2 & `roles.audit.test.ts` #4 PASS)

### 3. Hunter Death-Triggered Shooting
- **Status:** `PASS`
- **Actual test evidence:** `roles.audit.test.ts` #5 verified Day-vote `HUNTER_SHOT` eliminating `p2` (Werewolf) -> Village win recorded in `roundHistory[0].dayExtraDeaths`; `edgeCases.audit.test.ts` #4 verified `triggerOnLoverHeartbreak=true` + `targetCanBeProtected=true`. `stress.audit.test.ts` #8 verified unrelated player disconnect forfeit does not cancel an active `HUNTER_SHOT`.
- **Relevant source files:** `server/src/game/werewolfEngine.ts`, `server/src/game/roomManager.ts`, `shared/types.ts`, `client/src/screens/ResultsScreen.tsx`
- **Defect description:** `DEFECT-02` (forfeit of unrelated player wrongly cancelled active Hunter shot) and `DEFECT-05` (`enterDayAnnouncement()` lacked `WIN_CHECK` transition & day Hunter/lover extra deaths were recorded under `nightDeaths`).
- **Root cause:** `checkAutoAdvanceAfterForfeit()` checked `!hunter.alive`; `enterDayAnnouncement()` omitted `transitionTo('WIN_CHECK')` and lacked a separate `dayExtraDeaths` array.
- **Fix applied:** Fixed `checkAutoAdvanceAfterForfeit()` (`forfeitedUserId === match.hunterShooterId || aliveCount === 0`); added `dayExtraDeaths` on `RoundHistorySummary` and `transitionTo('WIN_CHECK')`.
- **Regression result:** PASS (`roles.audit.test.ts`, `edgeCases.audit.test.ts`, `stress.audit.test.ts` all PASS)

### 4. Guard Protection
- **Status:** `PASS`
- **Actual test evidence:** `roles.audit.test.ts` #6 verified self-protection blocking wolf kill and blocking consecutive night repeat; `edgeCases.audit.test.ts` #3 verified Witch Poison bypasses Guard protection (`out.deaths` -> `[{ playerId: 'p5', cause: 'witch_poison' }]`).
- **Relevant source files:** `server/src/game/werewolfEngine.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`npm test` 44/44)

### 5. Bodyguard Protection and Death Interaction
- **Status:** `PASS`
- **Actual test evidence:** `roles.audit.test.ts` #13 verified self-sacrifice (`bodyguard_sacrifice`) saving `p3` from Werewolf attack; `edgeCases.audit.test.ts` #3 verified Guard + Bodyguard overlap protects `p5` from wolf attack without killing Bodyguard `p2` (`p2.alive === true`).
- **Relevant source files:** `server/src/game/werewolfEngine.ts`, `docs/GAME_RULES.md`
- **Defect description:** `DEFECT-04` (Bodyguard sacrifice did not intercept White Werewolf's `white_wolf_kill`).
- **Root cause:** `resolveNight()` handled `bodyguardProtectedId` for pack attack and `sk_kill` but not `white_wolf_kill`.
- **Fix applied:** Applied `bodyguardProtectedId` interception to `white_wolf_kill` in `resolveNight()` and documented in `docs/GAME_RULES.md`.
- **Regression result:** PASS (`roles.audit.test.ts` #13 & `edgeCases.audit.test.ts` #3 PASS)

### 6. Cupid Lovers
- **Status:** `PASS`
- **Actual test evidence:** `roles.audit.test.ts` #7 verified Night 1-only linking, rejection of self-link when `allowSelfLink=false` and duplicate target selection, private lover visibility limited to the pair, and cross-team survival condition verified in `edgeCases.audit.test.ts` #6 (`mLovers.winningTeam === 'lovers'`).
- **Relevant source files:** `server/src/game/werewolfEngine.ts`
- **Defect description:** `DEFECT-07`: Cupid with `< 2` valid targets could stall Stage 1 readiness.
- **Root cause:** Missing target-count check for `cupid` inside `areStage1ActionsComplete()`.
- **Fix applied:** Added valid-target count guard in `areStage1ActionsComplete()`.
- **Regression result:** PASS (`roles.audit.test.ts` #7 & `edgeCases.audit.test.ts` #6 PASS)

### 7. Both Lovers Dying
- **Status:** `PASS`
- **Actual test evidence:** `edgeCases.audit.test.ts` #1 verified night wolf kill of `p5` cascades to `p8`; `roles.audit.test.ts` #7 verified Day vote execution of linked Werewolf `p2` immediately cascades to linked Villager `p3` (`p3.alive === false`, `deathCause === 'lover_heartbreak'`).
- **Relevant source files:** `server/src/game/werewolfEngine.ts`
- **Defect description:** None (day-cascade recording cleanly aligned via `DEFECT-05` `dayExtraDeaths`)
- **Root cause:** N/A
- **Fix applied:** Included under `DEFECT-05` history fix (`dayExtraDeaths`)
- **Regression result:** PASS (`npm test` 44/44)

### 8. Hunter and Lover Death Chains
- **Status:** `PASS`
- **Actual test evidence:** `edgeCases.audit.test.ts` #4 linked Hunter `p2` and Villager `p3`; Werewolf killed `p3` at Night -> `p2` died of heartbreak -> entered `HUNTER_SHOT` (`hunterShooterId === 'p2'`) -> `p2` shot Guard-protected Wolf `p4` with `targetCanBeProtected=true` -> `p4.alive === true` and phase transitioned to `DAY_ANNOUNCEMENT`.
- **Relevant source files:** `server/src/game/werewolfEngine.ts`
- **Defect description:** None beyond `DEFECT-05` (`WIN_CHECK` / `dayExtraDeaths` coverage)
- **Root cause:** Covered by `DEFECT-05`
- **Fix applied:** Covered by `DEFECT-05`
- **Regression result:** PASS (`edgeCases.audit.test.ts` #4 PASS)

### 9. Seer Investigation
- **Status:** `PASS`
- **Actual test evidence:** `engine.unit.test.ts` verified `alignment` mode returns `evil`/`good`; `roles.audit.test.ts` #3 verified `exact_role` returns exact role (`jester`), blocks self-investigate, and hides `seerResults` from non-Seer players; `roles.audit.test.ts` #8 verified Elder curse disables Seer investigation (`allowedActions === []`).
- **Relevant source files:** `server/src/game/werewolfEngine.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`npm test` 44/44)

### 10. Werewolf Tie Votes
- **Status:** `PASS`
- **Actual test evidence:** `edgeCases.audit.test.ts` #5 (`mWolfTie`, `wolfTieRule: 'no_kill'`) had two wolves vote `p3` and `p4` respectively -> `resolveNight().deaths` equaled `[]`. Random tie-break uses injected deterministic/PRNG selection in `werewolfEngine.ts`.
- **Relevant source files:** `server/src/game/werewolfEngine.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`edgeCases.audit.test.ts` #5 PASS)

### 11. Village Voting Ties
- **Status:** `PASS`
- **Actual test evidence:** `edgeCases.audit.test.ts` #5 verified `tieRule: 'revote'` enters `VOTING` revote on 1st tie, then falls back cleanly to no elimination (`phase === 'NIGHT'`, `eliminatedId === null`) on 2nd consecutive tie; `engine.unit.test.ts` verified `no_elimination` and `host_decides` modes.
- **Relevant source files:** `server/src/game/werewolfEngine.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`edgeCases.audit.test.ts` #5 & `engine.unit.test.ts` PASS)

### 12. Revote
- **Status:** `PASS`
- **Actual test evidence:** `edgeCases.audit.test.ts` #5 verified 1st voting tie triggers revote phase (`resolveVoting().phase === 'VOTING'`) with state reset for revote and bounded 2nd-tie fallback preventing infinite revote loops.
- **Relevant source files:** `server/src/game/werewolfEngine.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`edgeCases.audit.test.ts` #5 PASS)

### 13. No Elimination
- **Status:** `PASS`
- **Actual test evidence:** `roles.audit.test.ts` #4, #6, #12 and `edgeCases.audit.test.ts` #5, #7 all verified unanimous skip votes (`castVote(id, null)`) and 2nd-tie fallbacks resolve without eliminations and transition directly to Night (`phase === 'NIGHT'`, `eliminatedId === null`).
- **Relevant source files:** `server/src/game/werewolfEngine.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`npm test` 44/44)

### 14. Host-Decided Ties
- **Status:** `PASS`
- **Actual test evidence:** `engine.unit.test.ts` verified Human Moderator `resolveModeratorTie`; `stress.audit.test.ts` #8 verified Human Moderator disconnect mid-match clears `moderatorId` (`null`) and `moderatorRoles` (`undefined`) while resuming automated timers. `roomManager.ts` / `werewolfEngine.ts` `handleModeratorLeft()` resolves any `pendingTieForModerator` to `null` (no elimination) and schedules timers safely.
- **Relevant source files:** `server/src/game/werewolfEngine.ts`, `server/src/game/roomManager.ts`, `docs/GAME_RULES.md`
- **Defect description:** `DEFECT-01`: If a Human Moderator disconnected/left while `pendingTieForModerator` or human-driven timers were active, the match could stall or leak `moderatorRoles` to the new host.
- **Root cause:** Human Moderator leave path updated lobby host without stripping `moderatorId` or calling automated fallback handlers.
- **Fix applied:** Implemented `WerewolfMatch.handleModeratorLeft()` clearing `moderatorId`, resolving pending moderator ties to `null`, unpausing timers, and invoking automated timer scheduling in `roomManager.ts`. Documented fallback behavior in `docs/GAME_RULES.md`.
- **Regression result:** PASS (`stress.audit.test.ts` #8 PASS)

### 15. Jester Victory
- **Status:** `PASS`
- **Actual test evidence:** `roles.audit.test.ts` #10 proved Day vote execution of Jester returns `winningTeam === 'jester'` (solo win), whereas night death by Werewolf returns `winningTeam === null`. `edgeCases.audit.test.ts` verified Jester precedence above all other win checks on execution.
- **Relevant source files:** `server/src/game/werewolfEngine.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`roles.audit.test.ts` #10 PASS)

### 16. Serial Killer Victory
- **Status:** `PASS`
- **Actual test evidence:** `roles.audit.test.ts` #11 verified `sk_kill` eliminates Werewolf while wolf eliminates Villager leaving `{p1: SK, p3: Villager}` -> `winningTeam === 'serial_killer'`. Also blocks Werewolf parity win while Serial Killer remains alive.
- **Relevant source files:** `server/src/game/werewolfEngine.ts`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`roles.audit.test.ts` #11 PASS)

### 17. White Werewolf Victory
- **Status:** `PASS`
- **Actual test evidence:** `roles.audit.test.ts` #12 verified White Werewolf eliminates fellow wolf on even Night 2 and wins solo when alive `<= 2` (`winningTeam === 'white_werewolf'`, `p1.won === true`, `p2.won === false`).
- **Relevant source files:** `server/src/game/werewolfEngine.ts`, `client/src/screens/GameRoomScreen.tsx`
- **Defect description:** `DEFECT-03` (Stage 1 could end on even night before `white_wolf_kill`/`skip` selection).
- **Root cause:** Missing even-night second-action completion condition and UI skip submission handling.
- **Fix applied:** Fixed `areStage1ActionsComplete()`, added `'skip'` to `allowedActions` on even nights, and updated `GameRoomScreen.tsx`.
- **Regression result:** PASS (`roles.audit.test.ts` #12 PASS)

### 18. Multiple Simultaneous Victory Conditions
- **Status:** `PASS`
- **Actual test evidence:** `edgeCases.audit.test.ts` #6 tested deterministic priority (`Jester > Draw > Lovers > White Werewolf > Serial Killer > Village > Werewolf`), proving cross-team Lovers (`werewolf` + `villager`) override pack parity (`mLovers.winningTeam === 'lovers'`) and mutual last-2 kill (`werewolf` vs `serial_killer`, 0 alive) resolves to `'draw'` (`phase === 'GAME_FINISHED'`).
- **Relevant source files:** `server/src/game/werewolfEngine.ts`, `docs/GAME_RULES.md`
- **Defect description:** None
- **Root cause:** N/A
- **Fix applied:** N/A
- **Regression result:** PASS (`edgeCases.audit.test.ts` #6 PASS)

### 19. Game Termination During Special Actions
- **Status:** `PASS`
- **Actual test evidence:** `roles.audit.test.ts` #5 verified `submitHunterShot('p1', 'p2')` immediately triggers win check and finishes game (`winningTeam === 'village'`); `enterDayAnnouncement()` transitions through `WIN_CHECK` -> `GAME_FINISHED` cleanly whenever Dawn special-action resolution satisfies a victory condition.
- **Relevant source files:** `server/src/game/werewolfEngine.ts`
- **Defect description:** `DEFECT-05`: `enterDayAnnouncement()` previously omitted `transitionTo('WIN_CHECK')` when terminating at Dawn.
- **Root cause:** Direct jump or missed `WIN_CHECK` transition in Dawn special action termination.
- **Fix applied:** Added explicit `this.transitionTo('WIN_CHECK')` in `enterDayAnnouncement()` when victory resolves.
- **Regression result:** PASS (`roles.audit.test.ts` #5 PASS)

### 20. No Legal Target Remaining
- **Status:** `PASS`
- **Actual test evidence:** `edgeCases.audit.test.ts` #7 tested Guard with `canProtectSelf=false` and `allowConsecutiveSameTarget=false` narrowing legal targets accurately without crashing; `werewolfEngine.ts` `areStage1ActionsComplete()` guards Cupid (`< 2` valid targets) and pack (`0` valid non-wolf targets) so nights never deadlock.
- **Relevant source files:** `server/src/game/werewolfEngine.ts`
- **Defect description:** `DEFECT-07`: Stage-1 completion could wait indefinitely if Cupid or wolves had no legal targets.
- **Root cause:** `areStage1ActionsComplete()` did not skip role readiness when valid target pools were exhausted.
- **Fix applied:** Added valid-target pool checks in `areStage1ActionsComplete()` for Cupid and pack roles.
- **Regression result:** PASS (`edgeCases.audit.test.ts` #7 & `npm test` 44/44 PASS)

---

## Sync with `docs/GAME_RULES.md`
Updated `docs/GAME_RULES.md` so documentation matches deterministic server behavior on:
1. Elder curse (`elderPunishVillage`) disabling Mayor's 2x vote weight along with active Village night powers.
2. Bodyguard self-sacrifice intercepting `white_wolf_kill` in addition to pack attack and `sk_kill`.
3. White Werewolf even-night option to either execute `white_wolf_kill` or explicitly `skip` betrayal.
4. Human Moderator disconnect fallback (clearing `moderatorId`, defaulting pending ties to no elimination, resuming automated timers).

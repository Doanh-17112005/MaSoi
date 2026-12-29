# Werewolf Online — Official Game Rules Specification

Every rule below corresponds directly to the server-authoritative implementation in [`server/src/game/werewolfEngine.ts`](../server/src/game/werewolfEngine.ts) and [`shared/roles.ts`](../shared/roles.ts).

---

## 1. State Machine & Phase Lifecycle

```text
LOBBY
  -> ROLE_ASSIGNMENT (roleRevealSeconds, default 6s)
  -> NIGHT (nightDurationSeconds, default 40s)
     ├─ Sub-stage 1: PACK_AND_ROLES
     └─ Sub-stage 2: WITCH_DECISION (when alive Witch knows victim & has potions)
  -> NIGHT_RESOLUTION
     └─ (Optional) HUNTER_SHOT (hunterShotSeconds, default 15s)
  -> DAY_ANNOUNCEMENT (dawnSeconds, default 4s)
     └─ WIN_CHECK -> GAME_FINISHED (if night deaths trigger victory)
  -> DISCUSSION (discussionDurationSeconds, default 90s; majority skip allowed)
  -> VOTING (votingDurationSeconds, default 45s)
  -> VOTE_RESOLUTION
     ├─ (Optional) VOTING (1 revote round if tieRule = 'revote')
     ├─ (Optional) Waiting for Human Moderator if tieRule = 'host_decides'
     └─ (Optional) HUNTER_SHOT (if Hunter eliminated by Day Vote)
  -> WIN_CHECK
     ├─ GAME_FINISHED (terminal state)
     └─ NIGHT (round + 1)
```

---

## 2. Role Specifications & Explicit Rules

### Core Roles (7)

| Role | Team | Night Action | Explicit Configurable / Fixed Rules |
|---|---|---|---|
| **Villager** (`villager`) | Village | None | Participates in Discussion & Voting. Wins when Village eliminates all Werewolves and Serial Killers. |
| **Werewolf** (`werewolf`) | Werewolves | `werewolf_kill` | Shares private `werewolf` chat & teammate identities. Pack votes on 1 non-wolf victim; ties resolved by `wolfTieRule` (`random` or `no_kill`). |
| **Seer** (`seer`) | Village | `seer_investigate` | Inspects 1 living non-self player per night. Receives `team` (`good` / `evil`) or `exact_role` depending on `seerResultMode`. |
| **Witch** (`witch`) | Village | `witch_heal`, `witch_poison`, `witch_skip` | 1 Heal Potion & 1 Poison Potion per match. Configurable: `knowsWolfVictim` (default `true`), `canSelfHeal` (`true`), `canUseBothPotionsSameNight` (`false`), `canPoisonSameAsHeal` (`false`). Poison bypasses Guard & Bodyguard. |
| **Hunter** (`hunter`) | Village | `HUNTER_SHOT` on death | Trigger configurable per cause: `triggerOnNightDeath` (`true`), `triggerOnDayVoteDeath` (`true`), `triggerOnWitchPoison` (`false`), `triggerOnLoverHeartbreak` (`false`), `targetCanBeProtected` (`false`). Does not trigger after `GAME_FINISHED` (e.g., if Jester already won). |
| **Guard** (`guard`) | Village | `guard_protect` | Blocks Werewolf, White Werewolf, and Serial Killer attacks on target. Configurable: `canProtectSelf` (`true`), `allowConsecutiveSameTarget` (`false`). |
| **Cupid** (`cupid`) | Village | `cupid_link` (Night 1) | Links 2 players as Lovers. Configurable: `allowSelfLink` (`false`), `allowCrossTeamLovers` (`true`), `loverDeathCascade` (`true`), `notifyLoversPrivately` (`true`), `crossTeamLoversWinCondition` (`true`). If `allowCrossTeamLovers = false`, cross-faction pairs do not bind. |

### Expansion Roles (6)

| Role | Team | Behavior |
|---|---|---|
| **Elder** (`elder`) | Village | Starts with `elderLives = 2` against Werewolf pack bites (survives first bite). If `elderPunishVillage = true` and Elder dies by Day Vote / Witch Poison / Hunter Shot, Village special powers (including Seer, Witch, Guard, Bodyguard, Cupid, Hunter shot, and Mayor 2x vote weight) are disabled (`villagePowersDisabled = true`). |
| **Mayor** (`mayor`) | Village | Publicly revealed at Day 1 Dawn (`mayorRevealed = true`); Day Vote carries **weight 2** (unless Village powers are disabled by Elder curse). |
| **Jester** (`jester`) | Solo | Wins solo **immediately** (`winningTeam = 'jester'`) if eliminated by Day Vote. Night deaths or Hunter shots do not grant Jester win. |
| **Serial Killer** (`serial_killer`) | Solo | Acts independently (`sk_kill`) each night against any living non-self player (including wolves). Blocked by Guard; intercepted by Bodyguard. Wins solo if no pack wolves remain and `<= 2` players live. |
| **White Werewolf** (`white_werewolf`) | Solo | Appears in pack chat & votes with pack; on **even nights** (`round % 2 === 0`) when packmates live, may also submit `white_wolf_kill` targeting another packmate or `skip`. Wins solo if standing as last wolf with `<= 1` non-wolf survivor. |
| **Bodyguard** (`bodyguard`) | Village | Protects another non-self player (`bodyguard_protect`, no consecutive repeats). If target is attacked by Werewolves, White Werewolf, or Serial Killer (and not shielded by Guard), target survives and Bodyguard dies via `bodyguard_sacrifice` (saveable by Witch heal). |

---

## 3. Voting & Tie Rules

- Only **living active players** may vote; dead players, spectators, and non-playing moderators are rejected server-side.
- Abstain (`targetId = null`) is controlled by `allowAbstain` (default `true`).
- Vote changing before timer expiry is controlled by `allowVoteChange` (default `true`).
- **Tie Policies (`tieRule`)**:
  - `no_elimination`: No one is executed on a tie.
  - `revote`: Triggers 1 immediate revote restricted strictly to tied candidates (or Abstain). A second tie results in no elimination.
  - `host_decides`: In Human Moderator Mode, pauses at `VOTE_RESOLUTION` until the non-playing moderator chooses a tied candidate or No Elimination. If the Human Moderator disconnects/leaves permanently mid-game, `moderatorId` is cleared (no playing seat inherits secret role visibility) and any pending tie resolves to No Elimination so the match continues safely under automated server control.

---

## 4. Victory Priority Order

Evaluated by `WerewolfMatch.evaluateVictory()` after Night Resolution, Hunter Shot, Day Vote Resolution, and Disconnect Forfeit:

1. **Jester**: Eliminated by Day Vote -> `'jester'` wins immediately.
2. **Draw**: `0` living players remain -> `'draw'`.
3. **Cross-Team Lovers**: Exactly `2` living players remain, they are linked Lovers, and they belong to opposing factions (`crossTeamLoversWinCondition = true`) -> `'lovers'`.
4. **White Werewolf**: Alive, `0` regular Werewolves, `0` Serial Killers, `<= 2` total living -> `'white_werewolf'`.
5. **Serial Killer**: Alive, `0` pack wolves (`werewolf` / `white_werewolf`), `<= 2` total living -> `'serial_killer'`.
6. **Village**: `0` pack wolves and `0` Serial Killers alive -> `'village'`.
7. **Werewolf Pack**: `0` Serial Killers alive, `>= 1` regular Werewolf alive, and `packWolves >= nonPackAlive` -> `'werewolf'`.

---

## 5. Role Composition Validation

The server refuses to start any match unless:
- Total assigned roles === active playing seats (`minPlayers <= activePlayers <= maxPlayers`, range `4–20`).
- At least `1` evil role (`werewolf`, `white_werewolf`, or `serial_killer`) is included.
- At least `1` Village-team role is included.
- Unique special roles appear at most once.
- Total evil roles are strictly fewer than half of active players (`evilCount < activePlayers / 2`).

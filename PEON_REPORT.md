# PEON_REPORT — peon/lf-supply

Branch: `peon/lf-supply` at `d4994ef` (Merge main (stations simulation, HUD state adapter) into equipment-build). Worktree: `/Users/llm/.peon/worktrees/longfeud-equipment-lf-supply`.

Commits were not created. `git add` cannot write the worktree index lock, which lives outside this worktree. No workaround was used (no new `.git`, no `GIT_INDEX_FILE`, no push, no branch switch). The foreman needs to commit the files listed below.

Verbatim failure, seen twice (`git add public/weapons.js public/combat.js tests/arsenal-plasma.test.mjs`), once after plasma only and once after all three pieces and the green `npm test`:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-equipment-lf-supply/index.lock': Operation not permitted
```

Exit code 128. `git status --short` still works. The index was not updated.

Intended commits, in order, that could not be made because the first `git add` failed and later pieces then edited shared files:

1. Plasma gun. Message: `Plasma gun fires an ammo bolt and detonates through the shared blast.` Body: `released stays false. Station supply and refit use the existing ammo pool path.` Paths: `public/weapons.js`, `public/combat.js`, `tests/arsenal-plasma.test.mjs`.
2. Hand-pool station supply and the real refit clamp. Paths: the hand-supply and `refitHandPools` call in `public/stations.js`, the `handCapacity` path in `public/loadouts.js`, `tests/hand-pools.test.mjs`.
3. Ammo pack simulation. Paths: `public/packs.js`, the `ammoCapacity` routing in `public/loadouts.js` and `public/stations.js`, `tests/packs.test.mjs`.
4. This report.

`public/loadouts.js` and `public/stations.js` now contain both piece 2 and piece 3, so a clean per-piece split needs a manual hunk split. Identity for those commits: author and committer `Long Feud Agent <long-feud-agent@users.noreply.github.com>`.

## What changed

### 1. Plasma gun (arsenal increment 2)

`public/weapons.js`: the plasma row `kind` is `ammoProjectile`. `released` stays `false`. Catalogue numbers are unchanged (0.6 s interval, speed 55, inheritance 0.3, radius 0.12, owner grace 0.25 s, lifetime 3.0 s, ammo 1, energy 0, damage 55, blast radius 4 m, impulse 0, capacities 30/40/50).

`public/combat.js`:

- `tryPlasma` runs in `beginCombatTick` after `tryBlaster` and before `tryRifle`. `tryFire` returns early for `ammoProjectile`, so the disc path does not also fire it.
- A shot spends 1 plasma round and 0 energy, sets cooldown to `shotInterval`, and spawns a bolt at aim × 55 plus 0.3 × shooter velocity. `weapon_fired` carries `energySpent: 0` and `ammoLeft`. Empty ammo emits coalesced `shot_rejected` / `no_ammo` and spawns nothing. Per-actor cap 32 and global cap 128 emit `projectile_cap`, spend nothing, and do not move the cooldown.
- A muzzle-blocked shot still spends the round, emits `weapon_fired` with `projectileId: null`, and detonates on the near face through `detonateShell` (`SURFACE_BIAS` 0.02).
- `flyBullet` owner grace is `projectile.age < weapon.ownerGrace`. Blaster and chaingun stay `Infinity`. Plasma is 0.25 s. Lifetime expiry still removes the bolt with `projectile_expired` and no blast.
- A bullet-action hit whose weapon has `blastRadius > 0` is routed as kind `shell` into `detonateShell` / `explodeDisc`. Among `flyBullet` weapons that is plasma.
- `explodeDisc` now also scores every other living `game.actors` entry that has position and velocity. The shooter is skipped when that entry is `game.primary`'s player object (pack tests set `game.actors = [player]`). Actor damage events use kind `player` and `targetId` of the actor. `damage_applied` includes `itemId: weapon.id`. This is the one shared blast, so disc, grenade, mortar and practice blasts take the same path. Self damage is `55 * f * C`, multiplier 1.0, bypasses Shield, impulse 0. Friendly damage and impulse stay 0. Friendly capsules still block the bolt.

Station supply and refit needed no plasma-specific branch. `rememberCapacities` and `applyPreset` already follow slots and `AMMO_CAPACITY`. A fresh attempt grants a full pool. A refit that newly holds plasma starts at 0. Supply fills one full capacity per second after the existing 42-tick wait (`serviceTicks > 42`). `public/game.js` was not edited.

### 2. Hand-pool station refill (throwables increment 1, section 2.13)

`public/stations.js` `grantSupply`, when `actor.hand` exists, fills `handGrenade`, `mine` and `beacon` with the same fractional accumulator as ammo (`SUPPLY_SCALE` 120). Capacity is `handCapacity(suit, pack)`. Counts never pass the cap. At cap the fraction is zeroed. `resetSupply` zeroes `handSupply` fractions and leaves counts. A missing `hand` does not create pools. Deployed mines are not consulted.

`finishRefit`, after a successful `applyPreset`, calls the existing `refitHandPools`. That clamps to the new suit and the new pack, grants nothing, keeps `throwReadyTick` and `finderCueReadyTick`, cancels a charge with reason `refit`, and zeroes `handSupply`.

`public/throwables.js` was not edited. Piece 2 tests wear the energy pack, so hand caps equal the base pools (grenade 3/4/5, mine 2/2/3, beacon 3/3/3).

### 3. Ammo pack simulation (packs P2, section 3.3 only)

`public/packs.js`: `PACKS.ammo.shipped` is `true`. Kind stays `passive`. Recharge multiplier stays 1. Bonuses stay disc +10, bullet +100, grenade +5, mortar +4, plasma +20, handGrenade +2, mine +1, beacon +1.

`ammoCapacity` already added a pack bonus when the weapon base is above 0. `applyPreset`, `rememberCapacities` and `ammoPools(suitId, slots, packId = 'energy')` now call it. The default pack id `energy` has a zero bonus, so energy-pack callers stay on the old numbers. `equipLoadout` passes the pack it just set.

Hand bonuses are not stored in `AMMO_CAPACITY` or `actor.ammo`. `handCapacity` adds the pack bonus only when the base hand count is above 0. Spawn, `ensureHandState`, `freshThrowableActor`, refit clamping and station supply use `handCapacity`.

Refit onto ammo keeps counts. Refit off ammo clamps to the destination capacity. Station supply uses the extended capacity, so an empty pool still fills in 120 supplying ticks. Spawn and restart grant the full extended capacity through `applyPreset` mode `spawn`. Medkit cap stays 1. `requestPackUse` on a passive pack, including ammo, accepts nothing and emits nothing.

`public/resources.js` was not edited. `packRechargeMultiplier` already returns 1.5 only for the energy pack. A light suit on ammo idles at 0.14/s, so 120 ticks from 0.5 land on 0.64.

HUD, preset editor, `public/main.js`, `index.html` and `styles.css` were not edited. `main.js` does not call `legalPacksFor`, so `shipped: true` does not by itself list Ammo Pack in an editor.

## Why

`public/stations.js`, `public/collision.js` and `public/world-layout.js` are on this branch. The three deferred station-dependent pieces can use the existing supply loop and refit transaction. Plasma uses the existing projectile allocator and `explodeDisc`. Hand pools and the ammo pack extend that loop's data. No second supply loop was added.

## Mandated tests

All of these passed in the `npm test` transcript below. None of the mandated simulation tests were skipped.

Plasma (`tests/arsenal-plasma.test.mjs`), plan increment 2:

| Test | Result |
|---|---|
| plasma spawns full 30/40/50 per suit | pass |
| plasma shot spends one round and no energy | pass |
| empty plasma rejects with no_ammo and spawns nothing | pass |
| plasma direct hit deals 55 to a hostile, no velocity change | pass |
| plasma falloff at 2 m deals 27.5 | pass |
| plasma blast behind a wall deals 0 | pass |
| plasma at the shooter's feet costs HP but adds no impulse | pass |
| plasma bolt expires after 360 ticks with no blast | pass |
| plasma interval is 72 ticks | pass |
| station refills empty plasma in 1 s of supply | pass |
| refit adding plasma starts empty | pass |

Extra plasma tests, all pass: `plasma cap rejects without spending`; `plasma friendly block deals 0 and the blast still reaches the shooter`; `plasma muzzle obstruction detonates at the near face`; `plasma inherits 0.3 of shooter velocity`.

Hand pools (`tests/hand-pools.test.mjs`). The two tests the plan left skipped until stations existed:

| Test | Result |
|---|---|
| station supply refills an empty pool in one second | pass |
| interrupted supply discards fractional progress | pass |

Extra, pass: `refit clamps hand pools through the station transaction` (real 42-tick bay refit). The existing direct-call `refit clamps hand pools and grants nothing` still passes.

Ammo pack (`tests/packs.test.mjs`), plan P2 list:

| Test | Result |
|---|---|
| ammo pack: extended capacities | pass |
| ammo pack: slower recharge | pass |
| ammo pack: refit off clamps | pass |
| ammo pack: refit on does not grant rounds | pass |
| ammo pack: station fills extended pool in one second | pass |
| ammo pack: spawn grants extended capacity | pass |
| ammo pack: medkit cap unchanged | pass |

Extra, pass: `ammo pack: Q does nothing`.

P2 also asks for an editor listing and a HUD readout. Those files were out of scope for this dispatch. There is no test for them in `tests/packs.test.mjs`. They are not in the 236 and they are not a skipped TAP test. See deviations.

Full suite: 236 pass, 0 fail, 0 skipped. The pre-existing 210 are included. Added tests: 15 plasma, 3 hand-pool station tests, 8 ammo-pack tests.

## Deviations

- Catalogue assertions in `tests/packs.test.mjs` were extended, which the task allows when an assertion enumerates a whole catalogue. `PACKS.ammo.shipped` is asserted `true`. `isPackAvailable('ammo')` is asserted `true`. `legalPacksFor` with an empty registry is light `['energy','ammo']` and medium/heavy `['energy','shield','ammo']`. With sensors: light `['energy','ammo','veil']`, medium `['energy','shield','ammo','veil']`, heavy `['energy','shield','ammo']`. Catalogue order stays energy, shield, ammo, veil, then deployers. Veil gating is unchanged. No other existing test file was edited.
- HUD and preset editor were skipped on purpose: `public/main.js`, `index.html`, `styles.css` untouched. P2's "editor lists Ammo Pack" and "HUD shows count / capacity" are not done. `shipped: true` makes `legalPacksFor` and `isPackAvailable` accept ammo. The live editor does not call `legalPacksFor`.
- Hand-pool bonuses (+2 grenade, +1 mine, +1 beacon) are implemented because section 3.3 says to apply them once those pools exist. The P2 test list names weapon pools only. The new ammo tests also assert `handCapacity` and the station, refit and spawn hand counts.
- Plasma interval. The plan says shots at ticks 0 and 72 across 144 ticks of held fire. `beginCombatTick` increments `game.tick` before firing, so the firing loop indices are 0 and 72, and those shots land on `game.tick` 1 and `game.tick` 73. The test asserts the loop indices. The same offset is how the blaster's tick-240 expiry is counted. Written rule used: two shots, 72 ticks apart, inside a 144-tick hold.
- Falloff HP is stored as `72.50000000000031`. `hpDamage` is within `1e-6` of 27.5, distance within `1e-6` of 2, coverage is 1. The assertion is `Math.abs(foe.hp - 72.5) <= 1e-6`. Float residue of the shared blast math. The recharge check `0.64 ± 1e-9` passed with the strict bound.
- `explodeDisc` actor scoring and `itemId` on `damage_applied` apply to every blast, because there is one blast function. Existing combat tests still pass.
- `flyBullet` grace reads `weapon.ownerGrace`. Infinity weapons are unchanged. Plasma gets its 0.25 s.
- Plasma did not need an edit to `public/stations.js`. That file was edited for hand supply and, in piece 3, for `ammoCapacity` inside `rememberCapacities`. `public/loadouts.js` was edited for `handCapacity` and for routing weapon pools through `ammoCapacity`. `public/game.js` and `public/resources.js` were not edited.
- Q on the ammo pack is a no-op in `requestPackUse`. The older string-pack `tryShield` notices were left as they are: a light suit with pack string `ammo` still emits `shield_illegal` (the light check runs first); a medium suit with a non-shield string still emits `passive_pack`. That is the existing energy-pack notice.
- `public/throwables.js`, `public/physics.js`, `public/terrain.js`, `public/collision.js`, docs, audio and `standalone.html` were not edited.

## How verified

Command, from the worktree root:

```
npm test
```

That runs `node --test tests/*.test.mjs`. Exit code 0. Summary from the transcript:

```
# tests 236
# pass 236
# fail 0
# skipped 0
# duration_ms 663.192083
```

No browser. No network. UI was not changed, so there was nothing to click.

`git status --short` after the suite, before this report:

```
 M public/combat.js
 M public/loadouts.js
 M public/packs.js
 M public/stations.js
 M public/weapons.js
 M tests/hand-pools.test.mjs
 M tests/packs.test.mjs
?? tests/arsenal-plasma.test.mjs
```

`git diff --stat` (the new plasma test is untracked, so it is absent here):

```
 public/combat.js          | 151 ++++++++++++++++++++++++++++++-------
 public/loadouts.js        |  50 +++++++++----
 public/packs.js           |   9 ++-
 public/stations.js        |  26 ++++++-
 public/weapons.js         |   5 +-
 tests/hand-pools.test.mjs | 130 +++++++++++++++++++++++++++++++-
 tests/packs.test.mjs      | 187 +++++++++++++++++++++++++++++++++++++++++++---
 7 files changed, 496 insertions(+), 62 deletions(-)
```

## Open questions

- The foreman commits these files. A single commit is the honest history, because the index lock blocked the per-piece commits and `loadouts.js` / `stations.js` now mix pieces 2 and 3. Suggested subject if one commit is used: `Plasma, hand-pool station supply, and ammo pack simulation.`
- Editor listing and the `count / capacity` HUD for Ammo Pack remain for a presentation pass. This dispatch was told to skip them.
- `explodeDisc` now damages other actors and stamps `itemId` on every blast's `damage_applied`. That is required for plasma hostiles that live in `game.actors`. Confirm the shared-blast change is what later disc and grenade work should keep.

## Verification transcript

Command: `npm test`
Working directory: `/Users/llm/.peon/worktrees/longfeud-equipment-lf-supply`
Exit code: 0
The bytes below are the captured stdout+stderr of that command (`/tmp/lf-npm-test.txt`, 48337 bytes), pasted as-is.

```text

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:14563) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:14564) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: blaster shot debits 0.08 energy and spawns one bolt
ok 1 - blaster shot debits 0.08 energy and spawns one bolt
  ---
  duration_ms: 19.327334
  type: 'test'
  ...
# Subtest: blaster refuses below 0.08 without debit
ok 2 - blaster refuses below 0.08 without debit
  ---
  duration_ms: 50.582375
  type: 'test'
  ...
# Subtest: blaster at exactly 0.08 fires and leaves zero
ok 3 - blaster at exactly 0.08 fires and leaves zero
  ---
  duration_ms: 2.117416
  type: 'test'
  ...
# Subtest: held blaster repeats every 36 ticks
ok 4 - held blaster repeats every 36 ticks
  ---
  duration_ms: 18.385791
  type: 'test'
  ...
# Subtest: blaster hit deals 20 HP to a hostile and 0 to a friendly
ok 5 - blaster hit deals 20 HP to a hostile and 0 to a friendly
  ---
  duration_ms: 2.613125
  type: 'test'
  ...
# Subtest: blaster inherits half the shooter velocity
ok 6 - blaster inherits half the shooter velocity
  ---
  duration_ms: 1.107792
  type: 'test'
  ...
# Subtest: blaster bolt cannot tunnel through a 0.2 m wall at 200 m/s
ok 7 - blaster bolt cannot tunnel through a 0.2 m wall at 200 m/s
  ---
  duration_ms: 0.333416
  type: 'test'
  ...
# Subtest: blaster bolt expires after 240 ticks without damage
ok 8 - blaster bolt expires after 240 ticks without damage
  ---
  duration_ms: 21.638583
  type: 'test'
  ...
# Subtest: atomic shot is paid before jets
ok 9 - atomic shot is paid before jets
  ---
  duration_ms: 0.451
  type: 'test'
  ...
# Subtest: blaster firing does not block recharge
ok 10 - blaster firing does not block recharge
  ---
  duration_ms: 3.81575
  type: 'test'
  ...
# (node:14565) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: lance on hostile for 1 s deals 8 HP and removes 0.40 energy
ok 11 - lance on hostile for 1 s deals 8 HP and removes 0.40 energy
  ---
  duration_ms: 127.235125
  type: 'test'
  ...
# Subtest: lance does nothing to a friendly
ok 12 - lance does nothing to a friendly
  ---
  duration_ms: 23.364042
  type: 'test'
  ...
# Subtest: lance with no target costs nothing and does not block recharge
ok 13 - lance with no target costs nothing and does not block recharge
  ---
  duration_ms: 24.909541
  type: 'test'
  ...
# Subtest: lance needs 0.03 to start
ok 14 - lance needs 0.03 to start
  ---
  duration_ms: 0.921041
  type: 'test'
  ...
# Subtest: starved lance blocks recharge and deals nothing
ok 15 - starved lance blocks recharge and deals nothing
  ---
  duration_ms: 25.146875
  type: 'test'
  ...
# Subtest: partial funding scales both effects
ok 16 - partial funding scales both effects
  ---
  duration_ms: 0.796917
  type: 'test'
  ...
# Subtest: lance stops beyond 35 m and behind cover
ok 17 - lance stops beyond 35 m and behind cover
  ---
  duration_ms: 9.717792
  type: 'test'
  ...
# Subtest: shield absorbs lance damage then disruption takes the rest
ok 18 - shield absorbs lance damage then disruption takes the rest
  ---
  duration_ms: 1.473542
  type: 'test'
  ...
# Subtest: lance cancels the target's medkit
ok 19 - lance cancels the target's medkit
  ---
  duration_ms: 0.380458
  type: 'test'
  ...
# Subtest: lance is firing for medkit and station rules
ok 20 - lance is firing for medkit and station rules
  ---
  duration_ms: 0.502958
  type: 'test'
  ...
# Subtest: switching item stops the beam with reason switched
ok 21 - switching item stops the beam with reason switched
  ---
  duration_ms: 0.314875
  type: 'test'
  ...
# Subtest: target death stops with target_dead and later same-tick lance energy is refunded
ok 22 - target death stops with target_dead and later same-tick lance energy is refunded
  ---
  duration_ms: 11.95975
  type: 'test'
  ...
# Subtest: fresh attempt resets drainBeam to idle
ok 23 - fresh attempt resets drainBeam to idle
  ---
  duration_ms: 0.393375
  type: 'test'
  ...
# Subtest: practice target takes lance HP and no energy disruption
ok 24 - practice target takes lance HP and no energy disruption
  ---
  duration_ms: 0.237875
  type: 'test'
  ...
# (node:14566) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: plasma spawns full 30/40/50 per suit
ok 25 - plasma spawns full 30/40/50 per suit
  ---
  duration_ms: 1.587667
  type: 'test'
  ...
# Subtest: plasma shot spends one round and no energy
ok 26 - plasma shot spends one round and no energy
  ---
  duration_ms: 21.237584
  type: 'test'
  ...
# Subtest: empty plasma rejects with no_ammo and spawns nothing
ok 27 - empty plasma rejects with no_ammo and spawns nothing
  ---
  duration_ms: 0.340166
  type: 'test'
  ...
# Subtest: plasma direct hit deals 55 to a hostile, no velocity change
ok 28 - plasma direct hit deals 55 to a hostile, no velocity change
  ---
  duration_ms: 14.204792
  type: 'test'
  ...
# Subtest: plasma falloff at 2 m deals 27.5
ok 29 - plasma falloff at 2 m deals 27.5
  ---
  duration_ms: 1.765375
  type: 'test'
  ...
# Subtest: plasma blast behind a wall deals 0
ok 30 - plasma blast behind a wall deals 0
  ---
  duration_ms: 2.617042
  type: 'test'
  ...
# Subtest: plasma at the shooter's feet costs HP but adds no impulse
ok 31 - plasma at the shooter's feet costs HP but adds no impulse
  ---
  duration_ms: 2.32025
  type: 'test'
  ...
# Subtest: plasma bolt expires after 360 ticks with no blast
ok 32 - plasma bolt expires after 360 ticks with no blast
  ---
  duration_ms: 37.396875
  type: 'test'
  ...
# Subtest: plasma interval is 72 ticks
ok 33 - plasma interval is 72 ticks
  ---
  duration_ms: 29.377916
  type: 'test'
  ...
# Subtest: station refills empty plasma in 1 s of supply
ok 34 - station refills empty plasma in 1 s of supply
  ---
  duration_ms: 8.901416
  type: 'test'
  ...
# Subtest: refit adding plasma starts empty
ok 35 - refit adding plasma starts empty
  ---
  duration_ms: 2.180833
  type: 'test'
  ...
# Subtest: plasma cap rejects without spending
ok 36 - plasma cap rejects without spending
  ---
  duration_ms: 0.171584
  type: 'test'
  ...
# Subtest: plasma friendly block deals 0 and the blast still reaches the shooter
ok 37 - plasma friendly block deals 0 and the blast still reaches the shooter
  ---
  duration_ms: 0.418209
  type: 'test'
  ...
# Subtest: plasma muzzle obstruction detonates at the near face
ok 38 - plasma muzzle obstruction detonates at the near face
  ---
  duration_ms: 2.779042
  type: 'test'
  ...
# Subtest: plasma inherits 0.3 of shooter velocity
ok 39 - plasma inherits 0.3 of shooter velocity
  ---
  duration_ms: 0.168916
  type: 'test'
  ...
# (node:14567) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: rifle legal only on light with energy pack
ok 40 - rifle legal only on light with energy pack
  ---
  duration_ms: 0.91675
  type: 'test'
  ...
# Subtest: rifle full charge spends 0.60 and deals 75
ok 41 - rifle full charge spends 0.60 and deals 75
  ---
  duration_ms: 29.217042
  type: 'test'
  ...
# Subtest: rifle partial charge is linear
ok 42 - rifle partial charge is linear
  ---
  duration_ms: 18.738208
  type: 'test'
  ...
# Subtest: rifle refuses below 0.20
ok 43 - rifle refuses below 0.20
  ---
  duration_ms: 0.278666
  type: 'test'
  ...
# Subtest: rifle stops at the first solid
ok 44 - rifle stops at the first solid
  ---
  duration_ms: 4.738333
  type: 'test'
  ...
# Subtest: rifle range is 500 m
ok 45 - rifle range is 500 m
  ---
  duration_ms: 7.558625
  type: 'test'
  ...
# Subtest: rifle is semi-automatic
ok 46 - rifle is semi-automatic
  ---
  duration_ms: 11.655917
  type: 'test'
  ...
# Subtest: rifle press inside the interval does nothing and is not queued
ok 47 - rifle press inside the interval does nothing and is not queued
  ---
  duration_ms: 3.652542
  type: 'test'
  ...
# Subtest: friendly blocks rifle and takes 0
ok 48 - friendly blocks rifle and takes 0
  ---
  duration_ms: 1.808125
  type: 'test'
  ...
# Subtest: shield absorbs rifle damage
ok 49 - shield absorbs rifle damage
  ---
  duration_ms: 1.089709
  type: 'test'
  ...
# Subtest: firePressed survives a zero-tick frame and is consumed once
ok 50 - firePressed survives a zero-tick frame and is consumed once
  ---
  duration_ms: 0.122416
  type: 'test'
  ...
# (node:14568) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 51 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.866334
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 52 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.145
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 53 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.185041
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 54 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.9155
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 55 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.191458
  type: 'test'
  ...
# (node:14569) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: level launcher solutions match the closed form
ok 56 - level launcher solutions match the closed form
  ---
  duration_ms: 0.857958
  type: 'test'
  ...
# Subtest: beyond nominal range is out_of_range
ok 57 - beyond nominal range is out_of_range
  ---
  duration_ms: 1.012
  type: 'test'
  ...
# Subtest: inherited velocity is honoured
ok 58 - inherited velocity is honoured
  ---
  duration_ms: 0.916209
  type: 'test'
  ...
# Subtest: same target gives unarmed low and clear high
ok 59 - same target gives unarmed low and clear high
  ---
  duration_ms: 147.180458
  type: 'test'
  ...
# Subtest: mortar arming boundary
ok 60 - mortar arming boundary
  ---
  duration_ms: 54.570958
  type: 'test'
  ...
# Subtest: wall gives blocked
ok 61 - wall gives blocked
  ---
  duration_ms: 56.041541
  type: 'test'
  ...
# Subtest: low ceiling blocks the high arc
ok 62 - low ceiling blocks the high arc
  ---
  duration_ms: 5.465916
  type: 'test'
  ...
# Subtest: target above and below
ok 63 - target above and below
  ---
  duration_ms: 0.360042
  type: 'test'
  ...
# Subtest: solver is deterministic
ok 64 - solver is deterministic
  ---
  duration_ms: 101.652333
  type: 'test'
  ...
# Subtest: second muzzle pass still reaches a flat target
ok 65 - second muzzle pass still reaches a flat target
  ---
  duration_ms: 24.606375
  type: 'test'
  ...
# Subtest: path trace matches the live shell first contact
ok 66 - path trace matches the live shell first contact
  ---
  duration_ms: 8.555167
  type: 'test'
  ...
# Subtest: muzzle offset matches the core eye offset
ok 67 - muzzle offset matches the core eye offset
  ---
  duration_ms: 0.060459
  type: 'test'
  ...
# Subtest: primary target prefers the smaller aim angle and the lower id
ok 68 - primary target prefers the smaller aim angle and the lower id
  ---
  duration_ms: 0.474
  type: 'test'
  ...
# Subtest: helper recomputes every 12 ticks and at once when the target changes
ok 69 - helper recomputes every 12 ticks and at once when the target changes
  ---
  duration_ms: 76.81975
  type: 'test'
  ...
# Subtest: helper matches live launch
ok 70 - helper matches live launch
  ---
  duration_ms: 31.66675
  type: 'test'
  ...
# Subtest: helper arming state matches live shell
ok 71 - helper arming state matches live shell
  ---
  duration_ms: 23.838583
  type: 'test'
  ...
# Subtest: helper reads speed, gravity, inheritance, muzzle and arming from the live config
ok 72 - helper reads speed, gravity, inheritance, muzzle and arming from the live config
  ---
  duration_ms: 22.333125
  type: 'test'
  ...
# (node:14570) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: bay solid blocks walking: every suit stops at the side wall and never ends inside it
ok 73 - bay solid blocks walking: every suit stops at the side wall and never ends inside it
  ---
  duration_ms: 19.960917
  type: 'test'
  ...
# Subtest: bay roof supports a player: landing rests at roof height and walking off falls
ok 74 - bay roof supports a player: landing rests at roof height and walking off falls
  ---
  duration_ms: 4.124167
  type: 'test'
  ...
# Subtest: capsules fit the service volume at every corner and the centre of both bays
ok 75 - capsules fit the service volume at every corner and the centre of both bays
  ---
  duration_ms: 0.214084
  type: 'test'
  ...
# Subtest: through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
ok 76 - through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
  ---
  duration_ms: 0.106666
  type: 'test'
  ...
# Subtest: projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
ok 77 - projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
  ---
  duration_ms: 28.2595
  type: 'test'
  ...
# Subtest: wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
ok 78 - wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
  ---
  duration_ms: 1.346708
  type: 'test'
  ...
# (node:14571) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 79 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 45.372708
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 80 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 1.930125
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 81 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.642
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 82 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.289458
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 83 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.930916
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 84 - one explosion applies one damage event per target
  ---
  duration_ms: 3.04275
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 85 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 50.895375
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 86 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 1.109291
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 87 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 13.193792
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 88 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 18.233084
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 89 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 1.162375
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 90 - render cadence does not change the combat simulation
  ---
  duration_ms: 155.99825
  type: 'test'
  ...
# (node:14572) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: finder costs one held slot and is universal
ok 91 - finder costs one held slot and is universal
  ---
  duration_ms: 0.897709
  type: 'test'
  ...
# Subtest: start needs 0.05 energy
ok 92 - start needs 0.05 energy
  ---
  duration_ms: 21.76075
  type: 'test'
  ...
# Subtest: drain is 0.15 per second and blocks recharge
ok 93 - drain is 0.15 per second and blocks recharge
  ---
  duration_ms: 18.809042
  type: 'test'
  ...
# Subtest: energy exhaustion stops and needs release
ok 94 - energy exhaustion stops and needs release
  ---
  duration_ms: 0.86825
  type: 'test'
  ...
# Subtest: designation tracks first hit and clears on miss
ok 95 - designation tracks first hit and clears on miss
  ---
  duration_ms: 0.609834
  type: 'test'
  ...
# Subtest: designation never passes through a wall
ok 96 - designation never passes through a wall
  ---
  duration_ms: 4.998417
  type: 'test'
  ...
# Subtest: cue event respects 15 s cooldown
ok 97 - cue event respects 15 s cooldown
  ---
  duration_ms: 76.689666
  type: 'test'
  ...
# Subtest: switch, refit and hold do not reset the cue cooldown
ok 98 - switch, refit and hold do not reset the cue cooldown
  ---
  duration_ms: 131.118375
  type: 'test'
  ...
# Subtest: stop reasons
ok 99 - stop reasons
  ---
  duration_ms: 12.587667
  type: 'test'
  ...
# Subtest: finder designation feeds the helper
ok 100 - finder designation feeds the helper
  ---
  duration_ms: 67.592042
  type: 'test'
  ...
# (node:14573) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 101 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 2.229125
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 102 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.226333
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 103 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.158875
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 104 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.241958
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 105 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.438167
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 106 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 28.925875
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 107 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.345166
  type: 'test'
  ...
# (node:14590) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: charge strength maps 0 to 120 ticks onto 0.3 to 1.0
ok 108 - charge strength maps 0 to 120 ticks onto 0.3 to 1.0
  ---
  duration_ms: 41.773417
  type: 'test'
  ...
# Subtest: fuse starts on release not on press
ok 109 - fuse starts on release not on press
  ---
  duration_ms: 76.506792
  type: 'test'
  ...
# Subtest: moving thrower inherits full velocity
ok 110 - moving thrower inherits full velocity
  ---
  duration_ms: 0.625459
  type: 'test'
  ...
# Subtest: cancel on input clear throws nothing
ok 111 - cancel on input clear throws nothing
  ---
  duration_ms: 0.236208
  type: 'test'
  ...
# Subtest: throw lock blocks a second throw for 60 ticks
ok 112 - throw lock blocks a second throw for 60 ticks
  ---
  duration_ms: 3.387625
  type: 'test'
  ...
# Subtest: impact does not detonate before fuse
ok 113 - impact does not detonate before fuse
  ---
  duration_ms: 19.136042
  type: 'test'
  ...
# Subtest: light grenade jump costs 75 HP and launches
ok 114 - light grenade jump costs 75 HP and launches
  ---
  duration_ms: 72.147166
  type: 'test'
  ...
# Subtest: blocked origin rejects without consuming
ok 115 - blocked origin rejects without consuming
  ---
  duration_ms: 0.210917
  type: 'test'
  ...
# Subtest: owner cap of five live grenades
ok 116 - owner cap of five live grenades
  ---
  duration_ms: 2.249792
  type: 'test'
  ...
# (node:14591) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: throwables config holds every section 2.1 value
ok 117 - throwables config holds every section 2.1 value
  ---
  duration_ms: 0.663583
  type: 'test'
  ...
# Subtest: spawn grants full hand pools per suit
ok 118 - spawn grants full hand pools per suit
  ---
  duration_ms: 0.817958
  type: 'test'
  ...
# Subtest: refit clamps hand pools and grants nothing
ok 119 - refit clamps hand pools and grants nothing
  ---
  duration_ms: 0.166041
  type: 'test'
  ...
# Subtest: restart clears throwable state
ok 120 - restart clears throwable state
  ---
  duration_ms: 0.214292
  type: 'test'
  ...
# Subtest: createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
ok 121 - createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
  ---
  duration_ms: 4.49125
  type: 'test'
  ...
# Subtest: station supply refills an empty pool in one second
ok 122 - station supply refills an empty pool in one second
  ---
  duration_ms: 8.497459
  type: 'test'
  ...
# Subtest: interrupted supply discards fractional progress
ok 123 - interrupted supply discards fractional progress
  ---
  duration_ms: 7.071709
  type: 'test'
  ...
# Subtest: refit clamps hand pools through the station transaction
ok 124 - refit clamps hand pools through the station transaction
  ---
  duration_ms: 5.271625
  type: 'test'
  ...
# (node:14598) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 125 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 1.09975
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 126 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.425375
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 127 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.874416
  type: 'test'
  ...
# (node:14599) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: packs: catalogue lists eleven packs and excludes repair
ok 128 - packs: catalogue lists eleven packs and excludes repair
  ---
  duration_ms: 0.76675
  type: 'test'
  ...
# Subtest: packs: legal packs per suit with empty registry
ok 129 - packs: legal packs per suit with empty registry
  ---
  duration_ms: 0.197292
  type: 'test'
  ...
# Subtest: packs: energy pack recharge equals current traversal
ok 130 - packs: energy pack recharge equals current traversal
  ---
  duration_ms: 8.593208
  type: 'test'
  ...
# Subtest: packs: shield behaviour unchanged after move
ok 131 - packs: shield behaviour unchanged after move
  ---
  duration_ms: 0.609333
  type: 'test'
  ...
# Subtest: packs: Q on energy pack is a no-op
ok 132 - packs: Q on energy pack is a no-op
  ---
  duration_ms: 0.38425
  type: 'test'
  ...
# Subtest: packs: pack change keeps lockout
ok 133 - packs: pack change keeps lockout
  ---
  duration_ms: 0.172875
  type: 'test'
  ...
# Subtest: packs: unavailable pack rejected by validateLoadout
ok 134 - packs: unavailable pack rejected by validateLoadout
  ---
  duration_ms: 0.331416
  type: 'test'
  ...
# Subtest: packs: none is illegal in presets
ok 135 - packs: none is illegal in presets
  ---
  duration_ms: 0.063292
  type: 'test'
  ...
# Subtest: veil: hidden until sensors exist
ok 136 - veil: hidden until sensors exist
  ---
  duration_ms: 0.310167
  type: 'test'
  ...
# Subtest: veil: heavy cannot equip
ok 137 - veil: heavy cannot equip
  ---
  duration_ms: 0.295584
  type: 'test'
  ...
# Subtest: veil: activation needs energy
ok 138 - veil: activation needs energy
  ---
  duration_ms: 0.151209
  type: 'test'
  ...
# Subtest: veil: idle net recharge
ok 139 - veil: idle net recharge
  ---
  duration_ms: 3.628167
  type: 'test'
  ...
# Subtest: veil: shares the ledger with jets
ok 140 - veil: shares the ledger with jets
  ---
  duration_ms: 5.111208
  type: 'test'
  ...
# Subtest: veil: no reactivation while locked
ok 141 - veil: no reactivation while locked
  ---
  duration_ms: 3.525833
  type: 'test'
  ...
# Subtest: veil: field membership
ok 142 - veil: field membership
  ---
  duration_ms: 0.162166
  type: 'test'
  ...
# Subtest: veil: field absent on depletion tick
ok 143 - veil: field absent on depletion tick
  ---
  duration_ms: 2.134208
  type: 'test'
  ...
# Subtest: veil: refit and death
ok 144 - veil: refit and death
  ---
  duration_ms: 0.444291
  type: 'test'
  ...
# Subtest: ammo pack: extended capacities
ok 145 - ammo pack: extended capacities
  ---
  duration_ms: 0.052917
  type: 'test'
  ...
# Subtest: ammo pack: slower recharge
ok 146 - ammo pack: slower recharge
  ---
  duration_ms: 6.359334
  type: 'test'
  ...
# Subtest: ammo pack: refit off clamps
ok 147 - ammo pack: refit off clamps
  ---
  duration_ms: 3.768375
  type: 'test'
  ...
# Subtest: ammo pack: refit on does not grant rounds
ok 148 - ammo pack: refit on does not grant rounds
  ---
  duration_ms: 1.159833
  type: 'test'
  ...
# Subtest: ammo pack: station fills extended pool in one second
ok 149 - ammo pack: station fills extended pool in one second
  ---
  duration_ms: 7.898167
  type: 'test'
  ...
# Subtest: ammo pack: spawn grants extended capacity
ok 150 - ammo pack: spawn grants extended capacity
  ---
  duration_ms: 0.165209
  type: 'test'
  ...
# Subtest: ammo pack: medkit cap unchanged
ok 151 - ammo pack: medkit cap unchanged
  ---
  duration_ms: 20.004666
  type: 'test'
  ...
# Subtest: ammo pack: Q does nothing
ok 152 - ammo pack: Q does nothing
  ---
  duration_ms: 0.069583
  type: 'test'
  ...
# (node:14600) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 153 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 18.228834
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 154 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 3.491708
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 155 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 2.062167
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 156 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 2.048583
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 157 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.372792
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 158 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.171958
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 159 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 5.003041
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 160 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.173958
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 161 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 1.109208
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 162 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.328666
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 163 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 0.983625
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 164 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 4.580292
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 165 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.111542
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 166 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.614333
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 167 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 2.956333
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 168 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 8.042459
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 169 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 109.573291
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 170 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.147917
  type: 'test'
  ...
# (node:14601) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: pickups: patch heals 25 over one second
ok 171 - pickups: patch heals 25 over one second
  ---
  duration_ms: 22.6765
  type: 'test'
  ...
# Subtest: pickups: full health does not collect
ok 172 - pickups: full health does not collect
  ---
  duration_ms: 0.315
  type: 'test'
  ...
# Subtest: pickups: damage cancels patch heal
ok 173 - pickups: damage cancels patch heal
  ---
  duration_ms: 8.390583
  type: 'test'
  ...
# Subtest: pickups: patch and medkit stack but never overheal
ok 174 - pickups: patch and medkit stack but never overheal
  ---
  duration_ms: 0.726625
  type: 'test'
  ...
# Subtest: pickups: crate grants half capacity
ok 175 - pickups: crate grants half capacity
  ---
  duration_ms: 0.294
  type: 'test'
  ...
# Subtest: pickups: crate ignored when full
ok 176 - pickups: crate ignored when full
  ---
  duration_ms: 0.098834
  type: 'test'
  ...
# Subtest: pickups: respawn timing
ok 177 - pickups: respawn timing
  ---
  duration_ms: 51.536875
  type: 'test'
  ...
# Subtest: pickups: swept contact
ok 178 - pickups: swept contact
  ---
  duration_ms: 0.55225
  type: 'test'
  ...
# Subtest: pickups: restart resets
ok 179 - pickups: restart resets
  ---
  duration_ms: 1.978417
  type: 'test'
  ...
# Subtest: pickups: layout clear of solids and staging
ok 180 - pickups: layout clear of solids and staging
  ---
  duration_ms: 0.446916
  type: 'test'
  ...
# (node:14602) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
ok 181 - terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
  ---
  duration_ms: 3.463958
  type: 'test'
  ...
# Subtest: denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
ok 182 - denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
  ---
  duration_ms: 29.541125
  type: 'test'
  ...
# Subtest: HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
ok 183 - HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
  ---
  duration_ms: 62.807958
  type: 'test'
  ...
# Subtest: ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
ok 184 - ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
  ---
  duration_ms: 18.716084
  type: 'test'
  ...
# Subtest: refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
ok 185 - refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
  ---
  duration_ms: 2.634709
  type: 'test'
  ...
# Subtest: refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
ok 186 - refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
  ---
  duration_ms: 8.509
  type: 'test'
  ...
# Subtest: refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
ok 187 - refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
  ---
  duration_ms: 1.736167
  type: 'test'
  ...
# Subtest: refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
ok 188 - refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
  ---
  duration_ms: 6.269416
  type: 'test'
  ...
# Subtest: refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
ok 189 - refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
  ---
  duration_ms: 1.824334
  type: 'test'
  ...
# Subtest: absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
ok 190 - absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
  ---
  duration_ms: 1.664708
  type: 'test'
  ...
# Subtest: automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
ok 191 - automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
  ---
  duration_ms: 10.161375
  type: 'test'
  ...
# Subtest: station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
ok 192 - station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
  ---
  duration_ms: 2.028375
  type: 'test'
  ...
# Subtest: repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
ok 193 - repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
  ---
  duration_ms: 0.456958
  type: 'test'
  ...
# Subtest: same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
ok 194 - same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
  ---
  duration_ms: 0.2845
  type: 'test'
  ...
# Subtest: repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
ok 195 - repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
  ---
  duration_ms: 35.233875
  type: 'test'
  ...
# Subtest: spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
ok 196 - spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
  ---
  duration_ms: 1.975375
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
ok 197 - render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
  ---
  duration_ms: 8.208416
  type: 'test'
  ...
# (node:14603) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
ok 198 - repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
  ---
  duration_ms: 5.278167
  type: 'test'
  ...
# Subtest: medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
ok 199 - medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
  ---
  duration_ms: 1.659416
  type: 'test'
  ...
# (node:14609) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: event ids are stable, unique and assigned once
ok 200 - event ids are stable, unique and assigned once
  ---
  duration_ms: 15.129334
  type: 'test'
  ...
# Subtest: two same-type events in one tick get distinct ids
ok 201 - two same-type events in one tick get distinct ids
  ---
  duration_ms: 0.327333
  type: 'test'
  ...
# Subtest: ingesting the same batch twice yields no second cue
ok 202 - ingesting the same batch twice yields no second cue
  ---
  duration_ms: 0.438708
  type: 'test'
  ...
# Subtest: multiple ticks in one frame are consumed in order
ok 203 - multiple ticks in one frame are consumed in order
  ---
  duration_ms: 0.485875
  type: 'test'
  ...
# Subtest: a render frame with zero ticks mints no events
ok 204 - a render frame with zero ticks mints no events
  ---
  duration_ms: 0.668542
  type: 'test'
  ...
# Subtest: restart with reused tick numbers does not collide or resurrect events
ok 205 - restart with reused tick numbers does not collide or resurrect events
  ---
  duration_ms: 0.302666
  type: 'test'
  ...
# Subtest: target destruction is emitted once for the real transition
ok 206 - target destruction is emitted once for the real transition
  ---
  duration_ms: 42.995042
  type: 'test'
  ...
# Subtest: the event queue keeps only the newest events up to its bound
ok 207 - the event queue keeps only the newest events up to its bound
  ---
  duration_ms: 3.115833
  type: 'test'
  ...
# (node:14613) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: adapter and event ingestion do not mutate a real run
ok 208 - adapter and event ingestion do not mutate a real run
  ---
  duration_ms: 42.788666
  type: 'test'
  ...
# Subtest: depart, pickup and complete set objective and carrier state
ok 209 - depart, pickup and complete set objective and carrier state
  ---
  duration_ms: 0.576792
  type: 'test'
  ...
# Subtest: lethal failure clears carrier and instruction immediately
ok 210 - lethal failure clears carrier and instruction immediately
  ---
  duration_ms: 1.644041
  type: 'test'
  ...
# Subtest: fractional positive hp is not dead or zero
ok 211 - fractional positive hp is not dead or zero
  ---
  duration_ms: 0.401458
  type: 'test'
  ...
# Subtest: unknown values stay unknown
ok 212 - unknown values stay unknown
  ---
  duration_ms: 0.424333
  type: 'test'
  ...
# Subtest: equipment view matches each default loadout
ok 213 - equipment view matches each default loadout
  ---
  duration_ms: 0.726291
  type: 'test'
  ...
# Subtest: repair and medical report selection, energy funding and rejection
ok 214 - repair and medical report selection, energy funding and rejection
  ---
  duration_ms: 1.298417
  type: 'test'
  ...
# Subtest: held jet at empty energy does not report thrust
ok 215 - held jet at empty energy does not report thrust
  ---
  duration_ms: 0.242041
  type: 'test'
  ...
# Subtest: online, roster, chat and station presentation stay disabled
ok 216 - online, roster, chat and station presentation stay disabled
  ---
  duration_ms: 0.27725
  type: 'test'
  ...
# (node:14614) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 217 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 3.916209
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 218 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 52.781916
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 219 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 3.896667
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 220 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 1.22175
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 221 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.940208
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 222 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.634542
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 223 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.527542
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 224 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.422125
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 225 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 6.217291
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 226 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.43925
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 227 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.42475
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 228 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.813042
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 229 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.559834
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 230 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 34.507416
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 231 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.271375
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 232 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 5.702792
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 233 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 2.883791
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 234 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.451041
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 235 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 1.121542
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 236 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 34.102459
  type: 'test'
  ...
1..236
# tests 236
# suites 0
# pass 236
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 663.192083

```

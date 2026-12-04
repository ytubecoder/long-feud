/**
 * Station condition, service and the refit transaction.
 * Pure data: no renderer, DOM or storage. One fixed station per base.
 */
import { heightAt } from './terrain.js';
import { bases, inStartRegion } from './levels/relay-valley.js';
import { SUITS, WEAPONS } from './weapons.js';
import { applyPreset, defaultPresetRecord, grantSpawnHand, handCapacity, normalisePreset, refitHandPools, sameEquipment, validateLoadout } from './loadouts.js';
import { advanceDeployerRestock, ammoCapacity, packIdOf } from './packs.js';
import { createPlayer } from './physics.js';
import { resetGame } from './game.js';
import {
  capsuleObstructed, segmentBlockedBySolids, segmentHitsTerrain, solidsOf,
} from './collision.js';
import {
  STATION_MAX_HP, STATION_REENABLE_HP, allLayouts, inHorizontalRect, layoutById, servicePositions,
} from './world-layout.js';

const WAIT_TICKS = 42;
const SUPPLY_SCALE = 120;
const REARM_TICKS = 60;
const REFIT_COOLDOWN_TICKS = 120;
const SPEED_LIMIT = 2;
const HOSTILE_RANGE = 12;
const FEET = 0.035;

export function createStations() {
  return allLayouts().map((layout) => ({
    id: layout.id,
    teamId: layout.teamId,
    hp: STATION_MAX_HP,
    maxHp: STATION_MAX_HP,
    operational: true,
    revision: 0,
    claimantId: null,
  }));
}

export function stationById(game, id) {
  return (game.stations || []).find((station) => station.id === id) || null;
}

function eyeOf(actor) {
  const suit = SUITS[actor.armourId] || SUITS.light;
  return {
    x: actor.position.x,
    y: actor.position.y + suit.eyeHeight,
    z: actor.position.z,
  };
}

function speedOf(actor) {
  const v = actor.velocity || { x: 0, y: 0, z: 0 };
  return Math.hypot(v.x, v.y, v.z);
}

function sightToFace(eye, face, game, terminalId, maxDistance) {
  if (Math.hypot(eye.x - face.x, eye.y - face.y, eye.z - face.z) > maxDistance) return false;
  const ignore = new Set(terminalId ? [terminalId] : []);
  if (segmentBlockedBySolids(eye, face, solidsOf(game), { ignoreIds: ignore })) return false;
  if (segmentHitsTerrain(eye, face)) return false;
  return true;
}

function hostileNear(station, actor, game) {
  const layout = layoutById(station.id);
  const others = [];
  if (game.player && game.player !== actor) others.push(game.player);
  for (const other of game.actors || []) if (other && other !== actor) others.push(other);
  for (const other of others) {
    if (other.alive === false || other.hp <= 0) continue;
    if (!other.teamId || other.teamId === station.teamId) continue;
    if (other.kind === 'practice') continue;
    const eye = eyeOf(other);
    const face = layout.terminalFace;
    if (Math.hypot(eye.x - face.x, eye.y - face.y, eye.z - face.z) > HOSTILE_RANGE) continue;
    if (sightToFace(eye, face, game, layout.terminalId, HOSTILE_RANGE)) return true;
  }
  return false;
}

/**
 * Eligibility ignoring the busy claim. Reason codes are stable for the later HUD.
 * Priority follows the station specification's display order.
 */
export function getStationEligibility(station, actor, game, input = null) {
  if (!station || !actor) return { ok: false, reason: 'outside' };
  const layout = layoutById(station.id);
  const sample = input || actor.input || {};
  if (!station.operational || station.hp <= 0) return { ok: false, reason: 'destroyed' };
  if (actor.alive === false || actor.hp <= 0) return { ok: false, reason: 'dead' };
  if (actor.teamId !== station.teamId) return { ok: false, reason: 'enemy_station' };
  if (hostileNear(station, actor, game)) return { ok: false, reason: 'contested' };
  const inside = inHorizontalRect(actor.position.x, actor.position.z, layout.service);
  if (!inside) return { ok: false, reason: 'outside' };
  const ground = heightAt(actor.position.x, actor.position.z);
  if (Math.abs(actor.position.y - ground) > 0.3) return { ok: false, reason: 'overflight' };
  const face = layout.terminalFace;
  if (!sightToFace(eyeOf(actor), face, game, layout.terminalId, 4)) return { ok: false, reason: 'los' };
  if (speedOf(actor) > SPEED_LIMIT) return { ok: false, reason: 'speed' };
  if (sample.ski || sample.jet || sample.fire || sample.shieldPressed || actor.medkit) {
    return { ok: false, reason: 'activity' };
  }
  if (actor.lastDamageAt != null && (game.simTime || 0) - actor.lastDamageAt < 3 - 1e-9) {
    return { ok: false, reason: 'damage_recovery' };
  }
  return { ok: true, reason: '' };
}

function deny(game, actor, reason, extra = {}) {
  actor.denial = reason;
  const now = game.simTime || 0;
  if (actor.lastDenialReason === reason && now - (actor.lastDenialAt || -Infinity) < 1) return;
  actor.lastDenialReason = reason;
  actor.lastDenialAt = now;
  game.events.push({ type: 'station_denied', tick: game.tick, actorId: actor.id, reason, ...extra });
}

function interested(actor, input, inside) {
  return inside || Boolean(actor.refit) || Boolean(input?.refitPressed) || Boolean(actor.autoRefit && actor.autoArmed);
}

function cancelRefit(game, actor, reason) {
  if (!actor.refit) return;
  const id = actor.refit.id;
  actor.refit = null;
  actor.denial = reason;
  game.events.push({ type: 'refit_cancelled', tick: game.tick, actorId: actor.id, requestId: id, reason });
}

function makeRefit(game, actor) {
  return {
    id: ++game.refitSeq,
    started: false,
    ticks: 0,
    preset: normalisePreset(actor.pendingPreset),
    stationId: null,
  };
}

/**
 * Friendly service volume owns the use key, including when the station will
 * deny the press. An enemy volume does not.
 */
export function stationClaimsUse(game, actor) {
  if (!actor?.position || actor.teamId == null) return false;
  for (const station of game?.stations || []) {
    if (!station || station.teamId !== actor.teamId) continue;
    const layout = layoutById(station.id);
    if (!layout?.service) continue;
    if (inHorizontalRect(actor.position.x, actor.position.z, layout.service)) return true;
  }
  return false;
}

/** Latch one manual refit edge. Invalid presses deny and do not arm a timer. */
export function noteRefitPress(game, actor, input) {
  if (!input?.refitPressed || !actor || actor.refit) return;
  if ((actor.refitCooldownTicks || 0) > 0) {
    deny(game, actor, 'refit_cooldown');
    return;
  }
  if (!actor.pendingPreset) {
    deny(game, actor, 'illegal_preset');
    return;
  }
  actor.refit = makeRefit(game, actor);
}

export function notePresetInput(actor, input) {
  if (!actor || !input) return null;
  if (Object.prototype.hasOwnProperty.call(input, 'autoRefit')) actor.autoRefit = Boolean(input.autoRefit);
  if (Object.prototype.hasOwnProperty.call(input, 'resupplyOnly')) actor.resupplyOnly = Boolean(input.resupplyOnly);
  if (input.pendingPreset) return queuePreset(actor, input.pendingPreset);
  if (input.presetId) return queuePreset(actor, defaultPresetRecord(input.presetId));
  return null;
}

/** Intent only. A changed record cancels a pending refit and grants nothing. See prepareSpawn for the ready-pad exception. */
export function queuePreset(actor, preset) {
  const next = normalisePreset(preset);
  const prev = actor.pendingPreset;
  const same = prev
    && prev.armourId === next.armourId
    && prev.packId === next.packId
    && prev.id === next.id
    && prev.items.join('\0') === next.items.join('\0');
  if (same) return { ok: true, changed: false, preset: prev };
  next.revision = Math.max(next.revision, (prev?.revision || 0) + 1);
  if (prev && next.revision === prev.revision) next.revision = prev.revision + 1;
  actor.pendingPreset = next;
  let cancelled = '';
  if (actor.refit) {
    actor.refit = null;
    cancelled = 'preset_changed';
    actor.denial = cancelled;
  }
  return { ok: true, changed: true, preset: next, cancelled };
}

function grantSupply(actor, game) {
  const suit = SUITS[actor.armourId] || SUITS.light;
  const rate = suit.maxHp * 0.2;
  const room = Math.max(0, actor.maxHp - actor.hp);
  if (room > 0) {
    actor.hpAcc = (actor.hpAcc || 0) + rate;
    while (actor.hpAcc >= SUPPLY_SCALE && actor.hp < actor.maxHp - 1e-9) {
      const space = actor.maxHp - actor.hp;
      if (space >= 1) {
        actor.hp += 1;
        actor.hpAcc -= SUPPLY_SCALE;
      } else {
        actor.hp = actor.maxHp;
        actor.hpAcc = 0;
      }
    }
    if (actor.hp > actor.maxHp) actor.hp = actor.maxHp;
  } else {
    actor.hpAcc = 0;
  }
  if (!actor.ammoFrac) actor.ammoFrac = {};
  for (const resource of Object.keys(actor.ammo || {})) {
    const capacity = actor.ammoCapacity?.[resource];
    const cap = capacity == null ? null : capacity;
    if (!(cap > 0)) continue;
    let frac = (actor.ammoFrac[resource] || 0) + cap;
    let ammo = actor.ammo[resource] || 0;
    while (frac >= SUPPLY_SCALE && ammo < cap) {
      ammo += 1;
      frac -= SUPPLY_SCALE;
    }
    if (ammo >= cap) frac = 0;
    actor.ammo[resource] = ammo;
    actor.ammoFrac[resource] = frac;
  }
  if (actor.hand) {
    if (!actor.handSupply) actor.handSupply = { handGrenade: 0, mine: 0, beacon: 0 };
    const pools = handCapacity(actor.armourId, packIdOf(actor));
    // Mines are not proximity supplies (Tribes 1): only spawn and refit restock them.
    for (const key of ['handGrenade', 'beacon']) {
      const cap = pools[key];
      if (!(cap > 0)) continue;
      let frac = (actor.handSupply[key] || 0) + cap;
      let count = actor.hand[key] || 0;
      while (frac >= SUPPLY_SCALE && count < cap) {
        count += 1;
        frac -= SUPPLY_SCALE;
      }
      if (count >= cap) frac = 0;
      actor.hand[key] = count;
      actor.handSupply[key] = frac;
    }
  }
  if ((actor.medkits || 0) < 1) {
    actor.medkitSupplyTicks = (actor.medkitSupplyTicks || 0) + 1;
    if (actor.medkitSupplyTicks >= SUPPLY_SCALE) {
      actor.medkits = 1;
      actor.medkitSupplyTicks = 0;
    }
  } else actor.medkitSupplyTicks = 0;
  advanceDeployerRestock(game, actor);
}

function resetSupply(actor, options = {}) {
  actor.serviceTicks = 0;
  actor.serviceStationId = null;
  actor.hpAcc = 0;
  actor.ammoFrac = {};
  actor.medkitSupplyTicks = 0;
  if (actor.handSupply) actor.handSupply = { handGrenade: 0, mine: 0, beacon: 0 };
  // Pause keeps deployer restock progress. Every other break starts it over.
  if (!options.keepPackRestock && actor.packRestockTicks) {
    actor.packRestockTicks = 0;
    actor.packRestockHeld = false;
  }
}

/** A station refit, changed or unchanged, fills the mine pool. Proximity supply does not. */
function restockMines(actor) {
  if (!actor.hand) return;
  actor.hand.mine = handCapacity(actor.armourId, packIdOf(actor)).mine;
}

function finishRefit(game, actor, station) {
  const request = actor.refit;
  if (!request) return;
  const preset = request.preset;
  if (!actor.pendingPreset || actor.pendingPreset.revision !== preset.revision) {
    cancelRefit(game, actor, 'preset_changed');
    return;
  }
  const registry = game.packRegistry || null;
  const valid = validateLoadout(preset.armourId, { items: preset.items, pack: preset.packId, medkits: 0 }, registry);
  if (!valid.ok) {
    cancelRefit(game, actor, 'illegal_preset');
    game.events.push({
      type: 'refit_rejected', tick: game.tick, actorId: actor.id, requestId: request.id,
      reason: valid.reason, itemId: valid.itemId || null,
    });
    return;
  }
  if (capsuleObstructed(actor.position, preset.armourId, solidsOf(game))) {
    cancelRefit(game, actor, 'obstructed');
    game.events.push({
      type: 'refit_rejected', tick: game.tick, actorId: actor.id, requestId: request.id, reason: 'obstructed',
    });
    return;
  }
  if (sameEquipment(actor, preset)) {
    actor.refit = null;
    actor.denial = 'already_equipped';
    restockMines(actor);
    game.events.push({
      type: 'refit_unchanged', tick: game.tick, actorId: actor.id, requestId: request.id, reason: 'already_equipped',
    });
    return;
  }
  const applied = applyPreset(actor, preset, 'refit', registry);
  actor.refit = null;
  if (!applied.ok) {
    cancelRefit(game, actor, applied.reason || 'illegal_preset');
    return;
  }
  refitHandPools(actor, actor.armourId, game);
  restockMines(actor);
  actor.refitCooldownTicks = REFIT_COOLDOWN_TICKS;
  game.events.push({
    type: 'refit_committed', tick: game.tick, actorId: actor.id, requestId: request.id,
    stationId: station.id, suit: actor.armourId, pack: actor.pack,
  });
}

function inVisitMargin(actor) {
  for (const layout of allLayouts()) {
    if (inHorizontalRect(actor.position.x, actor.position.z, layout.visitMargin)) return true;
  }
  return false;
}

function actorList(game, actors) {
  if (actors && actors.length) return actors.filter(Boolean);
  const list = [];
  if (game.player) list.push(game.player);
  for (const actor of game.actors || []) if (actor) list.push(actor);
  return list;
}

/**
 * Claims, refit commit and timed supply. Damage has already been applied.
 * A released claim stays empty until the next tick.
 */
export function stepStations(game, actors, input = null, dt = 1 / 120) {
  if (!game || game.paused || !(dt > 0)) return game;
  const list = actorList(game, actors);
  for (const actor of list) {
    if ((actor.refitCooldownTicks || 0) > 0) actor.refitCooldownTicks -= 1;
    if (inVisitMargin(actor)) actor.awayTicks = 0;
    else {
      actor.awayTicks = (actor.awayTicks || 0) + 1;
      if (actor.awayTicks >= REARM_TICKS) actor.autoArmed = true;
    }
  }
  for (const station of game.stations || []) {
    const layout = layoutById(station.id);
    const eligible = [];
    const reports = new Map();
    for (const actor of list) {
      const sample = actor === game.player && input ? input : (actor.input || (actor === game.player ? input : null));
      const report = getStationEligibility(station, actor, game, sample || {});
      reports.set(actor, report);
      if (report.ok) eligible.push(actor);
    }
    const ids = eligible.map((actor) => actor.id);
    const previous = station.claimantId;
    if (previous && ids.includes(previous)) {
      // The occupant keeps the bay, including when already fully supplied.
    } else if (previous) {
      station.claimantId = null;
    } else if (ids.length) {
      ids.sort((a, b) => String(a).localeCompare(String(b)));
      station.claimantId = ids[0];
    }
    for (const actor of list) {
      const sample = actor === game.player && input ? input : (actor.input || {});
      const report = reports.get(actor);
      const inside = inHorizontalRect(actor.position.x, actor.position.z, layout.service);
      const owns = station.claimantId === actor.id && report.ok;
      if (report.ok && !owns) {
        if (interested(actor, sample, inside)) deny(game, actor, 'busy');
        if (actor.refit && actor.refit.stationId === station.id) cancelRefit(game, actor, 'busy');
        if (actor.serviceStationId === station.id) resetSupply(actor);
        continue;
      }
      if (!report.ok) {
        const aimedHere = Boolean(actor.refit && actor.refit.stationId === station.id);
        const relevant = inside || aimedHere;
        if (relevant && interested(actor, sample, inside)) deny(game, actor, report.reason);
        if (actor.refit && (aimedHere || (inside && (!actor.refit.stationId || actor.refit.stationId === station.id)))) {
          cancelRefit(game, actor, report.reason);
        }
        if (actor.serviceStationId === station.id) resetSupply(actor);
        continue;
      }
      actor.denial = '';
      if (actor.autoRefit && actor.autoArmed && !actor.resupplyOnly && !actor.refit && actor.pendingPreset
        && !((actor.refitCooldownTicks || 0) > 0)) {
        actor.autoArmed = false;
        if (!sameEquipment(actor, actor.pendingPreset)) actor.refit = makeRefit(game, actor);
        else {
          actor.denial = 'already_equipped';
          game.events.push({
            type: 'refit_unchanged', tick: game.tick, actorId: actor.id, reason: 'already_equipped', automatic: true,
          });
        }
      }
      if (actor.refit && !actor.refit.stationId) actor.refit.stationId = station.id;
      if (actor.refit && actor.refit.stationId === station.id) {
        if (actor.pendingPreset && actor.refit.preset.revision !== actor.pendingPreset.revision) {
          cancelRefit(game, actor, 'preset_changed');
        } else if (!actor.refit.started) {
          actor.refit.started = true;
          actor.refit.ticks = 1;
        } else {
          actor.refit.ticks += 1;
        }
        if (actor.refit && actor.refit.ticks === WAIT_TICKS) finishRefit(game, actor, station);
      }
      if (actor.serviceStationId !== station.id) {
        resetSupply(actor, { keepPackRestock: actor.packRestockHeld === true });
      }
      actor.serviceStationId = station.id;
      actor.serviceTicks = (actor.serviceTicks || 0) + 1;
      if (actor.serviceTicks > WAIT_TICKS) {
        rememberCapacities(actor);
        grantSupply(actor, game);
      }
    }
  }
  for (const actor of list) {
    if (!actor.refit || actor.refit.stationId) continue;
    const insideAny = (game.stations || []).some((station) => (
      inHorizontalRect(actor.position.x, actor.position.z, layoutById(station.id).service)
    ));
    if (!insideAny) cancelRefit(game, actor, 'outside');
  }
  for (const actor of list) {
    if (!actor?.packRestockHeld) continue;
    const inside = (game.stations || []).some((station) => (
      inHorizontalRect(actor.position.x, actor.position.z, layoutById(station.id).service)
    ));
    if (!inside) {
      actor.packRestockTicks = 0;
      actor.packRestockHeld = false;
    }
  }
  return game;
}

function rememberCapacities(actor) {
  if (!actor.ammo) actor.ammo = {};
  const suitId = SUITS[actor.armourId] ? actor.armourId : 'light';
  const next = {};
  for (const itemId of actor.slots || []) {
    const item = WEAPONS[itemId];
    if (!item || item.kind === 'tool' || !item.resource) continue;
    const capacity = ammoCapacity(item.resource, suitId, packIdOf(actor));
    if (capacity > 0) next[item.resource] = capacity;
  }
  for (const resource of Object.keys(actor.ammoFrac || {})) {
    if (next[resource] == null) delete actor.ammoFrac[resource];
  }
  actor.ammoCapacity = next;
  for (const resource of Object.keys(next)) {
    if (actor.ammo[resource] == null) actor.ammo[resource] = 0;
  }
}

export function applyStationDamage(game, station, raw) {
  if (!station || !(raw > 0)) return { hpDamage: 0 };
  if (station.hp <= 0 && !station.operational) return { hpDamage: 0, hp: 0 };
  const hpDamage = Math.min(station.hp, raw);
  station.hp -= hpDamage;
  if (hpDamage > 0) station.revision += 1;
  game.events.push({
    type: 'damage_applied', tick: game.tick, kind: 'station', stationId: station.id,
    targetId: station.id, rawDamage: raw, absorbed: 0, hpDamage, hp: station.hp, self: false,
  });
  if (station.hp <= 0) {
    station.hp = 0;
    if (station.operational) {
      station.operational = false;
      station.claimantId = null;
      station.revision += 1;
      game.events.push({ type: 'station_destroyed', tick: game.tick, stationId: station.id, hp: 0 });
    }
  }
  return { hpDamage, hp: station.hp };
}

export function applyStationRepair(game, station, amount) {
  if (!station || !(amount > 0) || station.hp >= station.maxHp) return 0;
  const applied = Math.min(station.maxHp - station.hp, amount);
  station.hp += applied;
  if (applied > 0) station.revision += 1;
  const enabled = !station.operational && station.hp >= STATION_REENABLE_HP;
  if (enabled) {
    station.operational = true;
    station.revision += 1;
    game.events.push({ type: 'station_enabled', tick: game.tick, stationId: station.id, hp: station.hp });
    if (game.mode === 'repair-drill' && station.id === 'home' && !game.drillComplete) {
      game.drillComplete = true;
      game.events.push({ type: 'repair_drill_complete', tick: game.tick, stationId: station.id, hp: station.hp });
    }
  }
  game.events.push({
    type: 'station_repaired', tick: game.tick, stationId: station.id, amount: applied, hp: station.hp, enabled,
  });
  return applied;
}

export function resumeStations(game) {
  if (game) game.paused = false;
}

export function pauseStations(game, actors = []) {
  if (!game) return;
  game.paused = true;
  for (const station of game.stations || []) station.claimantId = null;
  const list = actors.length ? actors : actorList(game);
  for (const actor of list) {
    if (!actor) continue;
    if (actor.refit) cancelRefit(game, actor, 'paused');
    resetSupply(actor, { keepPackRestock: true });
    if ((actor.packRestockTicks || 0) > 0) actor.packRestockHeld = true;
  }
}

/** Explicit restart. Applies the selected preset as spawn grants. */
export function restartExercise(player, game, preset = null) {
  const keepAuto = player?.autoRefit === true;
  const keepResupply = player?.resupplyOnly === true;
  const chosen = normalisePreset(preset || player?.pendingPreset || defaultPresetRecord(player?.armourId || 'light'));
  const fresh = createPlayer(SUITS[chosen.armourId] ? chosen.armourId : 'light');
  for (const key of Object.keys(player)) if (!(key in fresh)) delete player[key];
  Object.assign(player, fresh);
  const registry = game.packRegistry || null;
  const applied = applyPreset(player, chosen, 'spawn', registry);
  if (!applied.ok) applyPreset(player, defaultPresetRecord('light'), 'spawn', registry);
  player.pendingPreset = normalisePreset(applied.ok ? chosen : defaultPresetRecord('light'));
  player.autoRefit = keepAuto;
  player.resupplyOnly = keepResupply;
  player.autoArmed = true;
  player.position = { x: fresh.position.x, y: fresh.position.y, z: fresh.position.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  resetGame(game);
  game.player = player;
  game.mode = 'exercise';
  game.events = [{ type: 'spawn', tick: 0, presetId: player.pendingPreset.id, suit: player.armourId }];
  return player;
}

/** Separate practice session. No flag clock. Completes when home service returns. */
export function startRepairDrill(player, game) {
  restartExercise(player, game, defaultPresetRecord('medium'));
  const spot = servicePositions('home')[4];
  player.position = { x: spot.x, y: heightAt(spot.x, spot.z) + FEET, z: spot.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = true;
  const index = (player.slots || []).indexOf('repair');
  if (index >= 0) {
    player.selectedIndex = index;
    player.selected = 'repair';
    player.equipDelay = 0;
  }
  const home = stationById(game, 'home');
  home.hp = 0;
  home.operational = false;
  home.claimantId = null;
  home.revision = 1;
  game.mode = 'repair-drill';
  game.phase = 'ready';
  game.elapsed = 0;
  game.hits = 0;
  game.drillComplete = false;
  game.events.push({ type: 'repair_drill_started', tick: game.tick, stationId: 'home' });
  return player;
}

/** Home start region (apron plus building, horizontal) united with the home bay approach. */
export function inStagingUnion(position) {
  if (inStartRegion(bases.home, position.x, position.z)) return true;
  const corridor = layoutById('home').approach;
  return inHorizontalRect(position.x, position.z, corridor)
    && Math.abs(position.y - heightAt(position.x, position.z)) <= 0.3;
}

/**
 * Spawn preparation (owner decision, 4 December 2026): a ready exercise whose
 * living player is still inside the staging union. It closes on the same tick
 * test that starts the solo clock. The repair drill never prepares.
 */
export function inSpawnPreparation(game, player) {
  return Boolean(game && player?.position) && game.mode === 'exercise' && game.phase === 'ready'
    && player.alive !== false && inStagingUnion(player.position);
}

/**
 * Queue the preset, then, during spawn preparation only, apply it at once as a
 * fresh spawn grant at the current feet position: full health, energy, ammunition,
 * one Medkit, and full hand pools (grenades, mines, beacons) for the new suit and
 * pack. Otherwise intent only.
 */
export function prepareSpawn(player, game, preset) {
  const queued = queuePreset(player, preset);
  if (!inSpawnPreparation(game, player)) return { ...queued, applied: false, reason: 'not_preparing' };
  const next = normalisePreset(player.pendingPreset);
  if (sameEquipment(player, next)) return { ...queued, applied: false, reason: 'already_equipped' };
  if (capsuleObstructed(player.position, next.armourId, solidsOf(game))) {
    return { ...queued, applied: false, reason: 'obstructed' };
  }
  const applied = applyPreset(player, next, 'spawn', game.packRegistry || null);
  if (!applied.ok) return { ...queued, applied: false, reason: applied.reason || 'illegal_preset' };
  grantSpawnHand(player);
  player.velocity = { x: 0, y: 0, z: 0 };
  player.autoArmed = true;
  game.events.push({
    type: 'spawn_prepared', tick: game.tick, actorId: player.id, presetId: next.id, suit: player.armourId, pack: player.pack,
  });
  return { ...queued, applied: true, reason: '' };
}

export { servicePositions };

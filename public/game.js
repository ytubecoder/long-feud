import { HOME_FLAG, ENEMY_FLAG, heightAt } from './terrain.js';
import { ARMOURS, createPlayer, stepPlayer, FIXED_DT } from './physics.js';
import { applyToolWork, beginCombatTick, endCombatTick, killPlayer } from './combat.js';
import { rechargeRate } from './resources.js';
import { createPackRegistry, notePackPose } from './packs.js';
import { PRACTICE_TARGET_HP } from './weapons.js';
import {
  boundary as boundaryRules, practiceTargets,
  outsideMission, inTerrainEdgeBand,
} from './levels/relay-valley.js';
import { grantSpawnHand } from './loadouts.js';
import { cancelHandCharge } from './throwables.js';
import { clearFinder } from './targeting.js';
import { resetPickups, stepPickups } from './pickups.js';
import { allSolids } from './world-layout.js';
import { createStations, inStagingUnion, notePresetInput, noteRefitPress, stationClaimsUse, stepStations } from './stations.js';

/** All objective/combat rules use simulation coordinates, never camera interpolation. */
export function pointSegmentDistanceSquared(point, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const length = dx * dx + dy * dy + dz * dz;
  const t = length > 1e-12 ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy + (point.z - a.z) * dz) / length)) : 0;
  return (point.x - a.x - t * dx) ** 2 + (point.y - a.y - t * dy) ** 2 + (point.z - a.z - t * dz) ** 2;
}

export function flagPosition(point) {
  return { x: point.x, y: heightAt(point.x, point.z) + 2, z: point.z };
}

export function createGame() {
  const game = {
    phase: 'ready', elapsed: 0, hits: 0, cooldown: 0, nextId: 0, explosionId: 0,
    tick: 0, simTime: 0, projectiles: [], throwables: [], beacons: [], events: [],
    explosionQueue: [], explosionIncoming: [],
    jetFraction: 0, shieldAbsorbed: false,
    finderTick: null, helper: null, targetPoints: null,
    lastRejectReason: '', lastRejectAt: -Infinity,
    boundaryTime: boundaryRules.countdownSeconds,
    outsideMission: false,
    pickups: [],
    stations: createStations(), solids: allSolids(), actors: [], damageQueue: [],
    mode: 'exercise', drillComplete: false, refitSeq: 0, paused: false, player: null,
    packRegistry: createPackRegistry(),
    toolPlan: null, toolDemand: 0, toolPaid: 0, toolReject: '',
    targets: practiceTargets.map(({ x, z }, id) => ({
      id, position: { x, y: heightAt(x, z) + 5, z }, radius: 3.7, respawn: 0,
      hp: PRACTICE_TARGET_HP, maxHp: PRACTICE_TARGET_HP, kind: 'practice', teamId: null,
    })),
  };
  resetPickups(game);
  return game;
}

export function resetGame(game) {
  const packRegistry = game?.packRegistry;
  Object.assign(game, createGame());
  if (packRegistry) game.packRegistry = packRegistry;
  resetPickups(game);
}

/**
 * Combat spawn. Physics creates the body; hand pools are granted here because
 * the movement module does not own carried equipment.
 */
export function spawnPlayer(suitId = 'light', spawn) {
  const player = createPlayer(suitId, spawn);
  grantSpawnHand(player);
  return player;
}

/** Hostile damage resolved in the combat phase, before refit commit and supply. */
export function queueDamage(game, entry) {
  if (!game.damageQueue) game.damageQueue = [];
  game.damageQueue.push(entry);
}

/** Fresh solo attempt. Mutates the existing player and game objects. */
export function clearAttempt(player, game, suit = player?.armourId || 'light') {
  const finderLive = player?.finder?.active || player?.finder?.point != null || player?.finder?.range != null;
  const actorId = player?.id || 'player';
  const fresh = createPlayer(suit);
  grantSpawnHand(fresh);
  for (const key of Object.keys(player)) if (!(key in fresh)) delete player[key];
  Object.assign(player, fresh);
  player.drainBeam = { state: 'idle', targetId: null, startedTick: -1 };
  player.lastDisruptedTick = -1;
  player.firing = false;
  player.lanceLockTick = -1;
  resetGame(game);
  if (finderLive) {
    game.events.push({
      type: 'laser_finder_stopped', tick: game.tick || 0, actorId, reason: 'reset',
    });
  }
  return player;
}

function lanceBusy(actor, game) {
  if (!actor) return false;
  const state = actor.drainBeam?.state;
  if (state === 'active' || state === 'starved') return true;
  return actor.lanceLockTick === game.tick;
}

function frozen(game, player) {
  return game.phase === 'complete' || game.phase === 'failed' || player.alive === false;
}

/** A boundary death takes the same death path as combat: beams, finder, Veil, medkit and patch stop. */
function failBoundary(game, player, cause) {
  if (player.alive === false || game.phase === 'failed' || game.phase === 'complete') return;
  killPlayer(game, player, cause);
  game.phase = 'failed';
}

/**
 * Mission square and the outer terrain band. Horizontal position only:
 * height never counts as inside. A completed run is left complete.
 */
function stepBoundary(game, player, dt) {
  if (game.phase === 'complete' || game.phase === 'failed' || player.alive === false) return;
  const { x, z } = player.position;
  const outside = outsideMission(x, z);
  const edge = inTerrainEdgeBand(x, z);
  game.outsideMission = outside || edge;
  if ((outside || edge) && game.phase === 'carrying' && boundaryRules.flagOnLeave === 'return-to-stand') {
    game.phase = 'outbound';
    game.events.push({ type: 'flag_returned', tick: game.tick });
  }
  if (edge) {
    failBoundary(game, player, 'terrain-edge');
    return;
  }
  if (outside) {
    game.boundaryTime = Math.max(0, game.boundaryTime - dt);
    if (game.boundaryTime <= 0) failBoundary(game, player, 'boundary');
    return;
  }
  const full = boundaryRules.countdownSeconds;
  if (game.boundaryTime < full) {
    game.boundaryTime = Math.min(full, game.boundaryTime + boundaryRules.refillPerSecond * dt);
  }
}

/** Death and a finished exercise drop a charge. Later frozen ticks stay silent. */
function releaseChargeOnFreeze(game, player) {
  if (!player?.throwCharge) return;
  if (player.alive === false) cancelHandCharge(game, player, 'death');
  else if (game.phase === 'complete' || game.phase === 'failed') cancelHandCharge(game, player, 'frozen');
}

function collectPickups(game, player, previous) {
  if (frozen(game, player)) return;
  const id = player.id != null ? player.id : 'player';
  const from = previous || player.position;
  stepPickups(game, [player], {
    [id]: { x: from.x, y: from.y, z: from.z },
  }, game.tick || 0);
}

function applyObjectives(game, player, previous, dt) {
  const position = player.position;
  if (game.phase === 'ready' && !inStagingUnion(position)) {
    game.phase = 'outbound';
    game.events.push({ type: 'depart' });
  }
  if (game.phase === 'outbound' || game.phase === 'carrying') game.elapsed += dt;
  if (game.phase === 'outbound' && pointSegmentDistanceSquared(flagPosition(ENEMY_FLAG), previous, position) < 81) {
    game.phase = 'carrying';
    game.events.push({ type: 'pickup' });
  } else if (game.phase === 'carrying' && pointSegmentDistanceSquared(flagPosition(HOME_FLAG), previous, position) < 81) {
    game.phase = 'complete';
    game.events.push({ type: 'complete', elapsed: game.elapsed });
  }
}

/**
 * Combat plus objectives for a player pose the caller already integrated.
 * Existing objective tests set the segment endpoints themselves.
 */
function clearFinderOnFreeze(game, player) {
  if ((game.phase === 'complete' || game.phase === 'failed') && player?.alive !== false) {
    clearFinder(player);
  }
}

/** Station refit owns the refit key (T) inside a friendly service volume. Otherwise it removes a beacon. */
function withUsePress(game, player, input) {
  if (!input) return input;
  if (stationClaimsUse(game, player)) return { ...input, beaconRemovePressed: false };
  if (input.refitPressed) return { ...input, beaconRemovePressed: true };
  return input;
}

export function stepGame(game, player, input, previousPosition, eyeHeight, dt) {
  if (frozen(game, player)) {
    clearFinder(player);
    game.events = [];
    return game;
  }
  const start = previousPosition || player.position;
  notePackPose(game, player, input, eyeHeight, start);
  try {
    beginCombatTick(game, player, withUsePress(game, player, input), dt, eyeHeight);
    if (!frozen(game, player)) endCombatTick(game, player, dt, { start, end: player.position });
    if (!frozen(game, player)) applyObjectives(game, player, start, dt);
    if (!frozen(game, player)) stepBoundary(game, player, dt);
    clearFinderOnFreeze(game, player);
    collectPickups(game, player, start);
    releaseChargeOnFreeze(game, player);
    return game;
  } finally {
    delete game.packPose;
  }
}

/**
 * Canonical tick: edges and shots from the start pose, one shared energy
 * allocation, then movement, projectiles, damage, healing, recharge, objectives.
 * Jets, Shield upkeep and the finder are paid inside beginCombatTick.
 * Recharge waits until jets are released, the finder is not drawing, Shield is
 * off, and this tick absorbed no Shield damage.
 */
export function stepSimulation(game, player, input = {}, dt = FIXED_DT) {
  if (!(dt > 0)) return game;
  if (game.paused) {
    game.events = [];
    return game;
  }
  if (frozen(game, player)) {
    clearFinder(player);
    game.events = [];
    return game;
  }
  game.player = player;
  const eyeHeight = ARMOURS[player.armourId]?.eyeHeight || ARMOURS.light.eyeHeight;
  const start = { x: player.position.x, y: player.position.y, z: player.position.z };
  notePackPose(game, player, input, eyeHeight, start);
  try {
    beginCombatTick(game, player, withUsePress(game, player, input), dt, eyeHeight);
    notePresetInput(player, input);
    noteRefitPress(game, player, input);
    if (player.alive !== false && game.phase !== 'failed') {
      stepPlayer(player, input, dt, { energyManaged: true, jetFraction: game.jetFraction || 0 });
    }
    if (player.recovering) {
      releaseChargeOnFreeze(game, player);
      return game;
    }
    if (!frozen(game, player)) endCombatTick(game, player, dt, { start, end: player.position });
    applyToolWork(game, player);
    const actors = [player];
    for (const actor of game.actors || []) if (actor && actor !== player) actors.push(actor);
    stepStations(game, actors, input, dt);
    if (!frozen(game, player) && game.mode !== 'repair-drill') applyObjectives(game, player, start, dt);
    if (!frozen(game, player)) stepBoundary(game, player, dt);
    const jetHeld = Boolean(input.jet);
    const shieldBusy = player.shieldActive || game.shieldAbsorbed;
    const finderBusy = game.finderTick?.blocksRecharge === true;
    const toolBusy = (game.toolDemand || 0) > 0;
    const suited = ARMOURS[player.armourId] || ARMOURS.light;
    if (!jetHeld && !shieldBusy && !finderBusy && !toolBusy && !lanceBusy(player, game) && player.alive !== false && game.phase !== 'failed' && game.phase !== 'complete') {
      player.energy = Math.min(1, player.energy + rechargeRate(suited, player.pack) * dt);
    }
    if (game.phase !== 'failed' && game.phase !== 'complete') {
      for (const actor of game.actors || []) {
        if (!actor || actor === player || actor.alive === false) continue;
        const actorJet = Boolean(actor.control?.jet);
        const actorShield = Boolean(actor.shieldActive || actor.absorbedThisTick);
        if (actorJet || actorShield || lanceBusy(actor, game)) continue;
        const actorArmour = ARMOURS[actor.armourId] || ARMOURS.light;
        actor.energy = Math.min(1, (actor.energy || 0) + rechargeRate(actorArmour, actor.pack) * dt);
      }
    }
    clearFinderOnFreeze(game, player);
    collectPickups(game, player, start);
    releaseChargeOnFreeze(game, player);
    return game;
  } finally {
    delete game.packPose;
  }
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60), t = Math.floor((seconds % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${t}`;
}

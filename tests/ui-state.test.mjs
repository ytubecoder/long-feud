import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS } from '../public/weapons.js';
import { flagPosition, formatTime } from '../public/game.js';
import { createPlayer } from '../public/physics.js';
import { adaptSnapshot, adaptState, buildSnapshot, capabilityFlags } from '../public/ui/state.js';
import { projectHud } from '../public/ui/hud.js';
import {
  beginFrame, createEventLog, endFrame, eventQueue, ingestSimulationTick, startSession,
} from '../public/ui/events.js';
import {
  ENEMY_FLAG, HOME_FLAG, FIXED_DT, fresh, hold, leavePad, placeOnFlag, standInBay, step, still,
} from './fixtures/ui-fixtures.mjs';

function copyInput(input) {
  return { ...input };
}

test('adapter and event ingestion do not mutate a real run', () => {
  const control = fresh();
  const adapted = fresh();
  const log = createEventLog();
  startSession(log, 'mutation');
  for (let tick = 0; tick < 40; tick += 1) {
    const input = still({
      forward: tick < 20 ? 1 : 0,
      jet: tick % 5 === 0,
      ski: tick % 2 === 0,
      fire: tick === 3 || tick === 8,
      pitch: 0.2,
    });
    if (tick === 10) {
      leavePad(control.player);
      leavePad(adapted.player);
    }
    step(control.game, control.player, copyInput(input));
    step(adapted.game, adapted.player, copyInput(input));
    const snap = buildSnapshot(adapted.game, adapted.player, input);
    if (snap.stations[0]) snap.stations[0].hp = -50;
    snap.player.hp = -50;
    const view = adaptSnapshot(snap);
    view.health.hp = -999;
    if (view.stations.facts[0]) view.stations.facts[0].hp = -1;
    ingestSimulationTick(log, adapted.game, adapted.player);
    endFrame(log);
    assert.deepEqual(adapted.player, control.player);
    assert.deepEqual(adapted.game, control.game);
  }
});

test('depart, pickup and complete set objective and carrier state', () => {
  const { game, player } = fresh();
  step(game, player, still());
  assert.equal(game.phase, 'ready');
  let view = adaptState(game, player, still());
  assert.equal(view.objective.phase, 'ready');
  assert.equal(view.objective.carrier, false);
  assert.equal(view.objective.carrierInstruction, null);
  assert.equal(view.objective.instructionKey, 'exercise.ready');
  assert.equal(view.objective.instruction, 'Leave the home pad to start');
  assert.equal(view.objective.marker.role, 'enemy');

  leavePad(player);
  step(game, player, still());
  assert.equal(game.phase, 'outbound');
  assert.ok(game.events.some((event) => event.type === 'depart'));
  view = adaptState(game, player, still());
  assert.equal(view.objective.phase, 'outbound');
  assert.equal(view.objective.carrier, false);
  assert.equal(view.objective.carrierInstruction, null);
  assert.equal(view.objective.instructionKey, 'exercise.outbound');
  assert.equal(view.objective.instruction, 'Recover the enemy standard');
  assert.equal(view.objective.result, null);

  placeOnFlag(player, ENEMY_FLAG);
  step(game, player, still());
  assert.equal(game.phase, 'carrying');
  assert.ok(game.events.some((event) => event.type === 'pickup'));
  game.events = [];
  view = adaptState(game, player, still());
  assert.equal(view.objective.carrier, true);
  assert.equal(view.objective.instructionKey, 'flag.local_carrier');
  assert.equal(view.objective.instruction, 'YOU HAVE THE ENEMY FLAG · Return home');
  assert.equal(view.objective.carrierInstruction, view.objective.instruction);
  assert.equal(view.objective.marker.role, 'home');

  placeOnFlag(player, HOME_FLAG);
  step(game, player, still());
  assert.equal(game.phase, 'complete');
  assert.ok(game.events.some((event) => event.type === 'complete'));
  view = adaptState(game, player, still());
  assert.equal(view.objective.phase, 'complete');
  assert.equal(view.objective.carrier, false);
  assert.equal(view.objective.carrierInstruction, null);
  assert.equal(view.objective.instructionKey, 'exercise.complete');
  assert.equal(view.objective.instruction, 'FLAG SECURED · RUN COMPLETE');
  assert.equal(view.objective.result.key, 'exercise.complete');
  assert.equal(view.objective.result.title, 'FLAG SECURED · RUN COMPLETE');
  assert.equal(view.objective.elapsed, game.elapsed);
  assert.equal(view.objective.clock, formatTime(game.elapsed));
  assert.equal(view.objective.marker, null);
});

test('lethal failure clears carrier and instruction immediately', () => {
  const { game, player } = fresh();
  leavePad(player);
  step(game, player, still());
  placeOnFlag(player, ENEMY_FLAG);
  step(game, player, still());
  assert.equal(game.phase, 'carrying');
  const before = adaptState(game, player, still());
  assert.equal(before.objective.carrier, true);

  player.hp = 20;
  player.velocity = { x: 0, y: 0, z: 0 };
  game.projectiles.push({
    id: 1,
    age: 1,
    weaponId: 'disc',
    position: { x: player.position.x + 0.15, y: player.position.y + 0.9, z: player.position.z },
    aim: { x: -1, y: 0, z: 0 },
    shooterVelocity: { x: 0, y: 0, z: 0 },
  });
  step(game, player, still());
  assert.equal(game.phase, 'failed');
  assert.equal(player.alive, false);
  const failed = adaptState(game, player, still());
  assert.equal(failed.objective.carrier, false);
  assert.equal(failed.objective.carrierInstruction, null);
  assert.equal(failed.objective.instruction, null);
  assert.equal(failed.objective.instructionKey, null);
  assert.equal(failed.objective.result.key, 'exercise.failed');
  assert.equal(failed.objective.result.title, 'SUIT LOST · ATTEMPT FAILED');
  assert.equal(failed.objective.result.cause, 'blast');
  assert.equal(failed.health.dead, true);

  const elapsed = game.elapsed;
  step(game, player, still());
  const held = adaptState(game, player, still());
  assert.equal(game.elapsed, elapsed);
  assert.equal(held.objective.carrier, false);
  assert.equal(held.objective.instruction, null);
  assert.equal(held.objective.carrierInstruction, null);
});

test('fractional positive hp is not dead or zero', () => {
  const { game, player } = fresh();
  player.hp = 0.4;
  player.alive = true;
  const view = adaptState(game, player, still());
  assert.equal(view.health.hp, 0.4);
  assert.equal(view.health.displayHp, 0.4);
  assert.equal(view.health.dead, false);
  assert.ok(view.health.displayHp > 0);
  assert.notEqual(view.health.label, '0');
  assert.equal(view.health.label, '0.4 / 100');
});

test('unknown values stay unknown', () => {
  const { game, player } = fresh();
  const snap = buildSnapshot(game, player, still());
  snap.player.hp = undefined;
  snap.player.maxHp = null;
  snap.player.alive = undefined;
  snap.player.energy = Number.NaN;
  snap.player.medkits = undefined;
  snap.player.velocity = { x: undefined, y: 0, z: 0, known: false };
  const view = adaptSnapshot(snap);
  assert.equal(view.health.known, false);
  assert.equal(view.health.hp, null);
  assert.equal(view.health.maxHp, null);
  assert.equal(view.health.displayHp, null);
  assert.equal(view.health.dead, null);
  assert.equal(view.health.label, null);
  assert.notEqual(view.health.hp, 0);
  assert.notEqual(view.health.maxHp, 100);
  assert.notEqual(view.health.maxHp, player.maxHp);
  assert.equal(view.energy.known, false);
  assert.equal(view.energy.fraction, null);
  assert.equal(view.energy.percent, null);
  assert.notEqual(view.energy.percent, 0);
  assert.notEqual(view.energy.percent, 100);
  assert.equal(view.movement.speedKmh, null);
  assert.equal(view.equipment.medkit.count, null);
  assert.equal(player.hp, 100);
});

test('equipment view matches each default loadout', () => {
  for (const suit of ['light', 'medium', 'heavy']) {
    const { game, player } = fresh(suit);
    const view = adaptState(game, player, still());
    const occupied = player.slots.filter((id) => id != null && id !== '');
    assert.deepEqual(view.equipment.slots.map((slot) => slot.id), occupied);
    assert.deepEqual(view.equipment.slots.map((slot) => slot.slot), occupied.map((id) => player.slots.indexOf(id) + 1));
    assert.equal(view.equipment.selected.id, player.selected);
    assert.equal(view.equipment.selected.selected, true);
    for (const slot of view.equipment.slots) {
      const weapon = WEAPONS[slot.id];
      if (weapon.kind === 'tool') {
        assert.equal(slot.resource.kind, 'energy');
        assert.equal(slot.resource.count, null);
        assert.equal(slot.resource.funding, 'energy');
        assert.equal(slot.resource.supported, true);
        assert.equal(slot.resource.energyFunded, player.energy > 0);
      } else {
        assert.equal(slot.resource.kind, 'ammo');
        assert.equal(slot.resource.id, weapon.resource);
        assert.equal(slot.resource.count, player.ammo[weapon.resource]);
      }
    }
    assert.equal(view.equipment.pack.id, player.pack);
    assert.equal(view.equipment.shield.active, player.shieldActive);
    assert.equal(view.equipment.shield.lockout, player.shieldLockout);
    assert.equal(view.equipment.medkit.count, player.medkits);
    assert.equal(player.shieldActive, false);
    assert.equal(player.shieldLockout, 0);
    assert.equal(player.medkits, 1);
  }
});

test('repair and medical report selection, energy funding and rejection', () => {
  const missed = fresh('medium');
  hold(missed.player, 'repair');
  // Spawn is inside the room. Aim out the east door; straight up hits the ceiling.
  const outTheDoor = { fire: true, yaw: -Math.PI / 2, pitch: 0 };
  step(missed.game, missed.player, still(outTheDoor));
  const repair = adaptState(missed.game, missed.player, still(outTheDoor));
  assert.equal(repair.equipment.selected.id, 'repair');
  assert.equal(repair.equipment.selected.resource.kind, 'energy');
  assert.equal(repair.equipment.selected.resource.supported, true);
  assert.equal(repair.equipment.selected.resource.energyFunded, true);
  assert.equal(repair.equipment.selected.resource.rejectionReason, 'no_target');
  assert.equal(missed.game.toolReject, 'no_target');

  const wrong = fresh('medium');
  hold(wrong.player, 'repair');
  wrong.player.position = { x: 0, y: 80, z: 0 };
  wrong.player.velocity = { x: 0, y: 0, z: 0 };
  const ally = createPlayer('medium', { x: 0, z: -2 });
  ally.id = 'ally';
  ally.position = { x: 0, y: 80, z: -2 };
  ally.hp = 40;
  wrong.game.actors = [ally];
  step(wrong.game, wrong.player, still({ fire: true, yaw: 0 }));
  const rejected = adaptState(wrong.game, wrong.player, still({ fire: true, yaw: 0 }));
  assert.equal(rejected.equipment.selected.resource.rejectionReason, 'wrong_target');
  assert.equal(ally.hp, 40);

  const dry = fresh('medium');
  standInBay(dry.player);
  hold(dry.player, 'repair');
  dry.player.energy = 0;
  const station = dry.game.stations.find((entry) => entry.id === 'home');
  station.hp = 100;
  step(dry.game, dry.player, still({ fire: true, yaw: 0 }));
  const unfunded = adaptState(dry.game, dry.player, still({ fire: true }));
  assert.equal(unfunded.equipment.selected.id, 'repair');
  assert.equal(unfunded.equipment.selected.resource.energyFunded, false);
  assert.equal(unfunded.equipment.selected.resource.paidThisTick, false);
  assert.equal(station.hp, 100);

  const funded = fresh('medium');
  standInBay(funded.player);
  hold(funded.player, 'repair');
  funded.player.energy = 1;
  const hurt = funded.game.stations.find((entry) => entry.id === 'home');
  hurt.hp = 400;
  step(funded.game, funded.player, still({ fire: true, yaw: 0 }));
  const paying = adaptState(funded.game, funded.player, still({ fire: true }));
  assert.equal(paying.equipment.selected.resource.energyFunded, true);
  assert.equal(paying.equipment.selected.resource.paidThisTick, true);
  assert.equal(paying.equipment.selected.resource.rejectionReason, null);
  assert.ok(hurt.hp > 400);

  const medical = fresh('medium');
  hold(medical.player, 'medical');
  step(medical.game, medical.player, still({ fire: true, yaw: -Math.PI / 2, pitch: 0 }));
  const tool = adaptState(medical.game, medical.player, still({ fire: true }));
  assert.equal(tool.equipment.selected.id, 'medical');
  assert.equal(tool.equipment.selected.resource.kind, 'energy');
  assert.equal(tool.equipment.selected.resource.rejectionReason, 'no_target');
  assert.equal(tool.capabilities.repair, true);
  assert.equal(tool.capabilities.medical, true);
});

test('held jet at empty energy does not report thrust', () => {
  const grounded = fresh();
  grounded.player.energy = 0;
  const held = still({ jet: true, ski: true });
  step(grounded.game, grounded.player, held);
  const onFoot = adaptState(grounded.game, grounded.player, held);
  assert.equal(grounded.player.jetting, false);
  assert.equal(grounded.player.energy, 0);
  assert.equal(onFoot.movement.jetInput, true);
  assert.equal(onFoot.movement.jetting, false);
  assert.equal(onFoot.movement.thrust, false);
  assert.equal(onFoot.movement.ski, true);
  assert.equal(onFoot.movement.grounded, true);
  assert.equal(onFoot.movement.airborne, false);

  const aloft = fresh();
  aloft.player.energy = 0;
  aloft.player.position = { ...aloft.player.position, y: aloft.player.position.y + 25 };
  aloft.player.grounded = false;
  aloft.player.velocity = { x: 0, y: 0, z: 0 };
  const flying = still({ jet: true, ski: true });
  step(aloft.game, aloft.player, flying);
  const air = adaptState(aloft.game, aloft.player, flying);
  assert.equal(aloft.player.jetting, false);
  assert.equal(air.movement.thrust, false);
  assert.equal(air.movement.jetInput, true);
  assert.equal(air.movement.ski, true);
  assert.equal(air.movement.grounded, false);
  assert.equal(air.movement.airborne, true);

  const walking = fresh();
  const feet = still({ ski: false, jet: false });
  step(walking.game, walking.player, feet);
  const walk = adaptState(walking.game, walking.player, feet);
  assert.equal(walk.movement.ski, false);
  assert.equal(walk.movement.grounded, true);
  assert.equal(walk.movement.airborne, false);
  assert.equal(walk.movement.thrust, false);

  const skiing = [onFoot.movement.ski, onFoot.movement.grounded, onFoot.movement.airborne];
  const airborne = [air.movement.ski, air.movement.grounded, air.movement.airborne];
  const boots = [walk.movement.ski, walk.movement.grounded, walk.movement.airborne];
  assert.notDeepEqual(skiing, airborne);
  assert.notDeepEqual(skiing, boots);
  assert.notDeepEqual(airborne, boots);

  const powered = fresh();
  const jet = still({ jet: true, ski: false });
  step(powered.game, powered.player, jet);
  const thrust = adaptState(powered.game, powered.player, jet);
  assert.equal(powered.player.jetting, true);
  assert.equal(thrust.movement.thrust, true);
  assert.equal(thrust.movement.jetting, powered.player.jetting);
  assert.ok(powered.player.energy < 1);
  assert.equal(FIXED_DT > 0, true);
});

test('online, roster and chat stay disabled while station presentation is on', () => {
  const catalog = ['chat', 'online', 'roster', 'stations', 'voice', 'handGrenade', 'mine', 'beacon', ...Object.keys(WEAPONS)];
  const empty = capabilityFlags([]);
  const listed = capabilityFlags(catalog);
  assert.deepEqual(empty, listed);
  assert.equal(listed.online, false);
  assert.equal(listed.roster, false);
  assert.equal(listed.chat, false);
  assert.equal(listed.stations, true);
  assert.equal(listed.handGrenade, false);
  assert.equal(listed.mine, false);
  assert.equal(listed.beacon, false);
  assert.equal(listed.voice, false);
  assert.equal(listed.match, false);
  assert.equal(listed.repair, true);
  assert.equal(listed.medical, true);
  assert.equal(listed.exercise, true);

  const { game, player } = fresh();
  const snap = buildSnapshot(game, player, still());
  snap.catalog = catalog;
  const view = adaptSnapshot(snap);
  assert.deepEqual(view.capabilities, capabilityFlags(null));
  assert.equal(view.capabilities.stations, true);
  assert.equal(view.stations.presented, true);
  assert.equal(view.online.enabled, false);
  assert.equal(view.roster, null);
  assert.equal(view.chat, null);
  assert.equal(view.loadout.editor, true);
  assert.ok(view.stations.facts.length >= 2);
  const home = view.stations.facts.find((station) => station.id === 'home');
  const live = game.stations.find((station) => station.id === 'home');
  assert.equal(home.hp, live.hp);
  assert.equal(home.maxHp, live.maxHp);
  assert.equal(home.operational, live.operational);
  assert.equal(home.claimantId, live.claimantId);
  assert.notEqual(home, live);
});

function carryHome(game, player) {
  leavePad(player);
  step(game, player, still());
  placeOnFlag(player, ENEMY_FLAG);
  step(game, player, still());
  assert.equal(game.phase, 'carrying');
}

function plantSelfBlast(game, player) {
  game.projectiles.push({
    id: 1,
    age: 1,
    weaponId: 'disc',
    position: { x: player.position.x + 0.15, y: player.position.y + 0.9, z: player.position.z },
    aim: { x: -1, y: 0, z: 0 },
    shooterVelocity: { x: 0, y: 0, z: 0 },
  });
}

function poseOnHomeFlag(player) {
  const flag = flagPosition(HOME_FLAG);
  player.position = { x: flag.x, y: flag.y - 2, z: flag.z };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = true;
  player.hp = 20;
  player.alive = true;
}

test('carrying snapshot without a pickup event still points home', () => {
  const { game, player } = fresh();
  const log = createEventLog();
  startSession(log, 'carrier-without-pickup');
  beginFrame(log);
  leavePad(player);
  step(game, player, still());
  ingestSimulationTick(log, game, player);
  endFrame(log);
  assert.equal(game.phase, 'outbound');
  assert.equal(eventQueue(log).some((cue) => cue.simType === 'pickup' || cue.type === 'flag.local_pickup'), false);

  placeOnFlag(player, ENEMY_FLAG);
  step(game, player, still());
  assert.equal(game.phase, 'carrying');
  assert.equal(game.events.some((event) => event.type === 'pickup'), true);
  game.events = [];
  beginFrame(log);
  const accepted = ingestSimulationTick(log, game, player);
  endFrame(log);
  assert.equal(accepted.some((cue) => cue.simType === 'pickup' || cue.type === 'flag.local_pickup'), false);
  assert.equal(eventQueue(log).some((cue) => cue.simType === 'pickup' || cue.type === 'flag.local_pickup'), false);

  const view = adaptState(game, player, still());
  assert.equal(view.objective.phase, 'carrying');
  assert.equal(view.objective.carrier, true);
  assert.equal(view.objective.carrierInstruction, 'YOU HAVE THE ENEMY FLAG · Return home');
  assert.equal(view.objective.instruction, view.objective.carrierInstruction);
  assert.equal(view.objective.marker.role, 'home');
  assert.equal(view.objective.marker.label, 'HOME');
  const shown = projectHud(view, { exclusive: false, viewport: { width: 1280, height: 720 } });
  assert.equal(shown.carrierHidden, false);
  assert.equal(shown.carrierText, 'YOU HAVE THE ENEMY FLAG · Return home');
  assert.equal(shown.markerHome, true);
  assert.match(shown.markerText, /^HOME/);
});

test('completion and failure remove the carrier instruction and freeze the final time', () => {
  const completed = fresh();
  carryHome(completed.game, completed.player);
  placeOnFlag(completed.player, HOME_FLAG);
  step(completed.game, completed.player, still());
  assert.equal(completed.game.phase, 'complete');
  const won = adaptState(completed.game, completed.player, still());
  const wonTime = won.objective.result.time;
  const wonElapsed = completed.game.elapsed;
  assert.equal(won.objective.carrier, false);
  assert.equal(won.objective.carrierInstruction, null);
  assert.equal(won.objective.clock, wonTime);
  assert.equal(wonTime, formatTime(wonElapsed));
  step(completed.game, completed.player, still());
  step(completed.game, completed.player, still({ forward: 1, jet: true }));
  const wonHeld = adaptState(completed.game, completed.player, still());
  assert.equal(completed.game.elapsed, wonElapsed);
  assert.equal(wonHeld.objective.clock, wonTime);
  assert.equal(wonHeld.objective.result.time, wonTime);
  assert.equal(wonHeld.objective.carrier, false);
  assert.equal(wonHeld.objective.carrierInstruction, null);
  assert.equal(wonHeld.objective.result.key, 'exercise.complete');

  const lost = fresh();
  carryHome(lost.game, lost.player);
  lost.player.hp = 20;
  plantSelfBlast(lost.game, lost.player);
  step(lost.game, lost.player, still());
  assert.equal(lost.game.phase, 'failed');
  const failed = adaptState(lost.game, lost.player, still());
  const lostTime = failed.objective.result.time;
  const lostElapsed = lost.game.elapsed;
  assert.equal(failed.objective.carrier, false);
  assert.equal(failed.objective.carrierInstruction, null);
  assert.equal(failed.objective.instruction, null);
  assert.equal(failed.objective.clock, lostTime);
  assert.equal(lostTime, formatTime(lostElapsed));
  step(lost.game, lost.player, still());
  step(lost.game, lost.player, still({ forward: 1 }));
  const lostHeld = adaptState(lost.game, lost.player, still());
  assert.equal(lost.game.elapsed, lostElapsed);
  assert.equal(lostHeld.objective.clock, lostTime);
  assert.equal(lostHeld.objective.result.time, lostTime);
  assert.equal(lostHeld.objective.carrierInstruction, null);
  assert.equal(lostHeld.objective.result.key, 'exercise.failed');
});

test('lethal self-blast on the capture tick displays failure', () => {
  const control = fresh();
  carryHome(control.game, control.player);
  poseOnHomeFlag(control.player);
  control.game.elapsed = 12.4;
  step(control.game, control.player, still());
  assert.equal(control.game.phase, 'complete');
  assert.equal(control.player.alive, true);

  const { game, player } = fresh();
  carryHome(game, player);
  poseOnHomeFlag(player);
  game.elapsed = 12.4;
  plantSelfBlast(game, player);
  step(game, player, still());
  assert.equal(game.phase, 'failed');
  assert.notEqual(game.phase, 'complete');
  assert.equal(player.alive, false);
  assert.equal(player.hp, 0);
  assert.equal(game.elapsed, 12.4);
  assert.equal(game.events.some((event) => event.type === 'complete'), false);
  assert.equal(game.events.some((event) => event.type === 'player_died' && event.cause === 'blast'), true);
  const view = adaptState(game, player, still());
  assert.equal(view.objective.result.key, 'exercise.failed');
  assert.notEqual(view.objective.result.key, 'exercise.complete');
  assert.equal(view.objective.result.cause, 'blast');
  assert.equal(view.objective.result.time, '00:12.4');
  assert.equal(view.objective.clock, '00:12.4');
  assert.equal(view.objective.carrier, false);
  assert.equal(view.objective.carrierInstruction, null);
  const shown = projectHud(view);
  assert.equal(shown.resultOpen, true);
  assert.equal(shown.resultTitle, 'SUIT LOST · ATTEMPT FAILED');
  assert.equal(shown.resultTime, '00:12.4');
  assert.equal(shown.resultCause, 'Self-inflicted blast');
  assert.equal(shown.restartLabel, 'Restart');
  assert.equal(shown.carrierHidden, true);
  step(game, player, still());
  const held = adaptState(game, player, still());
  assert.equal(game.elapsed, 12.4);
  assert.equal(held.objective.result.time, '00:12.4');
  assert.equal(held.objective.result.key, 'exercise.failed');
});

test('zero ammo, zero energy and fractional hp stay distinct', () => {
  const dryAmmo = fresh();
  leavePad(dryAmmo.player);
  hold(dryAmmo.player, 'disc');
  dryAmmo.player.ammo.disc = 0;
  step(dryAmmo.game, dryAmmo.player, still());
  const ammoView = adaptState(dryAmmo.game, dryAmmo.player, still());
  const ammoShown = projectHud(ammoView);
  assert.equal(dryAmmo.player.ammo.disc, 0);
  assert.equal(ammoView.equipment.selected.resource.kind, 'ammo');
  assert.equal(ammoView.equipment.selected.resource.count, 0);
  assert.equal(ammoShown.resourceValue, '0');
  assert.equal(ammoShown.readiness, 'NO AMMO');
  assert.notEqual(ammoShown.energyValue, '0%');
  assert.notEqual(ammoShown.hpValue, '0.4 / 100');

  const dryEnergy = fresh();
  leavePad(dryEnergy.player);
  dryEnergy.player.energy = 0;
  const heldJet = still({ jet: true, ski: true });
  step(dryEnergy.game, dryEnergy.player, heldJet);
  const energyView = adaptState(dryEnergy.game, dryEnergy.player, heldJet);
  const energyShown = projectHud(energyView);
  assert.equal(dryEnergy.player.energy, 0);
  assert.equal(dryEnergy.player.jetting, false);
  assert.equal(energyView.energy.percent, 0);
  assert.equal(energyView.energy.low, true);
  assert.equal(energyShown.energyValue, '0%');
  assert.equal(energyShown.lowEnergy, true);
  assert.equal(energyShown.motionText.includes('JETS'), false);
  assert.notEqual(energyShown.resourceValue, '0');
  assert.notEqual(energyShown.hpValue, '0.4 / 100');

  const wounded = fresh();
  leavePad(wounded.player);
  wounded.player.hp = 0.4;
  wounded.player.alive = true;
  step(wounded.game, wounded.player, still());
  const hpView = adaptState(wounded.game, wounded.player, still());
  const hpShown = projectHud(hpView);
  assert.equal(wounded.player.hp, 0.4);
  assert.equal(hpView.health.dead, false);
  assert.equal(hpView.health.label, '0.4 / 100');
  assert.equal(hpShown.hpValue, '0.4 / 100');
  assert.notEqual(hpShown.hpValue, '0');
  assert.notEqual(hpShown.energyValue, '0%');
  assert.notEqual(hpShown.resourceValue, '0');

  const ammoKey = `${ammoShown.hpValue}|${ammoShown.energyValue}|${ammoShown.resourceValue}|${ammoShown.readiness}`;
  const energyKey = `${energyShown.hpValue}|${energyShown.energyValue}|${energyShown.lowEnergy}|${energyShown.motionText}`;
  const hpKey = `${hpShown.hpValue}|${hpShown.energyValue}|${hpView.health.dead}`;
  assert.notEqual(ammoKey, energyKey);
  assert.notEqual(ammoKey, hpKey);
  assert.notEqual(energyKey, hpKey);
});

test('repeated views do not alter run time, flags, position or inventory', () => {
  const { game, player } = fresh();
  leavePad(player);
  step(game, player, still({ forward: 1 }));
  player.ammo.disc = 7;
  player.medkits = 1;
  player.hp = 80;
  const before = {
    elapsed: game.elapsed,
    phase: game.phase,
    hits: game.hits,
    position: { ...player.position },
    ammo: { ...player.ammo },
    slots: [...player.slots],
    medkits: player.medkits,
    hp: player.hp,
    energy: player.energy,
    selected: player.selected,
  };
  const snap = buildSnapshot(game, player, still());
  const first = adaptSnapshot(snap);
  const second = adaptSnapshot(snap);
  first.health.hp = -50;
  first.objective.elapsed = 999;
  first.objective.phase = 'complete';
  if (first.equipment.slots[0]) first.equipment.slots[0].resource.count = 0;
  second.health.label = '0';
  second.energy.percent = 0;
  snap.player.hp = 1;
  snap.player.ammo.disc = 0;
  snap.elapsed = 400;
  snap.phase = 'failed';
  for (let i = 0; i < 4; i += 1) {
    const again = adaptState(game, player, still());
    again.health.hp = 0;
    again.objective.clock = '99:99.9';
    const other = adaptSnapshot(buildSnapshot(game, player, still()));
    other.equipment.medkit.count = 9;
  }
  assert.equal(game.elapsed, before.elapsed);
  assert.equal(game.phase, before.phase);
  assert.equal(game.hits, before.hits);
  assert.deepEqual(player.position, before.position);
  assert.deepEqual(player.ammo, before.ammo);
  assert.deepEqual(player.slots, before.slots);
  assert.equal(player.medkits, before.medkits);
  assert.equal(player.hp, before.hp);
  assert.equal(player.energy, before.energy);
  assert.equal(player.selected, before.selected);
  assert.notEqual(first.health.hp, second.health.hp);
});

test('result view carries the elapsed time and one restart action', () => {
  const won = fresh();
  carryHome(won.game, won.player);
  placeOnFlag(won.player, HOME_FLAG);
  step(won.game, won.player, still());
  const complete = adaptState(won.game, won.player, still());
  assert.equal(complete.objective.result.time, formatTime(won.game.elapsed));
  assert.equal(complete.objective.result.elapsed, won.game.elapsed);
  assert.deepEqual(complete.objective.result.actions, [{ id: 'restart', label: 'Restart' }]);
  assert.equal(complete.objective.result.actions.length, 1);

  const lost = fresh();
  carryHome(lost.game, lost.player);
  lost.player.hp = 20;
  plantSelfBlast(lost.game, lost.player);
  step(lost.game, lost.player, still());
  const failed = adaptState(lost.game, lost.player, still());
  assert.equal(failed.objective.result.time, formatTime(lost.game.elapsed));
  assert.equal(failed.objective.result.cause, 'blast');
  assert.deepEqual(failed.objective.result.actions, [{ id: 'restart', label: 'Restart' }]);
  assert.equal(failed.objective.result.actions.length, 1);
  assert.notEqual(failed.objective.result.key, complete.objective.result.key);
});

test('repair tool displays energy and the real rejection', () => {
  const { game, player } = fresh('medium');
  hold(player, 'repair');
  // Spawn is inside the room. Aim out the east door; straight up hits the ceiling.
  const outTheDoor = { fire: true, yaw: -Math.PI / 2, pitch: 0 };
  step(game, player, still(outTheDoor));
  const view = adaptState(game, player, still(outTheDoor));
  const shown = projectHud(view);
  assert.equal(view.equipment.selected.resource.kind, 'energy');
  assert.equal(view.equipment.selected.resource.rejectionReason, 'no_target');
  assert.equal(shown.resourceValue, 'ENERGY');
  assert.equal(shown.readiness, 'No target');
  assert.equal(shown.selectedName.length > 0, true);
});

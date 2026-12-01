import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS } from '../public/weapons.js';
import { formatTime } from '../public/game.js';
import { createPlayer } from '../public/physics.js';
import { adaptSnapshot, adaptState, buildSnapshot, capabilityFlags } from '../public/ui/state.js';
import { createEventLog, endFrame, ingestSimulationTick, startSession } from '../public/ui/events.js';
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

test('online, roster, chat and station presentation stay disabled', () => {
  const catalog = ['chat', 'online', 'roster', 'stations', 'voice', 'handGrenade', 'mine', 'beacon', ...Object.keys(WEAPONS)];
  const empty = capabilityFlags([]);
  const listed = capabilityFlags(catalog);
  assert.deepEqual(empty, listed);
  assert.equal(listed.online, false);
  assert.equal(listed.roster, false);
  assert.equal(listed.chat, false);
  assert.equal(listed.stations, false);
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
  assert.equal(view.capabilities.stations, false);
  assert.equal(view.stations.presented, false);
  assert.equal(view.online.enabled, false);
  assert.equal(view.roster, null);
  assert.equal(view.chat, null);
  assert.equal(view.loadout.editor, false);
  assert.ok(view.stations.facts.length >= 2);
  const home = view.stations.facts.find((station) => station.id === 'home');
  const live = game.stations.find((station) => station.id === 'home');
  assert.equal(home.hp, live.hp);
  assert.equal(home.maxHp, live.maxHp);
  assert.equal(home.operational, live.operational);
  assert.equal(home.claimantId, live.claimantId);
  assert.notEqual(home, live);
});

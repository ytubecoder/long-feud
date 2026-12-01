import test from 'node:test';
import assert from 'node:assert/strict';
import { FIXED_DT } from '../public/physics.js';
import { clearAttempt } from '../public/game.js';
import { countsAsFiring } from '../public/combat.js';
import { selectSlot } from '../public/loadouts.js';
import { rechargeRate } from '../public/resources.js';
import { SUITS, WEAPONS } from '../public/weapons.js';
import { arm, fresh, loft, makeActor, play, poseActorOnAim, simulate } from './fixtures/arsenal.mjs';

const YAW = -Math.PI / 2;

function aim(extra = {}) {
  return { fire: false, firePressed: false, jet: false, yaw: YAW, pitch: 0, forward: 0, right: 0, ski: false, ...extra };
}

function near(actual, expected, epsilon = 1e-6) {
  assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} vs ${expected} (eps ${epsilon})`);
}

function hostileAt(player, distance, options = {}) {
  return poseActorOnAim(player, distance, { yaw: YAW, id: 'foe', energy: 0.5, ...options });
}

test('lance on hostile for 1 s deals 8 HP and removes 0.40 energy', () => {
  assert.equal(WEAPONS.drainLance.released, false);
  const { game, player } = fresh('light', 'drainLance');
  player.energy = 1;
  const hostile = hostileAt(player, 20, { energy: 0.5, hp: 100 });
  const control = makeActor('control', {
    energy: 0.5,
    hp: 100,
    position: { x: player.position.x, y: player.position.y, z: player.position.z + 40 },
  });
  game.actors = [hostile, control];
  const events = simulate(game, player, aim({ fire: true }), 120);
  near(100 - hostile.hp, 8);
  const recharge = control.energy - 0.5;
  near(hostile.energy, 0.5 - 0.40 + recharge);
  near(player.energy, 1 - 0.12);
  assert.equal(events.filter((event) => event.type === 'beam_started').length, 1);
  assert.equal(events.filter((event) => event.type === 'beam_stopped').length, 0);
  assert.equal(player.drainBeam.state, 'active');
});

test('lance does nothing to a friendly', () => {
  const { game, player } = fresh('light', 'drainLance');
  loft(player);
  player.energy = 0.4;
  const friendly = hostileAt(player, 20, { teamId: 'home', energy: 0.5, hp: 100 });
  game.actors = [friendly];
  const events = play(game, player, aim({ fire: true }), 1);
  assert.equal(friendly.hp, 100);
  assert.equal(friendly.energy, 0.5);
  assert.equal(player.energy, 0.4);
  assert.equal(events.filter((event) => event.type === 'beam_started').length, 0);
  assert.equal(player.drainBeam.state, 'idle');

  const firing = fresh('light', 'drainLance');
  const idle = fresh('light', 'drainLance');
  firing.player.energy = 0.4;
  idle.player.energy = 0.4;
  const mate = hostileAt(firing.player, 20, { teamId: 'home', energy: 0.5, hp: 100 });
  const twin = makeActor('twin', {
    energy: 0.5,
    hp: 100,
    teamId: 'home',
    position: { x: mate.position.x, y: mate.position.y, z: mate.position.z + 30 },
  });
  firing.game.actors = [mate, twin];
  simulate(firing.game, firing.player, aim({ fire: true }), 30);
  simulate(idle.game, idle.player, aim({ fire: false }), 30);
  assert.equal(mate.hp, 100);
  near(mate.energy, twin.energy);
  near(firing.player.energy, idle.player.energy);
  assert.ok(firing.player.energy > 0.4);
});

test('lance with no target costs nothing and does not block recharge', () => {
  const firing = fresh('light', 'drainLance');
  const idle = fresh('light', 'drainLance');
  firing.player.energy = 0.5;
  idle.player.energy = 0.5;
  const events = simulate(firing.game, firing.player, aim({ fire: true, pitch: Math.PI / 2 }), 60);
  simulate(idle.game, idle.player, aim({ fire: false, pitch: Math.PI / 2 }), 60);
  assert.equal(events.filter((event) => event.type === 'beam_started').length, 0);
  assert.equal(firing.player.drainBeam.state, 'idle');
  near(firing.player.energy, idle.player.energy, 1e-9);
  assert.ok(firing.player.energy > 0.5);
});

test('lance needs 0.03 to start', () => {
  function attempt(energy) {
    const { game, player } = fresh('light', 'drainLance');
    loft(player);
    player.energy = energy;
    const hostile = hostileAt(player, 20, { energy: 1 });
    game.actors = [hostile];
    const events = play(game, player, aim({ fire: true }), 1);
    return { player, events };
  }
  const low = attempt(0.0299);
  assert.equal(low.events.filter((event) => event.type === 'beam_started').length, 0);
  assert.equal(low.player.drainBeam.state, 'idle');
  near(low.player.energy, 0.0299, 1e-9);
  const enough = attempt(0.03);
  assert.equal(enough.events.filter((event) => event.type === 'beam_started').length, 1);
  assert.equal(enough.player.drainBeam.state, 'active');
});

test('starved lance blocks recharge and deals nothing', () => {
  const { game, player } = fresh('light', 'drainLance');
  player.energy = 1;
  const hostile = hostileAt(player, 20, { energy: 0.5, hp: 100 });
  const control = makeActor('control', {
    energy: 0.5,
    hp: 100,
    position: { x: player.position.x, y: player.position.y, z: player.position.z + 40 },
  });
  game.actors = [hostile, control];
  simulate(game, player, aim({ fire: true }), 1);
  assert.equal(player.drainBeam.state, 'active');
  player.energy = 0;
  const hp = hostile.hp;
  const energy = hostile.energy;
  control.energy = energy;
  const held = simulate(game, player, aim({ fire: true }), 120);
  assert.equal(player.energy, 0);
  assert.equal(hostile.hp, hp);
  near(hostile.energy, control.energy);
  assert.equal(player.drainBeam.state, 'starved');
  assert.equal(held.filter((event) => event.type === 'energy_disrupted').length, 0);
  const released = simulate(game, player, aim({ fire: false }), 1);
  assert.equal(player.energy, 0);
  assert.equal(player.drainBeam.state, 'idle');
  assert.equal(released.find((event) => event.type === 'beam_stopped').reason, 'released');
  simulate(game, player, aim({ fire: false }), 1);
  near(player.energy, rechargeRate(SUITS.light, player.pack) * FIXED_DT, 1e-12);
});

test('partial funding scales both effects', () => {
  function fundedTick(energy) {
    const { game, player } = fresh('light', 'drainLance');
    loft(player);
    player.energy = 1;
    const hostile = hostileAt(player, 20, { energy: 1, hp: 100 });
    game.actors = [hostile];
    play(game, player, aim({ fire: true }), 1);
    const hp = hostile.hp;
    const pool = hostile.energy;
    player.energy = energy;
    play(game, player, aim({ fire: true, jet: true }), 1);
    return { hp: hp - hostile.hp, energy: pool - hostile.energy };
  }
  const demand = (SUITS.light.drain + WEAPONS.drainLance.drainPerSecond) * FIXED_DT;
  const full = fundedTick(1);
  const half = fundedTick(demand * 0.5);
  near(half.hp, full.hp * 0.5, 1e-9);
  near(half.energy, full.energy * 0.5, 1e-9);
  near(full.hp, 8 / 120, 1e-9);
  near(full.energy, 0.40 / 120, 1e-9);
});

test('lance stops beyond 35 m and behind cover', () => {
  const { game, player } = fresh('light', 'drainLance');
  loft(player);
  player.energy = 1;
  const hostile = hostileAt(player, 34.9, { energy: 1, hp: 100 });
  game.actors = [hostile];
  const started = play(game, player, aim({ fire: true }), 1);
  assert.equal(started.filter((event) => event.type === 'beam_started').length, 1);
  assert.equal(player.drainBeam.state, 'active');

  hostile.position = { ...poseActorOnAim(player, 35.1, { yaw: YAW, id: 'foe' }).position };
  const ranged = play(game, player, aim({ fire: true }), 1);
  assert.equal(ranged.find((event) => event.type === 'beam_stopped').reason, 'out_of_range');
  assert.equal(player.drainBeam.state, 'idle');

  hostile.position = { ...poseActorOnAim(player, 20, { yaw: YAW, id: 'foe' }).position };
  hostile.hp = 100;
  hostile.alive = true;
  const again = play(game, player, aim({ fire: true }), 1);
  assert.equal(again.filter((event) => event.type === 'beam_started').length, 1);

  game.solids = [{
    id: 'wall',
    min: { x: player.position.x + 8, y: player.position.y - 2, z: player.position.z - 3 },
    max: { x: player.position.x + 8.2, y: player.position.y + 4, z: player.position.z + 3 },
  }];
  const blocked = play(game, player, aim({ fire: true }), 1);
  assert.equal(blocked.find((event) => event.type === 'beam_stopped').reason, 'lost_target');
  assert.equal(player.drainBeam.state, 'idle');
});

test('shield absorbs lance damage then disruption takes the rest', () => {
  const { game, player } = fresh('light', 'drainLance');
  loft(player);
  player.energy = 1;
  const hostile = poseActorOnAim(player, 20, {
    yaw: YAW, id: 'foe', suit: 'medium', energy: 0.02, hp: 150,
  });
  // A live Shield needs the Shield Pack equipped (pack registry, P1).
  hostile.pack = 'shield';
  hostile.shieldActive = true;
  game.actors = [hostile];
  const events = [];
  for (let i = 0; i < 8 && hostile.shieldActive; i++) {
    events.push(...play(game, player, aim({ fire: true }), 1));
  }
  assert.equal(hostile.shieldActive, false);
  assert.equal(hostile.energy, 0);
  assert.equal(hostile.hp, 150);
  assert.equal(hostile.shieldLockout, 1);
  const depleted = events.filter((event) => event.type === 'shield_depleted');
  assert.equal(depleted.length, 1);
  const lastTick = depleted[0].tick;
  const onTick = events.filter((event) => event.tick === lastTick);
  const absorbedAt = onTick.findIndex((event) => event.type === 'shield_absorbed');
  const disruptedAt = onTick.findIndex((event) => event.type === 'energy_disrupted');
  const depletedAt = onTick.findIndex((event) => event.type === 'shield_depleted');
  assert.ok(absorbedAt >= 0 && disruptedAt > absorbedAt && depletedAt > disruptedAt);
  assert.ok(onTick.find((event) => event.type === 'energy_disrupted').amount > 0);
});

test('lance cancels the target\'s medkit', () => {
  const { game, player } = fresh('light', 'drainLance');
  loft(player);
  player.energy = 1;
  const hostile = hostileAt(player, 20, { energy: 1, hp: 80 });
  hostile.medkit = { delivered: 0, elapsed: 0 };
  game.actors = [hostile];
  const events = play(game, player, aim({ fire: true }), 1);
  assert.ok(events.some((event) => event.type === 'medkit_interrupted' && event.loop === 0));
  assert.equal(events.filter((event) => event.type === 'healing_applied').length, 0);
  assert.equal(hostile.medkit, null);
  near(hostile.hp, 80 - 8 / 120, 1e-9);
});

test('lance is firing for medkit and station rules', () => {
  const { game, player } = fresh('light', 'drainLance');
  loft(player);
  player.energy = 1;
  player.hp = 50;
  player.medkits = 1;
  const hostile = hostileAt(player, 20, { energy: 1 });
  game.actors = [hostile];
  play(game, player, aim({ fire: true }), 1);
  assert.equal(player.drainBeam.state, 'active');
  assert.equal(player.firing, true);
  assert.equal(countsAsFiring(player, { fire: true }), true);
  assert.equal(countsAsFiring(player, { fire: false }), true);
  const events = play(game, player, aim({ fire: true, medkitPressed: true }), 1);
  assert.equal(player.medkits, 1);
  assert.equal(player.medkit, null);
  assert.ok(events.some((event) => event.type === 'medkit_rejected' && event.reason === 'firing'));
  assert.equal(player.firing, true);
});

test('switching item stops the beam with reason switched', () => {
  const { game, player } = fresh('light', 'drainLance');
  loft(player);
  player.energy = 1;
  const hostile = hostileAt(player, 20, { energy: 1 });
  game.actors = [hostile];
  play(game, player, aim({ fire: true }), 1);
  assert.equal(player.drainBeam.state, 'active');
  const switched = selectSlot(player, 2);
  assert.equal(switched.ok, true);
  assert.notEqual(player.selected, 'drainLance');
  const events = play(game, player, aim({ fire: true }), 1);
  assert.equal(events.find((event) => event.type === 'beam_stopped').reason, 'switched');
  assert.equal(player.drainBeam.state, 'idle');
});

test('target death stops with target_dead and later same-tick lance energy is refunded', () => {
  const { game, player } = fresh('light');
  const radius = SUITS.light.capsuleRadius;
  const first = makeActor('a', { energy: 0.5, teamId: 'home', position: { x: 0, y: 400, z: 80 } });
  arm(first, 'drainLance');
  first.control = { fire: true, jet: false, yaw: YAW, pitch: 0 };
  const victim = poseActorOnAim(first, 10, { yaw: YAW, id: 'victim', hp: 0.01, energy: 1, teamId: 'enemy' });
  const second = makeActor('b', {
    energy: 0.5,
    teamId: 'home',
    position: { x: victim.position.x + 10 + radius, y: 400, z: 80 },
  });
  arm(second, 'drainLance');
  second.control = { fire: true, jet: false, yaw: Math.PI / 2, pitch: 0 };
  game.actors = [first, second, victim];
  const events = play(game, player, aim({ fire: false, yaw: 0, pitch: Math.PI / 2 }), 1);
  assert.equal(victim.hp, 0);
  assert.equal(victim.alive, false);
  assert.notEqual(game.phase, 'failed');
  const stops = events.filter((event) => event.type === 'beam_stopped');
  assert.equal(stops.length, 2);
  assert.ok(stops.every((event) => event.reason === 'target_dead'));
  near(first.energy, 0.5 - WEAPONS.drainLance.drainPerSecond / 120, 1e-9);
  near(second.energy, 0.5, 1e-9);
});

test('fresh attempt resets drainBeam to idle', () => {
  const { game, player } = fresh('light', 'drainLance');
  player.drainBeam = { state: 'active', targetId: 'foe', startedTick: 4 };
  player.lastDisruptedTick = 9;
  player.firing = true;
  player.lanceLockTick = 3;
  clearAttempt(player, game, 'light');
  assert.deepEqual(player.drainBeam, { state: 'idle', targetId: null, startedTick: -1 });
  assert.equal(player.lastDisruptedTick, -1);
  assert.equal(player.firing, false);
  assert.equal(player.lanceLockTick, -1);
});

test('practice target takes lance HP and no energy disruption', () => {
  const { game, player } = fresh('light', 'drainLance');
  loft(player);
  player.energy = 1;
  const aimDir = { x: 1, y: 0, z: 0 };
  const eye = player.position.y + SUITS.light.eyeHeight;
  const radius = 1.5;
  const target = {
    id: 99, position: {
      x: player.position.x + aimDir.x * (12 + radius),
      y: eye,
      z: player.position.z,
    },
    radius, respawn: 0, hp: 40, maxHp: 40, kind: 'practice', teamId: null,
  };
  game.targets = [target];
  const events = play(game, player, aim({ fire: true }), 1);
  near(40 - target.hp, 8 / 120, 1e-9);
  assert.equal(events.filter((event) => event.type === 'energy_disrupted').length, 0);
  assert.equal(target.energy, undefined);
  assert.equal(events.filter((event) => event.type === 'beam_started').length, 1);
});

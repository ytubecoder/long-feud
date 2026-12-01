import test from 'node:test';
import assert from 'node:assert/strict';
import { applyHostileDamage } from '../public/combat.js';
import { clearAttempt, createGame, spawnPlayer } from '../public/game.js';
import { FIXED_DT } from '../public/physics.js';
import { editorHeldItems, heldItem, refitHandPools, validateLoadout } from '../public/loadouts.js';
import { muzzleFromAim } from '../public/targeting.js';
import { heightAt } from '../public/terrain.js';
import { DEFAULT_PRESETS, FINDER, SUITS } from '../public/weapons.js';

const DT = FIXED_DT;
const YAW = -Math.PI / 2;

const quiet = {
  fire: false, ski: false, jet: false, jumpPressed: false, forward: 0, right: 0,
  yaw: YAW, pitch: 0,
};

function step(game, player, input = {}, count = 1) {
  for (let i = 0; i < count; i++) {
    const { stepSimulation } = gameApi();
    stepSimulation(game, player, { ...quiet, ...input }, DT);
  }
}

function gameApi() {
  return { stepSimulation: step.simulation };
}

async function loadStep() {
  const game = await import('../public/game.js');
  step.simulation = game.stepSimulation;
}

function arm(player, energy = 1) {
  player.slots = ['disc', 'chaingun', 'finder'];
  player.selected = 'finder';
  player.selectedIndex = 2;
  player.equipDelay = 0;
  player.energy = energy;
  player.itemState = player.itemState || {};
  player.itemState.finder = { cooldown: 0, shotIndex: 0 };
  return player;
}

function events(game, type) {
  return game.events.filter((event) => event.type === type);
}

test('finder costs one held slot and is universal', () => {
  const row = heldItem('finder');
  assert.equal(row.slotCost, 1);
  assert.equal(row.slotCost, FINDER.slotCost);
  assert.equal(row.resource, 'shared suit energy');
  assert.equal(row.editorHidden, true);
  assert.deepEqual([...row.suits], ['light', 'medium', 'heavy']);
  for (const suit of ['light', 'medium', 'heavy']) {
    assert.equal(editorHeldItems(suit).includes('finder'), false, suit);
    assert.equal(validateLoadout(suit, { items: ['finder'], pack: 'energy', medkits: 1 }).ok, true, suit);
    assert.equal(DEFAULT_PRESETS[suit].slots.includes('finder'), false, suit);
  }
  const light = validateLoadout('light', {
    items: ['disc', 'chaingun', 'finder'], pack: 'energy', medkits: 1,
  });
  assert.equal(light.ok, true);
  assert.equal(light.count, 3);
  const extra = validateLoadout('light', {
    items: ['disc', 'chaingun', 'finder', 'grenade'], pack: 'energy', medkits: 1,
  });
  assert.equal(extra.ok, false);
  assert.equal(extra.reason, 'over_capacity');
  const heavy = validateLoadout('heavy', {
    items: ['disc', 'grenade', 'mortar', 'finder'], pack: 'energy', medkits: 1,
  });
  assert.equal(heavy.ok, true);
  const heavyExtra = validateLoadout('heavy', {
    items: ['disc', 'grenade', 'mortar', 'finder', 'repair'], pack: 'energy', medkits: 1,
  });
  assert.equal(heavyExtra.reason, 'over_capacity');
});

test('start needs 0.05 energy', async () => {
  await loadStep();
  const game = createGame();
  const player = arm(spawnPlayer('light'), 0.049);
  step(game, player, { fire: true, pitch: Math.PI / 2 });
  assert.equal(player.finder.active, false);
  const rejected = events(game, 'laser_finder_rejected');
  assert.equal(rejected.length, 1);
  assert.equal(rejected[0].reason, 'energy');
  player.energy = 0.049;
  step(game, player, { fire: true, pitch: Math.PI / 2 });
  assert.equal(events(game, 'laser_finder_rejected').length, 0);
  assert.equal(player.finder.active, false);
  player.energy = 0.05;
  step(game, player, { fire: true, pitch: Math.PI / 2 });
  assert.equal(player.finder.active, true);
  assert.equal(events(game, 'laser_finder_activated').length, 1);
});

test('drain is 0.15 per second and blocks recharge', async () => {
  await loadStep();
  const game = createGame();
  const player = arm(spawnPlayer('light'), 1);
  step(game, player, { fire: true, pitch: Math.PI / 2 }, 120);
  assert.equal(player.finder.active, true);
  assert.ok(Math.abs(player.energy - 0.85) <= 1e-9, player.energy);
});

test('energy exhaustion stops and needs release', async () => {
  await loadStep();
  const game = createGame();
  const player = arm(spawnPlayer('light'), 1);
  step(game, player, { fire: true, pitch: Math.PI / 2 });
  assert.equal(player.finder.active, true);
  player.energy = 0.001;
  step(game, player, { fire: true, pitch: Math.PI / 2 });
  assert.equal(player.finder.active, false);
  assert.ok(player.energy >= 0);
  const stopped = events(game, 'laser_finder_stopped');
  assert.equal(stopped.length, 1);
  assert.equal(stopped[0].reason, 'energy');
  assert.equal(player.finder.needsRelease, true);
  player.energy = 1;
  step(game, player, { fire: true, pitch: Math.PI / 2 });
  assert.equal(player.finder.active, false);
  assert.equal(events(game, 'laser_finder_activated').length, 0);
  assert.equal(player.finder.needsRelease, true);
  step(game, player, { fire: false, pitch: Math.PI / 2 });
  assert.equal(player.finder.needsRelease, false);
  player.energy = Math.max(player.energy, 0.05);
  step(game, player, { fire: true, pitch: Math.PI / 2 });
  assert.equal(player.finder.active, true);
  assert.equal(events(game, 'laser_finder_activated').length, 1);
});

test('designation tracks first hit and clears on miss', async () => {
  await loadStep();
  const game = createGame();
  const player = arm(spawnPlayer('light'));
  const pitch = -Math.PI / 2;
  const probe = muzzleFromAim({ x: -480, y: SUITS.light.eyeHeight, z: 0 }, YAW, pitch);
  const ground = heightAt(probe.x, probe.z);
  player.position = { x: -480, y: ground + 300 - probe.y, z: 0 };
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = false;
  step(game, player, { fire: true, pitch });
  assert.equal(player.finder.active, true);
  assert.equal(player.finder.hitKind, 'terrain');
  assert.ok(player.finder.point);
  assert.ok(Math.abs(player.finder.range - 300) <= 0.5, player.finder.range);
  const marked = game.targetPoints.filter((point) => point.kind === 'finder');
  assert.equal(marked.length, 1);
  assert.equal(marked[0].ownerId, marked[0].id);
  step(game, player, { fire: true, pitch: Math.PI / 2 });
  assert.equal(player.finder.active, true);
  assert.equal(player.finder.point, null);
  assert.equal(player.finder.range, null);
  assert.equal(game.targetPoints.some((point) => point.kind === 'finder'), false);
});

test('designation never passes through a wall', async () => {
  await loadStep();
  const yaw = YAW;
  const pitch = 0;
  const build = (withWall) => {
    const game = createGame();
    const player = arm(spawnPlayer('light'));
    player.position = { x: 0, y: 500, z: 0 };
    player.velocity = { x: 0, y: 0, z: 0 };
    player.grounded = false;
    const eye = { x: 0, y: 500 + SUITS.light.eyeHeight, z: 0 };
    const muzzle = muzzleFromAim(eye, yaw, pitch);
    const actor = spawnPlayer('light');
    actor.id = 'behind';
    actor.teamId = 'away';
    actor.alive = true;
    const mid = SUITS.light.capsuleHeight / 2;
    actor.position = { x: muzzle.x + 12, y: muzzle.y - mid, z: muzzle.z };
    actor.velocity = { x: 0, y: 0, z: 0 };
    game.actors = [actor];
    game.projectiles = [{
      id: 90, weaponId: 'disc', position: { x: muzzle.x + 2, y: muzzle.y, z: muzzle.z },
    }];
    game.throwables = [{
      id: 91, kind: 'mine', state: 'armed', position: { x: muzzle.x + 2, y: muzzle.y, z: muzzle.z },
    }];
    game.beacons = [{
      id: 92, position: { x: muzzle.x + 2, y: muzzle.y, z: muzzle.z },
      normal: { x: 0, y: 1, z: 0 }, teamId: 'home', destroyed: false,
    }];
    if (withWall) {
      game.solids.push({
        id: 'wall',
        min: { x: muzzle.x + 4, y: 0, z: muzzle.z - 8 },
        max: { x: muzzle.x + 5, y: 800, z: muzzle.z + 8 },
      });
    }
    step(game, player, { fire: true, yaw, pitch });
    return player;
  };
  const open = build(false);
  assert.equal(open.finder.hitKind, 'actor');
  assert.ok(open.finder.range > 10, open.finder.range);
  const blocked = build(true);
  assert.equal(blocked.finder.hitKind, 'solid');
  assert.ok(blocked.finder.range < 8, blocked.finder.range);
  assert.ok(blocked.finder.point);
});

test('cue event respects 15 s cooldown', async () => {
  await loadStep();
  const game = createGame();
  const player = arm(spawnPlayer('light'));
  game.tick = -1;
  step(game, player, { fire: true, pitch: Math.PI / 2 });
  assert.equal(game.tick, 0);
  assert.equal(events(game, 'laser_finder_activated').length, 1);
  assert.equal(events(game, 'laser_finder_started').length, 1);
  assert.equal(events(game, 'laser_finder_started')[0].local, true);
  assert.equal(player.finderCueReadyTick, 1800);

  step(game, player, { fire: false, pitch: Math.PI / 2 });
  const to599 = 599 - game.tick;
  step(game, player, { fire: false, pitch: Math.PI / 2 }, to599);
  assert.equal(game.tick, 599);
  step(game, player, { fire: true, pitch: Math.PI / 2 });
  assert.equal(game.tick, 600);
  assert.equal(events(game, 'laser_finder_activated').length, 1);
  assert.equal(events(game, 'laser_finder_started').length, 0);
  assert.equal(player.finderCueReadyTick, 1800);

  step(game, player, { fire: false, pitch: Math.PI / 2 });
  const to1799 = 1799 - game.tick;
  step(game, player, { fire: false, pitch: Math.PI / 2 }, to1799);
  assert.equal(game.tick, 1799);
  step(game, player, { fire: true, pitch: Math.PI / 2 });
  assert.equal(game.tick, 1800);
  assert.equal(events(game, 'laser_finder_activated').length, 1);
  assert.equal(events(game, 'laser_finder_started').length, 1);
  assert.equal(player.finderCueReadyTick, 3600);
});

test('switch, refit and hold do not reset the cue cooldown', async () => {
  await loadStep();
  const game = createGame();
  const player = arm(spawnPlayer('light'));
  step(game, player, { fire: true, pitch: Math.PI / 2 });
  const ready = player.finderCueReadyTick;
  assert.equal(ready, game.tick + FINDER.cueCooldownTicks);
  step(game, player, { fire: true, pitch: Math.PI / 2, slotPressed: 1 });
  assert.equal(player.selected, 'disc');
  assert.equal(player.finderCueReadyTick, ready);
  step(game, player, { fire: true, pitch: Math.PI / 2, slotPressed: 3 });
  assert.equal(player.selected, 'finder');
  assert.equal(player.finderCueReadyTick, ready);
  refitHandPools(player, 'light', game);
  assert.equal(player.finderCueReadyTick, ready);
  step(game, player, { fire: true, pitch: Math.PI / 2 }, 3000);
  assert.equal(player.finderCueReadyTick, ready);
});

test('stop reasons', async () => {
  await loadStep();
  const aimDown = { fire: true, pitch: -1.2 };

  const released = createGame();
  const releaser = arm(spawnPlayer('light'));
  step(released, releaser, aimDown);
  assert.ok(releaser.finder.point);
  step(released, releaser, { fire: false, pitch: -1.2 });
  assert.equal(releaser.finder.point, null);
  assert.equal(releaser.finder.active, false);
  assert.deepEqual(events(released, 'laser_finder_stopped').map((event) => event.reason), ['release']);

  const switched = createGame();
  const switcher = arm(spawnPlayer('light'));
  step(switched, switcher, aimDown);
  assert.ok(switcher.finder.point);
  step(switched, switcher, { ...aimDown, slotPressed: 1 });
  assert.equal(switcher.finder.point, null);
  assert.deepEqual(events(switched, 'laser_finder_stopped').map((event) => event.reason), ['switch']);

  const died = createGame();
  const victim = arm(spawnPlayer('light'));
  step(died, victim, aimDown);
  assert.ok(victim.finder.point);
  applyHostileDamage(died, victim, victim.hp);
  assert.equal(victim.alive, false);
  assert.equal(victim.finder.point, null);
  assert.equal(victim.finder.active, false);
  assert.deepEqual(events(died, 'laser_finder_stopped').map((event) => event.reason), ['death']);

  const restarted = createGame();
  const runner = arm(spawnPlayer('light'));
  step(restarted, runner, aimDown);
  assert.ok(runner.finder.point);
  clearAttempt(runner, restarted, 'light');
  assert.equal(runner.finder.point, null);
  assert.equal(runner.finder.active, false);
  assert.deepEqual(events(restarted, 'laser_finder_stopped').map((event) => event.reason), ['reset']);
});

test('finder designation feeds the helper', async () => {
  await loadStep();
  const game = createGame();
  const player = spawnPlayer('light');
  player.slots = ['grenade', 'chaingun', 'finder'];
  player.selected = 'grenade';
  player.selectedIndex = 0;
  player.equipDelay = 0;
  const spotter = spawnPlayer('light');
  spotter.id = 'spotter';
  spotter.teamId = player.teamId;
  spotter.position = {
    x: player.position.x + 40,
    y: player.position.y,
    z: player.position.z + 6,
  };
  spotter.finder.point = {
    x: spotter.position.x,
    y: spotter.position.y + 1,
    z: spotter.position.z,
  };
  spotter.finder.hitKind = 'terrain';
  const enemy = spawnPlayer('light');
  enemy.id = 'enemy';
  enemy.teamId = 'away';
  enemy.finder.point = {
    x: player.position.x + 10,
    y: player.position.y + SUITS.light.eyeHeight,
    z: player.position.z,
  };
  enemy.finder.hitKind = 'terrain';
  game.actors = [spotter, enemy];
  step(game, player, { fire: false, yaw: YAW, pitch: 0 });
  const ids = game.targetPoints.map((point) => point.id);
  assert.equal(ids.includes('spotter'), true);
  assert.equal(ids.includes('enemy'), false);
  assert.equal(game.helper.phase, 'ready');
  assert.equal(game.helper.itemId, 'grenade');
  assert.equal(game.helper.targetId, 'spotter');
  assert.ok(game.helper.low && game.helper.high);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../public/vendor/three.module.js';
import { createPlayer, stepPlayer, FIXED_DT, ARMOURS } from '../public/physics.js';
import { createGame } from '../public/game.js';
import { explodeDisc } from '../public/combat.js';
import {
  STEP_HEIGHT, capsuleObstructed, rampBasis, segmentBlockedBySolids,
} from '../public/collision.js';
import { allSolids, layoutById } from '../public/world-layout.js';
import { ENEMY, HOME, heightAt, normalAt } from '../public/terrain.js';
import { bases, passages, solids, spawnRooms } from '../public/levels/relay-valley.js';
import { createBuildingView } from '../public/building-view.js';

const DT = FIXED_DT;
const SUITS = ['light', 'medium', 'heavy'];
const TICKS_3S = Math.round(3 / DT);

function speedOf(player) {
  const v = player.velocity;
  return Math.hypot(v.x, v.y, v.z);
}

function flatSpot() {
  return { x: -920, z: 4 };
}

test('step height is the stage value', () => {
  assert.equal(STEP_HEIGHT, 0.45);
});

test('a suit stands on a box top', () => {
  const spot = flatSpot();
  const ground = heightAt(spot.x, spot.z);
  const box = {
    id: 'deck', kind: 'box', yaw: 0,
    min: { x: spot.x - 2, y: ground, z: spot.z - 2 },
    max: { x: spot.x + 2, y: ground + 3, z: spot.z + 2 },
  };
  const player = createPlayer('light', spot);
  player.position.y = ground + 8;
  player.velocity = { x: 0, y: 0, z: 0 };
  player.grounded = false;
  for (let i = 0; i < 400 && player.position.y > box.max.y + 0.02; i++) {
    stepPlayer(player, { ski: false, jet: false }, DT, { solids: [box] });
  }
  assert.ok(Math.abs(player.position.y - box.max.y) < 0.03, player.position.y);
  assert.equal(player.grounded, true);
  assert.equal(capsuleObstructed(player.position, 'light', [box]), false);
});

test('wall slide keeps tangential speed within 2%', () => {
  const spot = flatSpot();
  const ground = heightAt(spot.x, spot.z);
  const radius = ARMOURS.light.capsuleRadius;
  const wall = {
    id: 'slide-wall', kind: 'box', yaw: 0,
    min: { x: spot.x + 1, y: ground - 1, z: spot.z - 8 },
    max: { x: spot.x + 1.8, y: ground + 6, z: spot.z + 24 },
  };
  const startX = wall.min.x - radius - 0.04;
  function run(solidsList) {
    const player = createPlayer('light', spot);
    player.position = { x: startX, y: ground + 0.035, z: spot.z };
    player.velocity = { x: 8, y: 0, z: 16 };
    player.grounded = true;
    for (let i = 0; i < 90; i++) {
      stepPlayer(player, { ski: true, forward: 0, jet: false, yaw: 0 }, DT, { solids: solidsList });
    }
    return player;
  }
  const blocked = run([wall]);
  const free = run([]);
  assert.ok(blocked.position.x < wall.min.x, blocked.position.x);
  const ratio = Math.abs(blocked.velocity.z) / Math.abs(free.velocity.z);
  assert.ok(Math.abs(ratio - 1) <= 0.02, ratio);
});

test('a ceiling stops upward motion and clamps vy <= 0', () => {
  const spot = flatSpot();
  const ground = heightAt(spot.x, spot.z);
  const player = createPlayer('light', spot);
  const head = player.position.y + ARMOURS.light.capsuleHeight;
  const ceiling = {
    id: 'ceiling', kind: 'box', yaw: 0,
    min: { x: spot.x - 2, y: head + 0.2, z: spot.z - 2 },
    max: { x: spot.x + 2, y: head + 1.2, z: spot.z + 2 },
  };
  player.velocity = { x: 0, y: 12, z: 0 };
  player.grounded = false;
  let peaked = player.position.y;
  for (let i = 0; i < 80; i++) {
    stepPlayer(player, { ski: true, jet: false, forward: 0 }, DT, { solids: [ceiling] });
    peaked = Math.max(peaked, player.position.y);
  }
  assert.ok(player.velocity.y <= 0, player.velocity.y);
  assert.ok(peaked + ARMOURS.light.capsuleHeight <= ceiling.min.y + 0.05, peaked);
  assert.ok(player.position.y + ARMOURS.light.capsuleHeight <= ceiling.min.y + 0.05);
});

test('a 0.45 m step is climbed and a 0.5 m step is not', () => {
  const spot = flatSpot();
  const ground = heightAt(spot.x, spot.z);
  function approach(extra) {
    const step = {
      id: 'step', kind: 'box', yaw: 0,
      min: { x: spot.x + 0.6, y: ground, z: spot.z - 2 },
      max: { x: spot.x + 12, y: ground + extra, z: spot.z + 2 },
    };
    const player = createPlayer('light', spot);
    player.position.x = step.min.x - ARMOURS.light.capsuleRadius - 0.3;
    player.velocity = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 80; i++) {
      stepPlayer(player, { forward: 1, yaw: -Math.PI / 2, ski: false, jet: false }, DT, { solids: [step] });
    }
    return { player, step };
  }
  const climbed = approach(0.45);
  assert.ok(Math.abs(climbed.player.position.y - climbed.step.max.y) < 0.04, climbed.player.position.y);
  assert.ok(climbed.player.position.x > climbed.step.min.x, 'did not mount the 0.45 m step');
  const blocked = approach(0.5);
  assert.ok(blocked.player.position.y < blocked.step.max.y - 0.2, blocked.player.position.y);
  assert.ok(blocked.player.position.x < blocked.step.min.x, blocked.player.position.x);
});

test('no suit tunnels a 0.8 m wall at guard speed', () => {
  const spot = { x: -950, z: 8 };
  const ground = heightAt(spot.x, spot.z);
  const wall = {
    id: 'thin-wall', kind: 'box', yaw: 0,
    min: { x: spot.x, y: ground - 1, z: spot.z - 3 },
    max: { x: spot.x + 0.8, y: ground + 8, z: spot.z + 3 },
  };
  function charge(suit, metresPerSecond) {
    const radius = ARMOURS[suit].capsuleRadius;
    const player = createPlayer(suit, spot);
    player.position = { x: wall.min.x - radius - 0.05, y: ground + 0.035, z: spot.z };
    player.velocity = { x: metresPerSecond, y: 0, z: 0 };
    player.grounded = true;
    for (let i = 0; i < 40; i++) {
      stepPlayer(player, { ski: true, forward: 0, jet: false, yaw: -Math.PI / 2 }, DT, { solids: [wall] });
      assert.equal(capsuleObstructed(player.position, suit, [wall]), false, `${suit} embedded`);
      assert.ok(player.position.x < wall.max.x - radius, `${suit} passed the wall at ${player.position.x}`);
    }
    assert.ok(player.position.x > wall.min.x - radius - 0.4, `${suit} never reached the wall`);
  }
  charge('light', 90);
  for (const suit of SUITS) charge(suit, 60);
});

test('a 12 degree ramp matches a 12 degree terrain run within 2% after 3 s', () => {
  const length = 48;
  const rise = length * Math.tan(12 * Math.PI / 180);
  const ramp = {
    id: 'fixture-ramp', kind: 'ramp', role: 'ramp',
    x: 0, y: 120, z: 0, length, width: 12, rise, yaw: 0, thickness: 0.6,
    min: { x: -6, y: 119.4, z: -length },
    max: { x: 6, y: 120 + rise, z: 0 },
  };
  const u = length - 22;
  const frame = rampBasis(0, rise, length);
  const skier = createPlayer('light');
  skier.position = {
    x: ramp.x + frame.forward.x * u,
    y: ramp.y + (u / length) * rise,
    z: ramp.z + frame.forward.z * u,
  };
  skier.velocity = { x: 0, y: 0, z: 0 };
  skier.grounded = true;
  for (let i = 0; i < TICKS_3S; i++) {
    stepPlayer(skier, { ski: true, forward: 0, jet: false, yaw: 0 }, DT, { solids: [ramp] });
  }
  const rampSpeed = speedOf(skier);
  assert.ok(rampSpeed > 8, rampSpeed);

  // Nearest patch that stays near 12 degrees for the whole 3 s run. The valley
  // has no exact plane; this start holds 11.95–12.42 degrees.
  const terrainStart = { x: -792, z: 40 };
  const n = normalAt(terrainStart.x, terrainStart.z);
  const yaw = Math.atan2(-n.x, -n.z);
  const terrain = createPlayer('light', terrainStart);
  terrain.velocity = { x: 0, y: 0, z: 0 };
  terrain.grounded = true;
  const slope = Math.acos(Math.min(1, n.y)) * 180 / Math.PI;
  assert.ok(Math.abs(slope - 12) < 0.35, slope);
  for (let i = 0; i < TICKS_3S; i++) {
    stepPlayer(terrain, { ski: true, forward: 0, jet: false, yaw }, DT, { solids: [] });
  }
  const terrainSpeed = speedOf(terrain);
  const ratio = terrainSpeed / rampSpeed;
  assert.ok(Math.abs(ratio - 1) <= 0.02, `${terrainSpeed} vs ${rampSpeed}`);
});

test('a ramp is walkable: boots gain height up the slope', () => {
  const length = 16;
  const rise = 3;
  const ramp = {
    id: 'walk-ramp', kind: 'ramp', yaw: 0,
    x: -920, y: heightAt(-920, 30), z: 30, length, width: 6, rise, thickness: 0.5,
    min: { x: -923, y: 50, z: 14 },
    max: { x: -917, y: 60, z: 30 },
  };
  const player = createPlayer('medium', { x: ramp.x, z: ramp.z + 1 });
  player.position.y = ramp.y + 0.02;
  const startY = player.position.y;
  for (let i = 0; i < 200; i++) {
    stepPlayer(player, { forward: 1, yaw: 0, ski: false, jet: false }, DT, { solids: [ramp] });
  }
  assert.ok(player.position.y > startY + 0.4, player.position.y);
  assert.equal(capsuleObstructed(player.position, 'medium', [ramp]), false);
});

test('every doorway and corridor admits all three suits', () => {
  for (const passage of passages) {
    const dx = passage.to.x - passage.from.x;
    const dz = passage.to.z - passage.from.z;
    const length = Math.hypot(dx, dz);
    const steps = Math.ceil(length / 0.25);
    for (const suit of SUITS) {
      for (let i = 0; i <= steps; i++) {
        const t = Math.min(1, (i * 0.25) / length);
        const position = {
          x: passage.from.x + dx * t,
          y: passage.y,
          z: passage.from.z + dz * t,
        };
        assert.equal(
          capsuleObstructed(position, suit),
          false,
          `${passage.id} ${suit} at ${position.x.toFixed(2)},${position.z.toFixed(2)}`,
        );
      }
    }
  }
});

test('createPlayer at HOME and ENEMY stands inside the spawn room, facing the door', () => {
  for (const [id, spawn, room, base] of [
    ['home', HOME, spawnRooms.home, bases.home],
    ['enemy', ENEMY, spawnRooms.enemy, bases.enemy],
  ]) {
    for (const suit of SUITS) {
      const player = createPlayer(suit, spawn);
      assert.ok(player.position.x > room.minX && player.position.x < room.maxX, `${id} ${suit} x`);
      assert.ok(player.position.z > room.minZ && player.position.z < room.maxZ, `${id} ${suit} z`);
      assert.ok(Math.abs(player.position.y - room.floor) <= 0.05, player.position.y);
      assert.equal(capsuleObstructed(player.position, suit), false, `${id} ${suit}`);
      const eye = player.position.y + ARMOURS[suit].eyeHeight;
      const look = { x: player.position.x, y: eye, z: player.position.z };
      assert.equal(segmentBlockedBySolids(look, room.door), false, `${id} ${suit} door`);
    }
    const yaw = base.facing;
    const forward = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    const toDoor = { x: room.door.x - base.spawn.x, z: room.door.z - base.spawn.z };
    const dot = forward.x * toDoor.x + forward.z * toDoor.z;
    const scale = Math.hypot(forward.x, forward.z) * Math.hypot(toDoor.x, toDoor.z);
    assert.ok(dot / scale > 0.9, `${id} facing`);
  }
});

test('no base piece is within 12 m of its flag, and the lane stays open except the waystation', () => {
  const flags = { home: bases.home.flag, enemy: bases.enemy.flag };
  for (const piece of solids.concat(allSolids())) {
    const flag = flags[piece.base];
    if (!flag || !piece.min) continue;
    const x = Math.max(piece.min.x, Math.min(flag.x, piece.max.x));
    const z = Math.max(piece.min.z, Math.min(flag.z, piece.max.z));
    const distance = Math.hypot(x - flag.x, z - flag.z);
    assert.ok(distance >= 12, `${piece.id} is ${distance.toFixed(2)} m from the flag`);
  }
  for (const piece of allSolids()) {
    const inLane = piece.max.z > -10 && piece.min.z < 10 && piece.max.x > -888 && piece.min.x < 888;
    if (inLane) assert.equal(piece.base, 'waystation', piece.id);
  }
  for (const suit of SUITS) {
    for (let x = -12; x <= 12; x += 0.25) {
      for (const z of [-3, 0, 3]) {
        const position = { x, y: heightAt(x, z), z };
        assert.equal(capsuleObstructed(position, suit), false, `${suit} ${x},${z}`);
      }
    }
  }
});

test('every home piece has an enemy twin within 0.01 m and 1e-6 rad', () => {
  const pieces = allSolids();
  const ang = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const homes = pieces.filter((piece) => piece.base === 'home');
  assert.ok(homes.length > 10);
  for (const home of homes) {
    const yaw = (home.yaw || 0) + Math.PI;
    const twin = pieces.find((piece) => piece.base === 'enemy'
      && Math.abs(piece.min.x + home.max.x) <= 0.01
      && Math.abs(piece.max.x + home.min.x) <= 0.01
      && Math.abs(piece.min.y - home.min.y) <= 0.01
      && Math.abs(piece.max.y - home.max.y) <= 0.01
      && Math.abs(piece.min.z + home.max.z) <= 0.01
      && Math.abs(piece.max.z + home.min.z) <= 0.01
      && ang(piece.yaw || 0, yaw) <= 1e-6);
    assert.ok(twin, home.id);
  }
});

test('no terrain rises through a floor', () => {
  const floors = allSolids().filter((piece) => piece.role === 'floor');
  assert.ok(floors.length >= 4);
  for (const floor of floors) {
    for (let x = floor.min.x; x <= floor.max.x + 1e-6; x += 1) {
      for (let z = floor.min.z; z <= floor.max.z + 1e-6; z += 1) {
        const xx = Math.min(x, floor.max.x);
        const zz = Math.min(z, floor.max.z);
        const height = heightAt(xx, zz);
        assert.ok(height <= floor.max.y + 0.02, `${floor.id} ${xx},${zz} terrain ${height}`);
      }
    }
  }
});

test('a hall wall blocks a disc and the doorway does not', () => {
  const covered = createPlayer('light');
  covered.position = { x: -930, y: heightAt(-930, -16) + 0.035, z: -16 };
  covered.velocity = { x: 0, y: 0, z: 0 };
  const coveredHp = covered.hp;
  explodeDisc(createGame(), covered, { x: -930, y: 56.2, z: -21 }, { x: 0, y: 1, z: 0 });
  assert.equal(covered.hp, coveredHp);

  const exposed = createPlayer('light');
  exposed.position = { x: -916, y: heightAt(-916, 0) + 0.035, z: 0 };
  exposed.velocity = { x: 0, y: 0, z: 0 };
  const exposedHp = exposed.hp;
  explodeDisc(createGame(), exposed, { x: -910, y: 56.2, z: 0 }, { x: 0, y: 1, z: 0 });
  assert.ok(exposed.hp < exposedHp, exposed.hp);
});

test('a light suit jets from the apron onto the roof, and the parapet stops a walk', () => {
  const roof = layoutById('home').solids.find((solid) => solid.role === 'roof');
  const parapet = solids.find((solid) => solid.id === 'home-parapet-north');
  // Apron point south of the flag, aimed at the bay roof's open east edge.
  const player = createPlayer('light', { x: -911.5, z: -15 });
  player.velocity = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < 130; i++) stepPlayer(player, { jet: true, ski: true, forward: 0, yaw: Math.PI / 2 }, DT);
  for (let i = 0; i < 18; i++) stepPlayer(player, { jet: true, ski: true, forward: 1, yaw: Math.PI / 2 }, DT);
  for (let i = 0; i < 400; i++) {
    stepPlayer(player, { jet: false, ski: false, forward: 0 }, DT);
    if (player.grounded && Math.abs(player.position.y - roof.max.y) < 0.08) break;
  }
  assert.ok(Math.abs(player.position.y - roof.max.y) < 0.08, `${player.position.y} at ${player.position.x},${player.position.z}`);
  assert.equal(player.grounded, true);
  assert.ok(player.position.z < parapet.min.z, player.position.z);
  assert.ok(player.position.x > roof.min.x && player.position.x < roof.max.x, player.position.x);
  assert.ok(player.position.z > roof.min.z && player.position.z < roof.max.z, player.position.z);

  const walker = createPlayer('light');
  walker.position = { x: -920, y: roof.max.y, z: 14 };
  walker.velocity = { x: 0, y: 0, z: 0 };
  walker.grounded = true;
  for (let i = 0; i < 80; i++) {
    stepPlayer(walker, { forward: 1, yaw: Math.PI, ski: false, jet: false }, DT);
  }
  assert.ok(walker.position.z < parapet.min.z - ARMOURS.light.capsuleRadius + 0.05, walker.position.z);
  assert.ok(walker.position.y < parapet.max.y - 0.5, walker.position.y);
  assert.equal(capsuleObstructed(walker.position, 'light'), false);
});

test('all three suits ski the waystation at 30 m/s without dropping more than 5%', () => {
  for (const suit of SUITS) {
    const x = -20;
    const z = 0;
    const n = normalAt(x, z);
    const into = n.x;
    let vx = 1 - n.x * into;
    let vy = 0 - n.y * into;
    let vz = 0 - n.z * into;
    const scale = 30 / Math.hypot(vx, vy, vz);
    const player = createPlayer(suit, { x, z });
    player.velocity = { x: vx * scale, y: vy * scale, z: vz * scale };
    player.grounded = true;
    let slowest = speedOf(player);
    for (let i = 0; i < 200 && player.position.x < 20; i++) {
      stepPlayer(player, { ski: true, forward: 0, jet: false, yaw: -Math.PI / 2 }, DT);
      slowest = Math.min(slowest, speedOf(player));
    }
    assert.ok(player.position.x > 12, `${suit} ended at ${player.position.x}`);
    assert.ok(slowest >= 30 * 0.95, `${suit} slowed to ${slowest}`);
    assert.equal(capsuleObstructed(player.position, suit), false, suit);
  }
});

test('building view draws the collision pieces in a handful of calls', () => {
  const scene = new THREE.Scene();
  const pieces = allSolids();
  const view = createBuildingView(scene, pieces);
  const stats = view.stats();
  console.log(`building-view ${JSON.stringify(stats)}`);
  assert.equal(stats.pieces, pieces.length);
  assert.ok(stats.pieces > 20, stats.pieces);
  assert.ok(stats.drawCalls > 0 && stats.drawCalls <= 6, stats.drawCalls);
  assert.ok(stats.triangles > 0 && stats.triangles < 20000, stats.triangles);
  assert.equal(scene.children.length, stats.drawCalls);

  const ramp = pieces.find((piece) => piece.id === 'home-ramp');
  const frame = rampBasis(ramp.yaw, ramp.rise, ramp.length);
  const corner = {
    x: ramp.x + frame.forward.x * ramp.length + frame.right.x * (ramp.width * 0.5),
    y: ramp.y + ramp.rise,
    z: ramp.z + frame.forward.z * ramp.length + frame.right.z * (ramp.width * 0.5),
  };
  const body = scene.children.find((mesh) => mesh.name === 'Buildings / ceramic');
  const position = body.geometry.attributes.position.array;
  const normal = body.geometry.attributes.normal.array;
  let matched = false;
  for (let i = 0; i < position.length; i += 3) {
    const distance = Math.hypot(position[i] - corner.x, position[i + 1] - corner.y, position[i + 2] - corner.z);
    if (distance > 0.02) continue;
    if (normal[i + 1] > 0.5) matched = true;
  }
  assert.equal(matched, true);

  const source = readFileSync(new URL('../public/main.js', import.meta.url), 'utf8');
  assert.match(source, /createBuildingView\(scene, allSolids\(\)\)/);
  assert.match(source, /buildings:buildingView\.stats\(\)/);
  assert.doesNotMatch(source, /bayMeshes/);
  view.dispose();
});

test('forward from spawn reaches the flag stand', () => {
  const player = createPlayer('light');
  const flag = bases.home.flag;
  let touched = false;
  for (let i = 0; i < 600; i++) {
    stepPlayer(player, { forward: 1, yaw: -Math.PI / 2, ski: false, jet: false }, DT);
    if (capsuleObstructed(player.position, 'light')) touched = true;
    const distance = Math.hypot(player.position.x - flag.x, player.position.z - flag.z);
    if (distance <= 9) {
      assert.equal(touched, false);
      assert.ok(Math.abs(player.position.z) < 2, player.position.z);
      return;
    }
  }
  assert.fail(`stopped at ${player.position.x},${player.position.z}`);
});

test('a straight walk out the open route is unchanged when the level solids are removed', () => {
  function walk(solidsList) {
    const player = createPlayer('light');
    const samples = [];
    for (let i = 0; i < 600; i++) {
      stepPlayer(player, { forward: 1, yaw: -Math.PI / 2, ski: false, jet: false }, DT, { solids: solidsList });
      samples.push([player.position.x, player.position.y, player.position.z]);
      const distance = Math.hypot(player.position.x + 900, player.position.z);
      if (distance <= 9) break;
    }
    return samples;
  }
  const present = walk(undefined);
  const removed = walk([]);
  assert.equal(present.length, removed.length);
  assert.ok(present.length > 10);
  for (let i = 0; i < present.length; i++) {
    for (let k = 0; k < 3; k++) {
      assert.ok(Math.abs(present[i][k] - removed[i][k]) <= 1e-9, `tick ${i} [${k}] ${present[i][k]} vs ${removed[i][k]}`);
    }
  }
});

test('the base is one connected building behind the flag', () => {
  const pieces = allSolids();
  function gap(a0, a1, b0, b1) {
    if (a1 < b0) return b0 - a1;
    if (b1 < a0) return a0 - b1;
    return 0;
  }
  function touches(a, b) {
    return gap(a.min.x, a.max.x, b.min.x, b.max.x) <= 0.02
      && gap(a.min.y, a.max.y, b.min.y, b.max.y) <= 0.02
      && gap(a.min.z, a.max.z, b.min.z, b.max.z) <= 0.02;
  }
  for (const base of ['home', 'enemy']) {
    const own = pieces.filter((piece) => piece.base === base && piece.min);
    assert.ok(own.length > 10, base);
    for (const piece of own) {
      assert.ok(own.some((other) => other !== piece && touches(piece, other)), piece.id);
      assert.ok(piece.min.z >= -22 && piece.max.z <= 22, piece.id);
    }
    const seen = new Set();
    const stack = [own[0]];
    while (stack.length) {
      const piece = stack.pop();
      if (seen.has(piece)) continue;
      seen.add(piece);
      for (const other of own) if (!seen.has(other) && touches(piece, other)) stack.push(other);
    }
    assert.equal(seen.size, own.length, base);
  }
  const homeFlag = bases.home.flag;
  for (const piece of pieces.filter((piece) => piece.base === 'home' && piece.min)) {
    assert.ok(piece.max.x <= homeFlag.x - 12, `${piece.id} reaches ${piece.max.x}`);
  }
  for (const piece of pieces.filter((piece) => piece.base === 'enemy' && piece.min)) {
    assert.ok(piece.min.x >= 912, `${piece.id} reaches ${piece.min.x}`);
  }
});

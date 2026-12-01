import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WORLD_SIZE, GRID_SPACING, HOME, ENEMY, HOME_FLAG, ENEMY_FLAG, heightAt, normalAt } from '../public/terrain.js';
import { ARMOURS, FIXED_DT, createPlayer, stepPlayer } from '../public/physics.js';
import { createGame, stepSimulation } from '../public/game.js';
import { routeMarkers } from '../public/levels/relay-valley.js';

// Reproducible geometry and the checked-in reference tape. Not a visual playtest.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destination = path.join(root, 'docs/maps');
const tapePath = path.join(root, 'tools/reference-run-tape.json');
const round = (n) => Math.round(n * 1000) / 1000;
const spacing = 32;

function yawToward(from, to) {
  return Math.atan2(-(to.x - from.x), -(to.z - from.z));
}

function inputFrom(row) {
  return {
    forward: row[0], right: row[1], yaw: row[2],
    ski: row[3] === 1, jet: row[4] === 1, jumpPressed: row[5] === 1,
  };
}

/** Open-loop flank run. Written once with --record, then replayed as checked-in data. */
function recordTape() {
  const waypoints = routeMarkers.map((mark) => ({ x: mark.x, z: mark.z }));
  waypoints.push({ x: ENEMY_FLAG.x, z: ENEMY_FLAG.z });
  const game = createGame();
  const player = createPlayer('light');
  const ticks = [];
  let index = 0;
  let burn = 0;
  let coast = 0;
  const maxTicks = Math.round(140 / FIXED_DT);
  for (let tick = 0; tick < maxTicks; tick++) {
    const pos = player.position;
    const distFlag = Math.hypot(ENEMY_FLAG.x - pos.x, ENEMY_FLAG.z - pos.z);
    let yaw;
    if (pos.x < -910) {
      // The spawn is inside the hall. Walk east out the front opening, then the flank.
      yaw = -Math.PI / 2;
    } else if (pos.x > 640) {
      // The flank line arrives south of the stand if aimed straight at it.
      // A point just north of the flag lets the carve land on the 9 m touch.
      const aimZ = pos.x > ENEMY_FLAG.x + 12 ? ENEMY_FLAG.z : 26;
      yaw = yawToward(pos, { x: ENEMY_FLAG.x, z: aimZ });
    } else {
      while (index < waypoints.length - 1 && Math.hypot(waypoints[index].x - pos.x, waypoints[index].z - pos.z) < 36) index += 1;
      yaw = yawToward(pos, waypoints[index]);
    }
    const aheadX = pos.x - Math.sin(yaw) * 18;
    const aheadZ = pos.z - Math.cos(yaw) * 18;
    const rise = heightAt(aheadX, aheadZ) - heightAt(pos.x, pos.z);
    const speed = Math.hypot(player.velocity.x, player.velocity.y, player.velocity.z);
    const crest = rise > 1.3 && distFlag > 220;
    const finalClimb = distFlag < 320 && distFlag > 220 && rise > 0.8;
    const wantJet = player.energy > 0.3 && speed < 48 && (crest || finalClimb);
    let jet = 0;
    if (burn > 0) {
      jet = 1;
      burn -= 1;
    } else if (coast > 0) {
      coast -= 1;
    } else if (wantJet) {
      jet = 1;
      burn = 47;
      coast = 70;
    }
    const row = [1, 0, yaw, 1, jet, 0];
    ticks.push(row);
    stepSimulation(game, player, inputFrom(row));
    if (game.phase === 'carrying' || game.phase === 'failed' || player.alive === false) break;
  }
  return {
    suit: 'light',
    description: 'North inner flank. Ski held. Short jet burns clear crests and the final climb. The clock starts when the runner leaves the home start region and stops on touching the enemy flag.',
    columns: ['forward', 'right', 'yaw', 'ski', 'jet', 'jump'],
    ticks,
    phase: game.phase,
    elapsed: game.elapsed,
    end: { x: round(player.position.x), y: round(player.position.y), z: round(player.position.z) },
  };
}

function replayTape(tape) {
  const game = createGame();
  const player = createPlayer(tape.suit || 'light');
  const samples = [];
  let capturedAt = null;
  for (let tick = 0; tick < tape.ticks.length; tick++) {
    const before = game.phase;
    stepSimulation(game, player, inputFrom(tape.ticks[tick]));
    if (capturedAt == null && before !== 'carrying' && game.phase === 'carrying') {
      capturedAt = { tick, elapsed: game.elapsed };
    }
    if ((tick + 1) % 120 === 0 || game.phase === 'carrying' || game.phase === 'failed') {
      const speed = Math.hypot(player.velocity.x, player.velocity.y, player.velocity.z);
      samples.push({
        seconds: round((tick + 1) * FIXED_DT),
        x: round(player.position.x), y: round(player.position.y), z: round(player.position.z),
        speedKmh: round(speed * 3.6), phase: game.phase, elapsed: round(game.elapsed),
      });
    }
    if (game.phase === 'failed' || player.alive === false) break;
    if (capturedAt) break;
  }
  return { capturedAt, samples, phase: game.phase, elapsed: game.elapsed, alive: player.alive !== false };
}

const sample = (x, z = 0) => {
  const n = normalAt(x, z);
  return {
    x, z,
    height: round(heightAt(x, z)),
    gradeTowardPositiveXDegrees: round(Math.atan(-n.x / n.y) * 180 / Math.PI),
    steepestSlopeDegrees: round(Math.acos(Math.max(-1, Math.min(1, n.y))) * 180 / Math.PI),
  };
};

if (process.argv.includes('--record')) {
  const recorded = recordTape();
  const { ticks, suit, description, columns } = recorded;
  await writeFile(tapePath, `${JSON.stringify({ suit, description, columns, ticks })}\n`);
  console.log(JSON.stringify({ wrote: tapePath, ticks: ticks.length, phase: recorded.phase, elapsed: recorded.elapsed, end: recorded.end }));
  if (recorded.phase !== 'carrying') process.exit(1);
}

const tape = JSON.parse(await readFile(tapePath, 'utf8'));
const reference = replayTape(tape);
if (!reference.capturedAt) {
  console.error(JSON.stringify({ error: 'reference tape did not touch the enemy flag', phase: reference.phase, elapsed: reference.elapsed }));
  process.exit(1);
}

const xs = Array.from({ length: WORLD_SIZE / spacing + 1 }, (_, i) => -WORLD_SIZE / 2 + i * spacing);
const zs = [...xs];
const heights = zs.map((z) => xs.map((x) => round(heightAt(x, z))));
const profile = xs.map((x) => sample(x, 0));
const views = [
  { name: 'Home flag', x: HOME_FLAG.x, z: HOME_FLAG.z },
  { name: 'Home spawn', x: HOME.x, z: HOME.z },
  { name: 'West bowl', x: -480, z: 0 },
  { name: 'Saddle', x: 0, z: 0 },
  { name: 'Ridge crest', x: 0, z: 160 },
  { name: 'North flank', x: 0, z: 450 },
  { name: 'East bowl', x: 480, z: 0 },
  { name: 'Enemy flag', x: ENEMY_FLAG.x, z: ENEMY_FLAG.z },
].map((view) => ({ ...view, ...sample(view.x, view.z) }));

const straightSeconds = 45;
const runs = Object.keys(ARMOURS).map((suit) => {
  const player = createPlayer(suit);
  const samples = [];
  let peakKmh = 0;
  for (let tick = 0; tick < straightSeconds / FIXED_DT; tick++) {
    stepPlayer(player, { forward: 1, yaw: -Math.PI / 2, ski: true, jet: false, jumpPressed: tick === 0 }, FIXED_DT);
    const speedKmh = Math.hypot(player.velocity.x, player.velocity.y, player.velocity.z) * 3.6;
    peakKmh = Math.max(peakKmh, speedKmh);
    if ((tick + 1) % 120 === 0) {
      samples.push({
        seconds: round((tick + 1) * FIXED_DT),
        x: round(player.position.x), y: round(player.position.y), z: round(player.position.z),
        speedKmh: round(speedKmh), grounded: player.grounded,
      });
    }
  }
  return { suit, peakKmh: round(peakKmh), samples };
});

const elapsed = reference.capturedAt.elapsed;
const review = {
  description: 'Heightfield samples at 32 m, a jets-off straight descent, and the checked-in north-flank reference tape. Illustration cameras do not define geometry.',
  source: ['public/levels/relay-valley.js', 'public/terrain.js', 'public/physics.js', 'tools/reference-run-tape.json'],
  units: { coordinates: 'metres, Y up', grade: 'degrees, positive means uphill toward +X', speed: 'km/h, full 3D magnitude' },
  worldSize: WORLD_SIZE,
  collisionGrid: GRID_SPACING,
  plotSampleSpacing: spacing,
  home: HOME,
  enemy: ENEMY,
  homeFlag: HOME_FLAG,
  enemyFlag: ENEMY_FLAG,
  xs, zs, heights, profile, views,
  run: {
    duration: straightSeconds,
    controls: 'W + ski, yaw -PI/2, jets off, one initial jump edge, from the home spawn, 120 Hz',
    results: runs,
  },
  referenceRun: {
    tape: 'tools/reference-run-tape.json',
    suit: 'light',
    route: 'north inner flank',
    clock: 'leaving the home start region until touching the enemy flag',
    targetSeconds: [60, 90],
    elapsedSeconds: round(elapsed),
    withinTarget: elapsed >= 60 && elapsed <= 90,
    samples: reference.samples,
  },
  camera: {
    verticalFovDegrees: 80,
    horizontalFov16By9: round(2 * Math.atan(Math.tan(40 * Math.PI / 180) * 16 / 9) * 180 / Math.PI),
    horizontalFov3440By1440: round(2 * Math.atan(Math.tan(40 * Math.PI / 180) * 3440 / 1440) * 180 / Math.PI),
  },
};

await mkdir(destination, { recursive: true });
await writeFile(path.join(destination, 'terrain-review.json'), `${JSON.stringify(review, null, 2)}\n`);
console.log(JSON.stringify({
  referenceSeconds: review.referenceRun.elapsedSeconds,
  withinTarget: review.referenceRun.withinTarget,
  straight: runs.map(({ suit, peakKmh }) => ({ suit, peakKmh })),
  views: views.map(({ name, height }) => ({ name, height })),
}, null, 2));

/**
 * Equipment presentation.
 *
 * The mapper is pure: no DOM, no WebGL, and no writes to the simulation.
 * Bodies snap to the latest simulated position. Existing projectile meshes do
 * the same. The camera blends the player between ticks; bolts do not, so a
 * fast bolt can lead the blended camera by at most one tick.
 * A blaster streak is a short tail back along velocity, not a frame lerp.
 *
 * Drawing uses one instanced batch per shape and one line batch for every
 * beam and streak. Empty batches stay hidden, so a resting valley adds the
 * pickup batch only.
 */
import { aimFromAngles } from './combat.js';
import { PACKS, packCapsuleCentre, packIdOf } from './packs.js';
import { muzzleFromAim } from './targeting.js';
import { reasonText } from './ui/reasons.js';
import { SUITS, THROWABLES } from './weapons.js';

/** Blockout colours. Cyan and amber stay with objectives and the two teams. */
export const EQUIPMENT_COLORS = Object.freeze({
  blaster: 0xf4f1e4,
  plasma: 0xc9a6e8,
  rifle: 0xf7f3ea,
  lance: 0xc47a4a,
  lanceStarved: 0x5c5854,
  finder: 0xe7d7c3,
  grenade: 0xe6d3bf,
  grenadeHot: 0xc47a4a,
  mineThrown: 0xd7b89a,
  mineSettling: 0xc47a4a,
  mineArmed: 0x6e4632,
  beacon: 0xe7d7c3,
  med: 0x9caf98,
  crate: 0xe6d3bf,
  veil: 0xe6d3bf,
  flashPlasma: 0xc9a6e8,
  flashGrenade: 0xe6d3bf,
  flashMine: 0x6e4632,
});

const KIND_LIST = Object.freeze([
  'blaster', 'plasma', 'rifleBeam', 'lanceBeam', 'finderBeam', 'finderMark',
  'handGrenade', 'mine', 'beacon', 'pickup', 'veil', 'flash',
]);

const RIFLE_LIFE = 0.25;
const FLASH_LIFE = 0.4;
const BLASTER_TAIL = 2.2;
const FUSE_TICKS = THROWABLES.handGrenade.fuseTicks;
const BEACON_LIFT = THROWABLES.beacon.targetLift;
const BEACON_EXPIRY_CUE = 2400;
const LINE_CAP = 96;
const INSTANCE_CAPS = Object.freeze({
  orbs: 32,
  grenades: 32,
  mines: 24,
  diamonds: 32,
  pickups: 8,
  flashes: 16,
  veil: 4,
});

let screenSpace = null;

function finite(value, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function vec(value) {
  return { x: finite(value?.x), y: finite(value?.y), z: finite(value?.z) };
}

function clamp01(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function lerpHex(from, to, t) {
  const u = clamp01(t);
  const fr = (from >> 16) & 255;
  const fg = (from >> 8) & 255;
  const fb = from & 255;
  const tr = (to >> 16) & 255;
  const tg = (to >> 8) & 255;
  const tb = to & 255;
  const r = Math.round(fr + (tr - fr) * u);
  const g = Math.round(fg + (tg - fg) * u);
  const b = Math.round(fb + (tb - fb) * u);
  return (r << 16) | (g << 8) | b;
}

function dimHex(hex) {
  const r = Math.round(((hex >> 16) & 255) * 0.45);
  const g = Math.round(((hex >> 8) & 255) * 0.45);
  const b = Math.round((hex & 255) * 0.45);
  return (r << 16) | (g << 8) | b;
}

function emptyCounts() {
  const counts = {};
  for (const kind of KIND_LIST) counts[kind] = 0;
  return counts;
}

function countKinds(items) {
  const counts = emptyCounts();
  for (const item of items) counts[item.kind] = (counts[item.kind] || 0) + 1;
  return counts;
}

/** How many instanced or line batches a draw list turns on. */
export function estimateEquipmentDrawCalls(items) {
  const used = new Set();
  for (const item of items || []) {
    if (item?.batch) used.add(item.batch);
  }
  return used.size;
}

export function createEquipmentMemory() {
  return {
    slots: [],
    byKey: new Map(),
    free: [],
    beams: [],
    flashes: [],
    seen: new WeakSet(),
    seq: 0,
  };
}

export function resetEquipmentMemory(memory) {
  if (!memory) return memory;
  memory.byKey.clear();
  memory.free = memory.slots.slice();
  memory.beams.length = 0;
  memory.flashes.length = 0;
  memory.seen = new WeakSet();
  return memory;
}

function claim(memory, key) {
  const existing = memory.byKey.get(key);
  if (existing) return existing;
  const slot = memory.free.pop();
  if (slot) {
    memory.byKey.set(key, slot);
    return slot;
  }
  const created = { id: memory.slots.length };
  memory.slots.push(created);
  memory.byKey.set(key, created);
  return created;
}

function releaseUnused(memory, keep) {
  for (const [key, slot] of memory.byKey) {
    if (keep.has(key)) continue;
    memory.byKey.delete(key);
    memory.free.push(slot);
  }
}

function remember(memory, token) {
  if (!token || typeof token !== 'object') return false;
  if (memory.seen.has(token)) return false;
  memory.seen.add(token);
  return true;
}

function expire(list, simTime, life, memory) {
  const kept = [];
  for (const entry of list) {
    if (simTime - entry.born < life) kept.push(entry);
    else if (entry.event) memory.seen.delete(entry.event);
  }
  return kept;
}

function eyeOf(player) {
  const suit = SUITS[player?.armourId] || SUITS.light;
  return {
    x: finite(player?.position?.x),
    y: finite(player?.position?.y) + suit.eyeHeight,
    z: finite(player?.position?.z),
  };
}

function teamOf(actor) {
  if (typeof actor?.team === 'string') return actor.team;
  if (typeof actor?.teamId === 'string') return actor.teamId;
  return '';
}

function blasterTail(position, velocity) {
  const speed = Math.hypot(finite(velocity?.x), finite(velocity?.y), finite(velocity?.z));
  if (!(speed > 1e-6)) return { x: position.x, y: position.y, z: position.z };
  const scale = BLASTER_TAIL / speed;
  return {
    x: position.x - velocity.x * scale,
    y: position.y - velocity.y * scale,
    z: position.z - velocity.z * scale,
  };
}

function perpendicular(start, end) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dz = end.z - start.z;
  let x = -dz;
  let y = 0;
  let z = dx;
  let span = Math.hypot(x, y, z);
  if (span < 1e-6) {
    x = 0;
    y = dz;
    z = -dy;
    span = Math.hypot(x, y, z);
  }
  if (!(span > 1e-6)) return { x: 1, y: 0, z: 0 };
  return { x: x / span, y: y / span, z: z / span };
}

/** Endpoints stay on the ray. Middles shift unless reduced motion is set. */
function lanceSegments(start, end, simTime, state, reduced) {
  const steps = 4;
  const points = [{ x: start.x, y: start.y, z: start.z }];
  const amount = state === 'starved' ? 0.05 : 0.18;
  const axis = perpendicular(start, end);
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const mid = {
      x: start.x + (end.x - start.x) * t,
      y: start.y + (end.y - start.y) * t,
      z: start.z + (end.z - start.z) * t,
    };
    if (!reduced) {
      const mag = amount * Math.sin(simTime * 17 + i * 1.7);
      mid.x += axis.x * mag;
      mid.y += axis.y * mag;
      mid.z += axis.z * mag;
    }
    points.push(mid);
  }
  points.push({ x: end.x, y: end.y, z: end.z });
  return points;
}

function mineLook(state, simTime, reduced) {
  if (state === 'armed') return { color: EQUIPMENT_COLORS.mineArmed, scale: 1.15 };
  if (state === 'settling') {
    const pulse = reduced ? 1 : 0.9 + 0.15 * (0.5 + 0.5 * Math.sin(simTime * 8));
    return { color: EQUIPMENT_COLORS.mineSettling, scale: pulse };
  }
  return { color: EQUIPMENT_COLORS.mineThrown, scale: 0.62 };
}

function hitPointOf(lock) {
  return lock?.hit?.point || lock?.lock?.hit?.point || lock?.point || null;
}

function veilFields(source) {
  const fields = [];
  const seen = new Set();
  const viewer = source.player;
  const team = teamOf(viewer) || 'home';
  const add = (actor, index) => {
    if (!actor || packIdOf(actor) !== 'veil' || actor.pack?.active !== true) return;
    if (actor !== viewer && teamOf(actor) !== team) return;
    const id = actor.id != null && actor.id !== '' ? String(actor.id) : `i${index}`;
    if (seen.has(id)) return;
    seen.add(id);
    fields.push({ key: `veil:${id}`, center: packCapsuleCentre(actor) });
  };
  add(viewer, -1);
  const actors = Array.isArray(source.actors) ? source.actors : [];
  for (let i = 0; i < actors.length; i += 1) add(actors[i], i);
  return fields;
}

function ingestEvents(source, memory, simTime) {
  for (const event of source.events || []) {
    if (!event || typeof event !== 'object') continue;
    const token = event.event && typeof event.event === 'object' ? event.event : event;
    const born = Number.isFinite(event.simTime) ? event.simTime : simTime;
    if (event.type === 'ray_fired' && event.itemId === 'laserRifle' && event.origin && event.end) {
      if (!remember(memory, token)) continue;
      memory.seq += 1;
      memory.beams.push({
        key: `rifle:${event.tick ?? 't'}:${memory.seq}`,
        born,
        origin: vec(event.origin),
        end: vec(event.end),
        event: token,
      });
      continue;
    }
    if (event.type === 'projectile_detonated' && event.itemId === 'plasma' && event.position) {
      if (!remember(memory, token)) continue;
      memory.seq += 1;
      memory.flashes.push({
        key: `flash:${memory.seq}`,
        born,
        position: vec(event.position),
        radius: 4,
        state: 'plasma',
        color: EQUIPMENT_COLORS.flashPlasma,
        event: token,
      });
      continue;
    }
    if (event.type === 'throwable_detonated' && (event.kind === 'handGrenade' || event.kind === 'mine') && event.position) {
      if (!remember(memory, token)) continue;
      memory.seq += 1;
      memory.flashes.push({
        key: `flash:${memory.seq}`,
        born,
        position: vec(event.position),
        radius: 10,
        state: event.kind,
        color: event.kind === 'mine' ? EQUIPMENT_COLORS.flashMine : EQUIPMENT_COLORS.flashGrenade,
        event: token,
      });
    }
  }
}

/**
 * Map one frame of simulation state and retained events to a draw list.
 * `memory` is the pool. The same key keeps the same slot object.
 * Pass the memory from the previous call. `resetEquipmentMemory` drops it.
 * @returns {{ items: object[], counts: object, memory: object, drawCalls: number }}
 */
export function mapEquipmentDrawList(source = {}, memory = createEquipmentMemory()) {
  const tick = finite(source.tick);
  const simTime = finite(source.simTime);
  const aim = source.aim || {};
  const yaw = finite(aim.yaw);
  const pitch = finite(aim.pitch);
  const reduced = source.reducedMotion === true;
  memory.beams = expire(memory.beams, simTime, RIFLE_LIFE, memory);
  memory.flashes = expire(memory.flashes, simTime, FLASH_LIFE, memory);
  ingestEvents(source, memory, simTime);

  const keep = new Set();
  const items = [];
  const place = (key, fields) => {
    const slot = claim(memory, key);
    keep.add(key);
    const item = { key, slot, ...fields };
    items.push(item);
    return item;
  };

  for (const projectile of source.projectiles || []) {
    if (!projectile || projectile.destroyed) continue;
    const id = projectile.itemId || projectile.weaponId;
    if (id !== 'blaster' && id !== 'plasma') continue;
    const position = vec(projectile.position);
    if (id === 'blaster') {
      const tail = blasterTail(position, projectile.velocity);
      place(`blaster:${projectile.id}`, {
        kind: 'blaster',
        batch: 'lines',
        position,
        end: tail,
        segments: [tail, position],
        state: 'flight',
        color: EQUIPMENT_COLORS.blaster,
      });
    } else {
      place(`plasma:${projectile.id}`, {
        kind: 'plasma',
        batch: 'orbs',
        position,
        radius: 0.12,
        scale: 1,
        state: 'flight',
        color: EQUIPMENT_COLORS.plasma,
      });
    }
  }

  for (const beam of memory.beams) {
    place(beam.key, {
      kind: 'rifleBeam',
      batch: 'lines',
      position: beam.origin,
      end: beam.end,
      segments: [beam.origin, beam.end],
      state: 'beam',
      color: EQUIPMENT_COLORS.rifle,
    });
  }

  for (const flash of memory.flashes) {
    place(flash.key, {
      kind: 'flash',
      batch: 'flashes',
      position: flash.position,
      radius: flash.radius,
      scale: flash.radius,
      state: flash.state,
      color: flash.color,
    });
  }

  for (const body of source.throwables || []) {
    if (!body || body.destroyed) continue;
    const position = vec(body.position);
    if (body.kind === 'handGrenade') {
      const fuse = clamp01((finite(body.fuseTick) - tick) / FUSE_TICKS);
      place(`grenade:${body.id}`, {
        kind: 'handGrenade',
        batch: 'grenades',
        position,
        radius: THROWABLES.handGrenade.radius,
        scale: 1,
        state: body.state || 'flight',
        fuse,
        color: lerpHex(EQUIPMENT_COLORS.grenade, EQUIPMENT_COLORS.grenadeHot, 1 - fuse),
      });
    } else if (body.kind === 'mine') {
      const look = mineLook(body.state, simTime, reduced);
      place(`mine:${body.id}`, {
        kind: 'mine',
        batch: 'mines',
        position,
        state: body.state || 'thrown',
        scale: look.scale,
        color: look.color,
      });
    }
  }

  for (const beacon of source.beacons || []) {
    if (!beacon || beacon.destroyed) continue;
    const normal = vec(beacon.normal || { x: 0, y: 1, z: 0 });
    const base = vec(beacon.position);
    const remain = finite(beacon.expireTick, tick + BEACON_EXPIRY_CUE + 1) - tick;
    place(`beacon:${beacon.id}`, {
      kind: 'beacon',
      batch: 'diamonds',
      position: {
        x: base.x + normal.x * BEACON_LIFT,
        y: base.y + normal.y * BEACON_LIFT,
        z: base.z + normal.z * BEACON_LIFT,
      },
      scale: 1,
      state: remain <= BEACON_EXPIRY_CUE ? 'expiring' : 'placed',
      color: EQUIPMENT_COLORS.beacon,
    });
  }

  for (const pickup of source.pickups || []) {
    if (!pickup || pickup.destroyed) continue;
    const available = pickup.available !== false;
    const med = pickup.type === 'med_patch';
    const base = med ? 0.7 : 1.15;
    const color = med ? EQUIPMENT_COLORS.med : EQUIPMENT_COLORS.crate;
    place(`pickup:${pickup.id}`, {
      kind: 'pickup',
      batch: 'pickups',
      position: vec(pickup.position),
      pickupType: pickup.type || '',
      state: available ? 'available' : 'respawning',
      scale: available ? base : base * 0.55,
      color: available ? color : dimHex(color),
    });
  }

  const finder = source.player?.finder;
  if (finder?.point) {
    const start = muzzleFromAim(eyeOf(source.player), yaw, pitch);
    const point = vec(finder.point);
    place('finder:beam', {
      kind: 'finderBeam',
      batch: 'lines',
      position: start,
      end: point,
      segments: [start, point],
      state: 'active',
      color: EQUIPMENT_COLORS.finder,
    });
    place('finder:mark', {
      kind: 'finderMark',
      batch: 'diamonds',
      position: point,
      scale: 0.8,
      state: 'designated',
      color: EQUIPMENT_COLORS.finder,
    });
  }

  const lance = source.player?.drainBeam;
  const lancePoint = hitPointOf(source.player?.beamTarget);
  if (lance && (lance.state === 'active' || lance.state === 'starved') && lancePoint) {
    const start = muzzleFromAim(eyeOf(source.player), yaw, pitch);
    const end = vec(lancePoint);
    place('lance:beam', {
      kind: 'lanceBeam',
      batch: 'lines',
      position: start,
      end,
      segments: lanceSegments(start, end, simTime, lance.state, reduced),
      state: lance.state,
      color: lance.state === 'starved' ? EQUIPMENT_COLORS.lanceStarved : EQUIPMENT_COLORS.lance,
    });
  }

  for (const field of veilFields(source)) {
    place(field.key, {
      kind: 'veil',
      batch: 'veil',
      position: field.center,
      radius: PACKS.veil.fieldRadius,
      scale: 1,
      state: 'active',
      color: EQUIPMENT_COLORS.veil,
    });
  }

  releaseUnused(memory, keep);
  const counts = countKinds(items);
  return {
    items,
    counts,
    memory,
    drawCalls: estimateEquipmentDrawCalls(items),
  };
}

/** One line for the existing notice. Empty when the event is not a rejection. */
export function equipmentNoticeText(event) {
  if (!event) return '';
  const type = event.type;
  if (type !== 'throw_rejected' && type !== 'placement_rejected' && type !== 'laser_finder_rejected') return '';
  const item = type === 'laser_finder_rejected'
    ? 'Laser finder'
    : event.item === 'mine'
      ? 'Mine'
      : event.item === 'beacon'
        ? 'Beacon'
        : event.item === 'handGrenade'
          ? 'Hand grenade'
          : 'Item';
  const sentence = reasonText(event.reason);
  const phrase = sentence ? sentence.charAt(0).toLowerCase() + sentence.slice(1) : 'rejected';
  return `${item}: ${phrase}.`;
}

function emptyDiagnostics() {
  return {
    counts: emptyCounts(),
    pool: { live: 0, free: 0, capacity: 0 },
    drawCalls: 0,
    clipped: false,
  };
}

function publishDiagnostics(view, mapped, clipped) {
  view.last = {
    counts: mapped.counts,
    pool: {
      live: mapped.memory.byKey.size,
      free: mapped.memory.free.length,
      capacity: mapped.memory.slots.length,
    },
    drawCalls: mapped.drawCalls,
    clipped: clipped === true,
  };
  return view.last;
}

/**
 * Copy the events this tick still owns. Later ticks clear `game.events`,
 * so the view has to keep beams and flashes itself. The same event object
 * is ignored after the first copy.
 */
export function captureEquipmentEvents(view, game) {
  if (!view || !game) return;
  const stamp = finite(game.simTime);
  for (const event of game.events || []) {
    if (!event || typeof event !== 'object') continue;
    if (view.memory.seen.has(event)) continue;
    const interesting = (event.type === 'ray_fired' && event.itemId === 'laserRifle')
      || (event.type === 'projectile_detonated' && event.itemId === 'plasma')
      || (event.type === 'throwable_detonated' && (event.kind === 'handGrenade' || event.kind === 'mine'));
    if (!interesting) continue;
    view.pendingEvents.push({
      type: event.type,
      itemId: event.itemId ?? null,
      kind: event.kind ?? null,
      tick: event.tick,
      projectileId: event.projectileId ?? null,
      id: event.id ?? null,
      origin: event.origin ? vec(event.origin) : null,
      end: event.end ? vec(event.end) : null,
      position: event.position ? vec(event.position) : null,
      simTime: stamp,
      event,
    });
  }
}

function makeInstances(THREE, group, geometry, color, opacity, cap) {
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthTest: true,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, cap);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  mesh.setColorAt(0, new THREE.Color(color));
  group.add(mesh);
  return mesh;
}

/** Build the pooled blockout. `THREE` is passed in so node tests never load it. */
export function createEquipmentView(scene, THREE) {
  const group = new THREE.Group();
  group.name = 'Equipment view / non-solid blockout';
  group.userData.role = 'non-solid';
  const positions = new Float32Array(LINE_CAP * 2 * 3);
  const colors = new Float32Array(LINE_CAP * 2 * 3);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  lineGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  lineGeo.setDrawRange(0, 0);
  const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    depthTest: true,
    depthWrite: false,
  }));
  lines.frustumCulled = false;
  lines.visible = false;
  group.add(lines);
  const C = EQUIPMENT_COLORS;
  const batches = {
    orbs: makeInstances(THREE, group, new THREE.SphereGeometry(0.12, 8, 6), C.plasma, 0.95, INSTANCE_CAPS.orbs),
    grenades: makeInstances(THREE, group, new THREE.SphereGeometry(0.12, 8, 6), C.grenade, 1, INSTANCE_CAPS.grenades),
    mines: makeInstances(THREE, group, new THREE.TorusGeometry(0.42, 0.045, 6, 14), C.mineSettling, 0.95, INSTANCE_CAPS.mines),
    diamonds: makeInstances(THREE, group, new THREE.OctahedronGeometry(0.28, 0), C.beacon, 0.95, INSTANCE_CAPS.diamonds),
    pickups: makeInstances(THREE, group, new THREE.OctahedronGeometry(0.55, 0), C.crate, 0.55, INSTANCE_CAPS.pickups),
    flashes: makeInstances(THREE, group, new THREE.IcosahedronGeometry(1, 0), C.flashPlasma, 0.4, INSTANCE_CAPS.flashes),
    veil: makeInstances(THREE, group, new THREE.TorusGeometry(PACKS.veil.fieldRadius, 0.08, 6, 28), C.veil, 0.18, INSTANCE_CAPS.veil),
  };
  scene.add(group);
  screenSpace = { THREE, scratch: new THREE.Vector3() };
  const scratchColor = new THREE.Color();
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  const identity = new THREE.Quaternion();
  const view = {
    group,
    lines,
    positions,
    colors,
    lineGeo,
    batches,
    memory: createEquipmentMemory(),
    pendingEvents: [],
    last: emptyDiagnostics(),
    scratchColor,
    matrix,
    position,
    quaternion,
    scale,
    flat,
    identity,
    diagnostics() { return this.last; },
  };
  return view;
}

function hideLines(view) {
  view.lineGeo.setDrawRange(0, 0);
  view.lines.visible = false;
}

function hideMesh(mesh) {
  mesh.count = 0;
  mesh.visible = false;
}

function writeLines(view, items) {
  let cursor = 0;
  let clipped = false;
  const { positions, colors } = view;
  for (const item of items) {
    if (item.batch !== 'lines' || !item.segments) continue;
    const hex = item.color >>> 0;
    const r = ((hex >> 16) & 255) / 255;
    const g = ((hex >> 8) & 255) / 255;
    const b = (hex & 255) / 255;
    for (let i = 0; i < item.segments.length - 1; i += 1) {
      if (cursor >= LINE_CAP) {
        clipped = true;
        break;
      }
      const a = item.segments[i];
      const c = item.segments[i + 1];
      const o = cursor * 6;
      positions[o] = a.x;
      positions[o + 1] = a.y;
      positions[o + 2] = a.z;
      positions[o + 3] = c.x;
      positions[o + 4] = c.y;
      positions[o + 5] = c.z;
      colors[o] = r;
      colors[o + 1] = g;
      colors[o + 2] = b;
      colors[o + 3] = r;
      colors[o + 4] = g;
      colors[o + 5] = b;
      cursor += 1;
    }
  }
  view.lineGeo.attributes.position.needsUpdate = true;
  view.lineGeo.attributes.color.needsUpdate = true;
  view.lineGeo.setDrawRange(0, cursor * 2);
  view.lines.visible = cursor > 0;
  return clipped;
}

function paintMesh(view, mesh, items, cap, flat) {
  const n = Math.min(items.length, cap);
  for (let i = 0; i < n; i += 1) {
    const item = items[i];
    view.position.set(item.position.x, item.position.y, item.position.z);
    const s = finite(item.scale, 1);
    view.scale.set(s, s, s);
    view.matrix.compose(view.position, flat ? view.flat : view.identity, view.scale);
    mesh.setMatrixAt(i, view.matrix);
    view.scratchColor.setHex(item.color >>> 0);
    mesh.setColorAt(i, view.scratchColor);
  }
  mesh.count = n;
  mesh.visible = n > 0;
  if (n > 0) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  return items.length > cap;
}

export function updateEquipmentView(view, game, player, aim = {}) {
  if (!view) return emptyDiagnostics();
  const mapped = mapEquipmentDrawList({
    projectiles: game?.projectiles,
    throwables: game?.throwables,
    beacons: game?.beacons,
    pickups: game?.pickups,
    actors: game?.actors,
    player,
    events: view.pendingEvents,
    tick: game?.tick,
    simTime: game?.simTime,
    aim,
    reducedMotion: aim.reducedMotion === true,
  }, view.memory);
  view.pendingEvents = [];
  const groups = {
    orbs: [], grenades: [], mines: [], diamonds: [], pickups: [], flashes: [], veil: [],
  };
  for (const item of mapped.items) {
    if (groups[item.batch]) groups[item.batch].push(item);
  }
  let clipped = writeLines(view, mapped.items);
  clipped = paintMesh(view, view.batches.orbs, groups.orbs, INSTANCE_CAPS.orbs, false) || clipped;
  clipped = paintMesh(view, view.batches.grenades, groups.grenades, INSTANCE_CAPS.grenades, false) || clipped;
  clipped = paintMesh(view, view.batches.mines, groups.mines, INSTANCE_CAPS.mines, true) || clipped;
  clipped = paintMesh(view, view.batches.diamonds, groups.diamonds, INSTANCE_CAPS.diamonds, false) || clipped;
  clipped = paintMesh(view, view.batches.pickups, groups.pickups, INSTANCE_CAPS.pickups, false) || clipped;
  clipped = paintMesh(view, view.batches.flashes, groups.flashes, INSTANCE_CAPS.flashes, false) || clipped;
  clipped = paintMesh(view, view.batches.veil, groups.veil, INSTANCE_CAPS.veil, true) || clipped;
  return publishDiagnostics(view, mapped, clipped);
}

export function resetEquipmentView(view) {
  if (!view) return;
  resetEquipmentMemory(view.memory);
  view.pendingEvents = [];
  hideLines(view);
  for (const mesh of Object.values(view.batches)) hideMesh(mesh);
  view.last = emptyDiagnostics();
}

function markText(mark) {
  if (!mark) return '';
  return `${mark.label} ${mark.text}`.trim();
}

function placeHelperMark(element, mark, camera) {
  if (!element) return;
  if (!mark?.placed || !camera || !screenSpace) {
    if (element) {
      element.hidden = !mark?.placed;
      element.textContent = markText(mark);
    }
    return;
  }
  element.hidden = false;
  element.textContent = markText(mark);
  const aim = aimFromAngles(mark.yaw, mark.pitch);
  const origin = camera.position;
  const scratch = screenSpace.scratch;
  scratch.set(origin.x + aim.x * 40, origin.y + aim.y * 40, origin.z + aim.z * 40);
  camera.updateMatrixWorld();
  scratch.project(camera);
  const width = window.innerWidth || 1;
  const height = window.innerHeight || 1;
  const inFront = scratch.z < 1;
  let px = (scratch.x * 0.5 + 0.5) * width;
  let py = (-scratch.y * 0.5 + 0.5) * height;
  if (!inFront) {
    px = scratch.x > 0 ? 30 : width - 30;
    py = height * 0.45;
  }
  px = Math.max(70, Math.min(width - 70, px));
  py = Math.max(145, Math.min(height - 150, py));
  element.style.left = `${px}px`;
  element.style.top = `${py}px`;
}

/** Write the additive readout. Missing nodes and a missing document are ignored. */
/**
 * `keys` are the binding labels for the hand-item strip, so the strip reads
 * "G Grenade 5 · F Mine 3 · B Beacon 3" with whatever keys are bound.
 */
export function applyEquipmentReadout(readout, camera, keys = {}) {
  if (typeof document === 'undefined' || !readout) return;
  const node = (id) => document.getElementById(id);
  const write = (element, text) => { if (element && element.textContent !== text) element.textContent = text; };
  const gren = node('gear-gren');
  const mine = node('gear-mine');
  const beacon = node('gear-beacon');
  if (gren) {
    write(gren, `${keys.grenade || 'G'} Grenade ${readout.grenades}`);
    gren.classList.toggle('is-empty', readout.grenadesZero === true);
  }
  if (mine) {
    write(mine, `${keys.mine || 'F'} Mine ${readout.mines}`);
    mine.classList.toggle('is-empty', readout.minesZero === true);
  }
  if (beacon) {
    write(beacon, `${keys.beacon || 'B'} Beacon ${readout.beacons}`);
    beacon.classList.toggle('is-empty', readout.beaconsZero === true);
  }
  const status = node('gear-status');
  if (status) {
    status.textContent = readout.status || '';
    status.hidden = !readout.status;
  }
  const veil = node('gear-veil');
  if (veil) {
    veil.hidden = !readout.veil?.shown;
    veil.textContent = readout.veil?.text || '';
  }
  const charge = node('gear-charge');
  if (charge) {
    const text = readout.chargeText || readout.throwLock || '';
    charge.hidden = !text;
    charge.textContent = text;
  }
  if (readout.weaponName) {
    const label = node('weapon-label');
    if (label?.childNodes?.[0]) label.childNodes[0].textContent = `${readout.weaponName} `;
    const ammo = node('weapon-ammo');
    if (ammo && readout.ammoText != null) ammo.textContent = readout.ammoText;
  }
  if (readout.packLabel) {
    const pack = node('pack-label');
    if (pack) pack.textContent = readout.packLabel;
    const shield = node('shield-state');
    if (shield && readout.shieldText) shield.textContent = readout.shieldText;
  }
  const marks = node('helper-marks');
  const helper = readout.helper;
  if (marks) marks.hidden = !(helper?.visible && helper.marks);
  placeHelperMark(node('helper-low'), helper?.low, camera);
  placeHelperMark(node('helper-high'), helper?.high, camera);
}

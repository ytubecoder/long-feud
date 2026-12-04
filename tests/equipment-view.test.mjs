import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PRESETS, SUITS, THROWABLES } from '../public/weapons.js';
import { packCapsuleCentre } from '../public/packs.js';
import { muzzleFromAim } from '../public/targeting.js';
import {
  DEV_LOADOUT_REGISTRY, defaultPresetRecord, parseDevLoadout, validateLoadout,
} from '../public/loadouts.js';
import { equipmentReadout } from '../public/ui/state.js';
import {
  EQUIPMENT_COLORS,
  createEquipmentMemory,
  estimateEquipmentDrawCalls,
  equipmentNoticeText,
  mapEquipmentDrawList,
  resetEquipmentMemory,
} from '../public/equipment-view.js';

const TEAM = new Set([0x80e8e6, 0xffbc72, 0xd7a16b]);

function of(list, kind) {
  return list.filter((item) => item.kind === kind);
}

function offLine(point, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const uz = dz / len;
  const px = point.x - a.x;
  const py = point.y - a.y;
  const pz = point.z - a.z;
  return Math.hypot(py * uz - pz * uy, pz * ux - px * uz, px * uy - py * ux);
}

test('development loadout URL: absent, valid, invalid, capacity, pack', () => {
  const before = JSON.stringify(DEFAULT_PRESETS);
  const lightDefault = defaultPresetRecord('light');

  const absent = parseDevLoadout('', 'light');
  assert.equal(absent.active, false);
  assert.equal(absent.ok, false);
  assert.equal(absent.reason, 'absent');
  assert.equal(absent.preset, null);
  assert.equal(absent.notice, '');
  assert.deepEqual(parseDevLoadout('?foo=1', 'light'), absent);
  assert.deepEqual(parseDevLoadout(null, 'light'), absent);

  const valid = parseDevLoadout('?slots=blaster,plasma,drainLance&pack=ammo', 'light');
  assert.equal(valid.ok, true);
  assert.equal(valid.active, true);
  assert.deepEqual(valid.preset.items, ['blaster', 'plasma', 'drainLance']);
  assert.equal(valid.preset.packId, 'ammo');
  assert.equal(valid.preset.armourId, 'light');
  assert.equal(valid.notice.startsWith('Development loadout'), true);
  assert.equal(valid.notice.includes('Blaster'), true);
  assert.equal(valid.notice.includes('Ammo Pack'), true);
  const agreed = validateLoadout('light', {
    slots: valid.preset.items, pack: valid.preset.packId,
  }, DEV_LOADOUT_REGISTRY);
  assert.equal(agreed.ok, true);

  const slotsOnly = parseDevLoadout('?slots=blaster,plasma', 'light');
  assert.equal(slotsOnly.ok, true);
  assert.equal(slotsOnly.preset.packId, 'energy');
  const packed = parseDevLoadout('https://example.test/play?pack=ammo#menu', 'light');
  assert.equal(packed.ok, true);
  assert.deepEqual(packed.preset.items, lightDefault.items);
  assert.equal(packed.preset.packId, 'ammo');
  const gaps = parseDevLoadout('?slots=blaster,,plasma&pack=energy', 'light');
  assert.deepEqual(gaps.preset.items, ['blaster', 'plasma']);

  const unknown = parseDevLoadout('?slots=notAWeapon', 'light');
  assert.equal(unknown.ok, false);
  assert.equal(unknown.active, false);
  assert.equal(unknown.preset, null);
  assert.equal(unknown.reason, 'unknown_item');
  assert.equal(unknown.notice.includes('Development loadout ignored'), true);
  assert.equal(parseDevLoadout('?slots=Blaster', 'light').reason, 'unknown_item');
  assert.equal(parseDevLoadout('?slots=saber', 'medium').reason, 'unknown_item');

  const crowded = parseDevLoadout('?slots=blaster,plasma,drainLance,finder', 'light');
  assert.equal(crowded.ok, false);
  assert.equal(crowded.reason, 'over_capacity');
  assert.equal(crowded.preset, null);

  assert.equal(parseDevLoadout('?pack=shield', 'light').reason, 'shield_requires_medium_or_heavy');
  assert.equal(parseDevLoadout('?pack=sentry', 'medium').reason, 'unavailable_pack:sentry');
  assert.equal(parseDevLoadout('?pack=veil', 'heavy').reason, 'illegal_pack');
  assert.equal(parseDevLoadout('?slots=laserRifle&pack=ammo', 'light').reason, 'item_requires_energy_pack');
  assert.equal(parseDevLoadout('?pack=AMMO', 'light').reason, 'unknown_pack');
  assert.equal(parseDevLoadout('?pack=none', 'light').reason, 'illegal_pack:none');
  assert.equal(parseDevLoadout('?slots=', 'light').ok, false);
  assert.equal(parseDevLoadout('?slots=', 'light').preset, null);

  const veil = parseDevLoadout('?slots=blaster&pack=veil', 'light');
  assert.equal(veil.ok, true);
  assert.equal(veil.preset.packId, 'veil');
  assert.equal(parseDevLoadout('?slots=laserRifle&pack=energy', 'light').ok, true);

  assert.equal(JSON.stringify(DEFAULT_PRESETS), before);
  assert.deepEqual(defaultPresetRecord('light').items, lightDefault.items);
});

test('draw list snaps every equipment body to the simulated position', () => {
  const memory = createEquipmentMemory();
  const ray = {
    type: 'ray_fired', itemId: 'laserRifle', tick: 4,
    origin: { x: 1, y: 2, z: 3 }, end: { x: 1, y: 2, z: 30 },
  };
  const plasmaBlast = {
    type: 'projectile_detonated', itemId: 'plasma', projectileId: 9,
    position: { x: 4, y: 5, z: 6 },
  };
  const grenadeBlast = {
    type: 'throwable_detonated', kind: 'handGrenade', id: 3,
    position: { x: 7, y: 1, z: 2 },
  };
  const mineBlast = {
    type: 'throwable_detonated', kind: 'mine', id: 4,
    position: { x: 8, y: 1, z: 2 },
  };
  const discImpact = { type: 'impact', itemId: 'disc', position: { x: 9, y: 9, z: 9 } };
  const shell = {
    type: 'projectile_detonated', itemId: 'grenade', projectileId: 2,
    position: { x: 3, y: 3, z: 3 },
  };
  const player = {
    id: 'player',
    armourId: 'light',
    position: { x: 0, y: 0, z: 0 },
    teamId: 'home',
    pack: { id: 'veil', active: true },
    finder: { active: true, point: { x: 12, y: 3, z: -4 }, range: 20 },
    drainBeam: { state: 'active' },
    beamTarget: { hit: { point: { x: 0, y: 0, z: 10 } } },
  };
  const source = {
    tick: 0,
    simTime: 0,
    aim: { yaw: 0, pitch: 0 },
    projectiles: [
      { id: 1, itemId: 'blaster', weaponId: 'blaster', position: { x: 10, y: 4, z: -2 }, velocity: { x: 200, y: 0, z: 0 } },
      { id: 2, itemId: 'plasma', weaponId: 'plasma', position: { x: -3, y: 2, z: 8 }, velocity: { x: 0, y: 0, z: 1 } },
      { id: 3, itemId: 'disc', weaponId: 'disc', position: { x: 99, y: 99, z: 99 }, velocity: { x: 1, y: 0, z: 0 } },
    ],
    throwables: [
      { id: 11, kind: 'handGrenade', state: 'flight', position: { x: 1, y: 2, z: 3 }, fuseTick: 240 },
      { id: 12, kind: 'mine', state: 'settling', position: { x: 4, y: 0, z: 5 } },
      { id: 13, kind: 'mine', state: 'armed', position: { x: 6, y: 0, z: 7 } },
    ],
    beacons: [{
      id: 21, position: { x: 2, y: 1, z: 2 }, normal: { x: 0, y: 1, z: 0 }, expireTick: 14400,
    }],
    pickups: [
      { id: 'home-med', type: 'med_patch', available: true, position: { x: 1, y: 0, z: 1 } },
      { id: 'home-crate', type: 'supply_crate', available: false, position: { x: 2, y: 0, z: 1 } },
    ],
    actors: [],
    player,
    events: [ray, plasmaBlast, grenadeBlast, mineBlast, discImpact, shell],
  };
  const mapped = mapEquipmentDrawList(source, memory);
  assert.equal(mapped.counts.blaster, 1);
  assert.equal(mapped.counts.plasma, 1);
  assert.equal(mapped.counts.rifleBeam, 1);
  assert.equal(mapped.counts.lanceBeam, 1);
  assert.equal(mapped.counts.finderBeam, 1);
  assert.equal(mapped.counts.finderMark, 1);
  assert.equal(mapped.counts.handGrenade, 1);
  assert.equal(mapped.counts.mine, 2);
  assert.equal(mapped.counts.beacon, 1);
  assert.equal(mapped.counts.pickup, 2);
  assert.equal(mapped.counts.veil, 1);
  assert.equal(mapped.counts.flash, 3);
  assert.equal(of(mapped.items, 'disc').length, 0);

  const blaster = of(mapped.items, 'blaster')[0];
  assert.deepEqual(blaster.position, { x: 10, y: 4, z: -2 });
  assert.ok(blaster.end.x < blaster.position.x);
  assert.deepEqual(of(mapped.items, 'plasma')[0].position, { x: -3, y: 2, z: 8 });

  const rifle = of(mapped.items, 'rifleBeam')[0];
  assert.deepEqual(rifle.position, { x: 1, y: 2, z: 3 });
  assert.deepEqual(rifle.end, { x: 1, y: 2, z: 30 });

  const eye = { x: 0, y: SUITS.light.eyeHeight, z: 0 };
  const muzzle = muzzleFromAim(eye, 0, 0);
  const lance = of(mapped.items, 'lanceBeam')[0];
  assert.equal(lance.state, 'active');
  assert.deepEqual(lance.position, muzzle);
  assert.deepEqual(lance.end, { x: 0, y: 0, z: 10 });
  assert.deepEqual(lance.segments[0], muzzle);
  assert.deepEqual(lance.segments[lance.segments.length - 1], { x: 0, y: 0, z: 10 });
  assert.ok(offLine(lance.segments[1], lance.position, lance.end) > 0.01);

  const straight = mapEquipmentDrawList({
    ...source,
    events: [],
    simTime: 0,
    reducedMotion: true,
    player: { ...player, drainBeam: { state: 'starved' } },
  }, memory);
  const starved = of(straight.items, 'lanceBeam')[0];
  assert.equal(starved.state, 'starved');
  assert.equal(starved.color, EQUIPMENT_COLORS.lanceStarved);
  for (const point of starved.segments) {
    assert.ok(offLine(point, starved.position, starved.end) < 1e-8);
  }
  const noHit = mapEquipmentDrawList({
    ...source,
    events: [],
    player: { ...player, beamTarget: null, finder: { active: true, point: null } },
  }, createEquipmentMemory());
  assert.equal(noHit.counts.lanceBeam, 0);
  assert.equal(noHit.counts.finderBeam, 0);
  assert.equal(noHit.counts.finderMark, 0);

  const finder = of(mapped.items, 'finderBeam')[0];
  assert.deepEqual(finder.position, muzzle);
  assert.deepEqual(finder.end, { x: 12, y: 3, z: -4 });
  assert.deepEqual(of(mapped.items, 'finderMark')[0].position, { x: 12, y: 3, z: -4 });

  const grenade = of(mapped.items, 'handGrenade')[0];
  assert.deepEqual(grenade.position, { x: 1, y: 2, z: 3 });
  assert.equal(grenade.fuse, 1);
  const half = mapEquipmentDrawList({
    tick: 120,
    simTime: 1,
    throwables: [{ id: 11, kind: 'handGrenade', state: 'flight', position: { x: 1, y: 2, z: 3 }, fuseTick: 240 }],
  }, createEquipmentMemory());
  assert.equal(of(half.items, 'handGrenade')[0].fuse, 0.5);

  const mines = of(mapped.items, 'mine');
  assert.equal(mines.find((item) => item.state === 'settling').position.x, 4);
  assert.equal(mines.find((item) => item.state === 'armed').position.x, 6);
  assert.notEqual(
    mines.find((item) => item.state === 'settling').color,
    mines.find((item) => item.state === 'armed').color,
  );

  const lift = THROWABLES.beacon.targetLift;
  assert.deepEqual(of(mapped.items, 'beacon')[0].position, { x: 2, y: 1 + lift, z: 2 });

  const pickups = of(mapped.items, 'pickup');
  assert.equal(pickups.find((item) => item.pickupType === 'med_patch').state, 'available');
  assert.equal(pickups.find((item) => item.pickupType === 'supply_crate').state, 'respawning');
  assert.ok(pickups.find((item) => item.state === 'respawning').scale
    < pickups.find((item) => item.state === 'available').scale);

  assert.deepEqual(of(mapped.items, 'veil')[0].position, packCapsuleCentre(player));
  assert.equal(of(mapped.items, 'veil')[0].radius, 18);
  const quiet = mapEquipmentDrawList({
    player: { ...player, pack: { id: 'veil', active: false } },
    actors: [],
  }, createEquipmentMemory());
  assert.equal(quiet.counts.veil, 0);
  const enemyOnly = mapEquipmentDrawList({
    player: { id: 'player', armourId: 'light', position: { x: 0, y: 0, z: 0 }, teamId: 'home', pack: 'energy' },
    actors: [{
      id: 'foe', armourId: 'light', teamId: 'enemy', position: { x: 5, y: 0, z: 5 },
      pack: { id: 'veil', active: true },
    }],
  }, createEquipmentMemory());
  assert.equal(enemyOnly.counts.veil, 0);

  const flashes = of(mapped.items, 'flash');
  assert.deepEqual(flashes.map((item) => item.position).sort((a, b) => a.x - b.x), [
    { x: 4, y: 5, z: 6 },
    { x: 7, y: 1, z: 2 },
    { x: 8, y: 1, z: 2 },
  ]);

  for (const item of mapped.items) assert.equal(TEAM.has(item.color), false);
  assert.ok(estimateEquipmentDrawCalls(pickups) === 1);
  assert.ok(mapped.drawCalls <= 20);
  assert.ok(mapped.drawCalls >= 1);
});

test('pooled slots are reused and a reset draws nothing until the next map', () => {
  const memory = createEquipmentMemory();
  const first = mapEquipmentDrawList({
    projectiles: [{ id: 1, itemId: 'blaster', position: { x: 1, y: 2, z: 3 }, velocity: { x: 200, y: 0, z: 0 } }],
  }, memory);
  const slot = first.items[0].slot;
  const second = mapEquipmentDrawList({
    projectiles: [{ id: 1, itemId: 'blaster', position: { x: 1, y: 2, z: 3 }, velocity: { x: 200, y: 0, z: 0 } }],
  }, memory);
  assert.equal(second.items[0].slot, slot);
  const gone = mapEquipmentDrawList({ projectiles: [] }, memory);
  assert.equal(gone.items.length, 0);
  assert.equal(gone.counts.blaster, 0);
  const reused = mapEquipmentDrawList({
    projectiles: [{ id: 2, itemId: 'blaster', position: { x: 4, y: 5, z: 6 }, velocity: { x: 0, y: 1, z: 0 } }],
  }, memory);
  assert.equal(reused.items[0].slot, slot);
  assert.deepEqual(reused.items[0].position, { x: 4, y: 5, z: 6 });

  const busy = createEquipmentMemory();
  const event = {
    type: 'ray_fired', itemId: 'laserRifle', tick: 1,
    origin: { x: 0, y: 1, z: 0 }, end: { x: 0, y: 1, z: 8 },
  };
  const flash = {
    type: 'projectile_detonated', itemId: 'plasma', projectileId: 5,
    position: { x: 2, y: 2, z: 2 },
  };
  const born = mapEquipmentDrawList({
    simTime: 0,
    events: [event, flash],
    projectiles: [{ id: 7, weaponId: 'blaster', position: { x: 1, y: 1, z: 1 }, velocity: { x: 1, y: 0, z: 0 } }],
  }, busy);
  assert.equal(born.counts.rifleBeam, 1);
  assert.equal(born.counts.flash, 1);
  const held = mapEquipmentDrawList({ simTime: 0.24, events: [event, flash] }, busy);
  assert.equal(held.counts.rifleBeam, 1);
  assert.equal(held.counts.flash, 1);
  const aged = mapEquipmentDrawList({ simTime: 0.25, events: [] }, busy);
  assert.equal(aged.counts.rifleBeam, 0);
  const flashStill = mapEquipmentDrawList({ simTime: 0.39, events: [] }, busy);
  assert.equal(flashStill.counts.flash, 1);
  const flashGone = mapEquipmentDrawList({ simTime: 0.4, events: [] }, busy);
  assert.equal(flashGone.counts.flash, 0);

  const again = mapEquipmentDrawList({ simTime: 0.4, events: [flash, flash] }, busy);
  assert.equal(again.counts.flash, 1);
  const doubled = mapEquipmentDrawList({ simTime: 0.5, events: [flash] }, busy);
  assert.equal(doubled.counts.flash, 1);

  resetEquipmentMemory(busy);
  const cleared = mapEquipmentDrawList({
    simTime: 1,
    events: [],
    projectiles: [],
    throwables: [],
    beacons: [],
    pickups: [],
  }, busy);
  assert.equal(cleared.items.length, 0);
  assert.equal(cleared.counts.blaster, 0);
  assert.equal(cleared.counts.rifleBeam, 0);
  assert.equal(cleared.counts.flash, 0);
  const after = mapEquipmentDrawList({
    simTime: 2,
    events: [event],
    projectiles: [{ id: 9, itemId: 'plasma', position: { x: 3, y: 3, z: 3 }, velocity: { x: 0, y: 0, z: 0 } }],
  }, busy);
  assert.equal(after.counts.plasma, 1);
  assert.equal(after.counts.rifleBeam, 1);
  assert.deepEqual(of(after.items, 'plasma')[0].position, { x: 3, y: 3, z: 3 });
});

test('gear readout covers counts, starved lance, finder, veil and the helper', () => {
  const empty = equipmentReadout({ tick: 0 }, {
    armourId: 'light', pack: 'energy', selected: 'disc', energy: 1,
  });
  assert.equal(empty.status, '');
  assert.equal(empty.packLabel, null);
  assert.equal(empty.helper.visible, false);
  assert.equal(empty.grenades > 0, true);

  const lance = equipmentReadout({ tick: 10 }, {
    armourId: 'medium', pack: 'energy', selected: 'drainLance', energy: 0,
    drainBeam: { state: 'starved' }, hand: { handGrenade: 0, mine: 2, beacon: 1 },
  });
  assert.equal(lance.status.includes('Energy empty — release to recharge'), true);
  assert.equal(lance.grenadesZero, true);
  assert.equal(lance.countText, 'G Grenade 0 · F Mine 2 · B Beacon 1');

  const plasma = equipmentReadout({ tick: 0 }, {
    armourId: 'light', pack: 'ammo', selected: 'plasma', energy: 1,
    ammo: { plasma: 50 }, hand: { handGrenade: 5, mine: 3, beacon: 4 },
  });
  assert.equal(plasma.status, 'PLASMA · 50/50');
  assert.equal(plasma.packLabel, 'PACK · AMMO');
  assert.equal(plasma.weaponName, null);

  const finder = equipmentReadout({ tick: 0 }, {
    armourId: 'light', pack: 'energy', selected: 'finder', energy: 0.4,
    finder: { active: true, point: null, range: null },
  });
  assert.equal(finder.status, 'FINDER · NO RETURN');
  assert.equal(finder.weaponName, 'Laser finder');
  const ranged = equipmentReadout({ tick: 0 }, {
    armourId: 'light', pack: 'energy', selected: 'finder', energy: 0.4,
    finder: { active: true, point: { x: 1, y: 1, z: 1 }, range: 312.4 },
  });
  assert.equal(ranged.status, 'FINDER · RANGE 312 m');

  const charging = equipmentReadout({ tick: 30 }, {
    armourId: 'light', pack: 'energy', selected: 'disc', energy: 1,
    throwCharge: { startTick: 0 },
  });
  assert.equal(charging.chargeText.startsWith('CHARGE '), true);
  const locked = equipmentReadout({ tick: 0 }, {
    armourId: 'light', pack: 'energy', selected: 'disc', energy: 1, throwReadyTick: 60,
  });
  assert.equal(locked.throwLock, 'THROW LOCK 0.5 s');

  const ready = equipmentReadout({
    tick: 0,
    helper: {
      phase: 'ready', range: 312.2, predicted: false,
      low: { state: 'clear', text: 'Clear', yaw: 0.2, pitch: -0.1 },
      high: { state: 'out_of_range', text: 'Out of range', yaw: null, pitch: null },
    },
  }, { armourId: 'heavy', pack: 'energy', selected: 'mortar', energy: 1 });
  assert.equal(ready.helper.visible, true);
  assert.equal(ready.helper.low.placed, true);
  assert.equal(ready.helper.high.placed, false);
  assert.equal(ready.helper.rangeText, '312 m');
  assert.equal(ready.status.includes('Clear'), true);
  assert.equal(ready.status.includes('Out of range'), true);
  assert.equal(ready.status.includes('not predicted'), true);
  const lost = equipmentReadout({ tick: 0, helper: { phase: 'lost', text: 'Target lost' } }, {
    selected: 'grenade', armourId: 'light', pack: 'energy',
  });
  assert.equal(lost.status, 'Target lost');
  assert.equal(lost.helper.marks, false);

  const on = equipmentReadout({ tick: 0 }, {
    armourId: 'light', energy: 1, pack: { id: 'veil', active: true, lockoutUntilTick: 0 },
  });
  assert.equal(on.veil.text, 'VEIL · On');
  assert.equal(on.shieldText, 'Veil on');
  const depleted = equipmentReadout({ tick: 10 }, {
    armourId: 'light', energy: 0, pack: { id: 'veil', active: false, lockoutUntilTick: 130 },
  });
  assert.equal(depleted.veil.state, 'Depleted');
  const held = equipmentReadout({ tick: 0 }, {
    armourId: 'light', energy: 0.5, pack: { id: 'veil', active: false, lockoutUntilTick: 60 },
  });
  assert.equal(held.veil.state, 'Locked 0.5 s');

  assert.equal(equipmentNoticeText({ type: 'throw_rejected', item: 'mine', reason: 'none_carried' }), 'Mine: none carried.');
  assert.equal(equipmentNoticeText({ type: 'placement_rejected', item: 'beacon', reason: 'too_steep' }), 'Beacon: surface too steep.');
  assert.equal(equipmentNoticeText({ type: 'laser_finder_rejected', reason: 'energy' }), 'Laser finder: not enough energy.');
  assert.equal(equipmentNoticeText({ type: 'impact' }), '');
});

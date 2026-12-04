/**
 * Snapshot → view-model for the solo exercise.
 * Reads player, game and input. Writes nothing. No DOM and no Three.js.
 * Capability flags are an explicit table. A catalogue row cannot turn one on.
 */
import { HOME_FLAG, ENEMY_FLAG } from '../terrain.js';
import { SUITS, WEAPONS, MEDKIT, THROWABLES } from '../weapons.js';
import { PACKS, SIM_TICKS_PER_SECOND, ammoCapacity, packIdOf } from '../packs.js';
import { handCapacity, heldItem } from '../loadouts.js';
import { energyPercent } from '../resources.js';
import { boundary as BOUNDARY_RULES } from '../levels/relay-valley.js';
import { STATION_REENABLE_HP } from '../world-layout.js';

/** Presentation flags. Station facts stay read-only; the prompt is drawn elsewhere. */
export const CAPABILITIES = Object.freeze({
  exercise: true,
  health: true,
  energy: true,
  arsenal: true,
  pack: true,
  shield: true,
  medkit: true,
  repair: true,
  medical: true,
  online: false,
  roster: false,
  chat: false,
  stations: true,
  match: false,
  voice: false,
  handGrenade: false,
  mine: false,
  beacon: false,
  damageBearing: false,
  loadoutEditor: true,
});

const TOOL_REASONS = new Set(['no_target', 'wrong_target', 'full', 'blocked', 'self', 'dead', 'equipping']);

const OBJECTIVE_TEXT = Object.freeze({
  ready: 'Leave the home pad to start',
  outbound: 'Recover the enemy standard',
  carrier: 'YOU HAVE THE ENEMY FLAG · Return home',
  complete: 'FLAG SECURED · RUN COMPLETE',
  failed: 'SUIT LOST · ATTEMPT FAILED',
});

const DRILL_TEXT = Object.freeze({
  kicker: 'REPAIR DRILL',
  restore: 'RESTORE HOME STATION',
  online: 'STATION ONLINE · CONTINUE TO FULL REPAIR OR RESTART',
  full: 'STATION FULLY REPAIRED',
  release: 'Release to recharge',
});

const ENERGY_REASONS = new Set(['energy', 'no_energy']);

function finite(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function copyVector(vector) {
  if (!vector || typeof vector !== 'object') return null;
  const x = finite(vector.x);
  const y = finite(vector.y);
  const z = finite(vector.z);
  if (x == null || y == null || z == null) return { x, y, z, known: false };
  return { x, y, z, known: true };
}

function copyNumberMap(source) {
  if (!source || typeof source !== 'object') return null;
  const copy = {};
  for (const [key, value] of Object.entries(source)) copy[key] = finite(value);
  return copy;
}

function copyItemState(state) {
  if (!state || typeof state !== 'object') return null;
  const copy = {};
  for (const [id, clock] of Object.entries(state)) {
    if (!clock || typeof clock !== 'object') continue;
    copy[id] = {
      cooldown: finite(clock.cooldown),
      shotIndex: finite(clock.shotIndex),
    };
  }
  return copy;
}

function copyPreset(preset) {
  if (!preset || typeof preset !== 'object') return null;
  return {
    id: preset.id ?? null,
    name: typeof preset.name === 'string' ? preset.name : null,
    armourId: preset.armourId ?? null,
    items: Array.isArray(preset.items) ? preset.items.slice() : [],
    packId: preset.packId ?? preset.pack ?? null,
    revision: finite(preset.revision),
    medkits: finite(preset.medkits),
  };
}

function copyEvents(events) {
  if (!Array.isArray(events)) return [];
  return events.map((event) => ({
    type: event && event.type != null ? event.type : null,
    reason: event && typeof event.reason === 'string' ? event.reason : null,
    itemId: event && event.itemId != null ? event.itemId : null,
    cause: event && typeof event.cause === 'string' ? event.cause : null,
    elapsed: event ? finite(event.elapsed) : null,
    kind: event && event.kind != null ? event.kind : null,
    self: Boolean(event && event.self),
    targetId: event && event.targetId != null ? event.targetId : null,
  }));
}

/** Same count-up text as game.formatTime. Invalid input stays unknown. */
export function formatRunClock(seconds) {
  const value = finite(seconds);
  if (value == null || value < 0) return null;
  const minutes = Math.floor(value / 60);
  const whole = Math.floor(value % 60);
  const tenth = Math.floor((value % 1) * 10);
  return `${String(minutes).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenth}`;
}

/**
 * Explicit flags. `catalog` is accepted and ignored: a row in WEAPONS,
 * or a named future surface, does not enable anything.
 */
export function capabilityFlags(catalog = null) {
  void catalog;
  return { ...CAPABILITIES };
}

/**
 * Plain copy of the fields the view is allowed to read.
 * The returned tree does not alias the live player or game.
 */
export function buildSnapshot(game, player, input = {}) {
  const source = game || {};
  const body = player || {};
  const control = input || {};
  const stations = Array.isArray(source.stations) ? source.stations : [];
  return {
    tick: finite(source.tick),
    simTime: finite(source.simTime),
    mode: typeof source.mode === 'string' ? source.mode : null,
    phase: typeof source.phase === 'string' ? source.phase : null,
    elapsed: finite(source.elapsed),
    hits: finite(source.hits),
    paused: typeof source.paused === 'boolean' ? source.paused : null,
    drillComplete: source.drillComplete === true,
    toolReject: typeof source.toolReject === 'string' ? source.toolReject : '',
    toolPaid: finite(source.toolPaid),
    toolDemand: finite(source.toolDemand),
    lastRejectReason: typeof source.lastRejectReason === 'string' ? source.lastRejectReason : '',
    toolPlan: source.toolPlan && typeof source.toolPlan === 'object' ? {
      weaponId: source.toolPlan.weaponId ?? null,
      kind: source.toolPlan.kind ?? null,
      stationId: source.toolPlan.stationId ?? null,
      actorId: source.toolPlan.actorId ?? null,
    } : null,
    events: copyEvents(source.events),
    stations: stations.map((station) => ({
      id: station && station.id != null ? station.id : null,
      teamId: station && station.teamId != null ? station.teamId : null,
      hp: station ? finite(station.hp) : null,
      maxHp: station ? finite(station.maxHp) : null,
      operational: station ? station.operational === true : null,
      claimantId: station && station.claimantId != null ? station.claimantId : null,
    })),
    player: {
      id: body.id ?? null,
      hp: finite(body.hp),
      maxHp: finite(body.maxHp),
      alive: typeof body.alive === 'boolean' ? body.alive : null,
      energy: finite(body.energy),
      armourId: typeof body.armourId === 'string' ? body.armourId : null,
      grounded: typeof body.grounded === 'boolean' ? body.grounded : null,
      jetting: typeof body.jetting === 'boolean' ? body.jetting : null,
      position: copyVector(body.position),
      velocity: copyVector(body.velocity),
      // Toggle packs such as Veil are live objects; the view keeps only the id.
      pack: typeof body.pack === 'string' ? body.pack : (body.pack && typeof body.pack.id === 'string' ? body.pack.id : null),
      shieldActive: typeof body.shieldActive === 'boolean' ? body.shieldActive : null,
      shieldLockout: finite(body.shieldLockout),
      shieldDepleted: typeof body.shieldDepleted === 'boolean' ? body.shieldDepleted : null,
      medkits: finite(body.medkits),
      medkit: body.medkit && typeof body.medkit === 'object' ? {
        delivered: finite(body.medkit.delivered),
        elapsed: finite(body.medkit.elapsed),
      } : null,
      slots: Array.isArray(body.slots) ? body.slots.slice() : null,
      selected: body.selected ?? null,
      selectedIndex: finite(body.selectedIndex),
      ammo: copyNumberMap(body.ammo),
      itemState: copyItemState(body.itemState),
      equipDelay: finite(body.equipDelay),
      pendingPreset: copyPreset(body.pendingPreset),
    },
    input: {
      jet: typeof control.jet === 'boolean' ? control.jet : null,
      ski: typeof control.ski === 'boolean' ? control.ski : null,
      fire: typeof control.fire === 'boolean' ? control.fire : null,
      forward: finite(control.forward),
      right: finite(control.right),
    },
    catalog: null,
  };
}

function healthView(player) {
  const hp = finite(player.hp);
  const maxHp = finite(player.maxHp);
  const alive = typeof player.alive === 'boolean' ? player.alive : null;
  // A positive fraction is alive on the meter even when it is below 1.
  let dead = null;
  if (hp != null && hp > 0) dead = false;
  else if (hp == null && alive == null) dead = null;
  else if (alive != null) dead = alive === false;
  else if (hp != null) dead = hp <= 0;
  const fraction = hp != null && maxHp != null && maxHp > 0 ? hp / maxHp : null;
  let label = null;
  if (hp != null && maxHp != null) {
    const current = hp > 0 && hp < 1 ? String(hp) : String(Math.round(hp));
    label = `${current} / ${Math.round(maxHp)}`;
  }
  return {
    known: hp != null,
    maxKnown: maxHp != null,
    hp,
    maxHp,
    displayHp: hp,
    label,
    dead,
    fraction,
    critical: fraction == null ? null : fraction <= 0.25,
  };
}

function energyView(player) {
  const raw = finite(player.energy);
  const fraction = raw == null ? null : Math.max(0, Math.min(1, raw));
  return {
    known: raw != null,
    fraction,
    percent: fraction == null ? null : energyPercent(fraction),
    low: fraction == null ? null : fraction <= 0.15,
  };
}

/**
 * Same words as the speed readout. Jets follow a held key with energy left,
 * which is the live HUD rule. Ground contact is the simulation flag.
 */
export function motionLabel(player, input = {}) {
  const energy = player && Number.isFinite(player.energy) ? player.energy : 0;
  if (input.jet && energy > 0) return 'JETS ACTIVE';
  if (!player || !player.grounded) return 'AIRBORNE';
  if (input.ski) return 'SKIING';
  return 'ON FOOT';
}

function movementView(player, input) {
  const velocity = player.velocity;
  const speed = velocity && velocity.known ? Math.hypot(velocity.x, velocity.y, velocity.z) * 3.6 : null;
  const grounded = typeof player.grounded === 'boolean' ? player.grounded : null;
  // Thrust is the simulation flag. A held jet key is not thrust.
  const jetting = typeof player.jetting === 'boolean' ? player.jetting : null;
  return {
    speedKmh: speed,
    grounded,
    airborne: grounded == null ? null : !grounded,
    ski: input.ski,
    jetInput: input.jet,
    jetting,
    thrust: jetting,
  };
}

function rejectionFor(itemId, selected, snapshot) {
  if (!selected) return null;
  if (snapshot.toolReject) return snapshot.toolReject;
  const events = snapshot.events || [];
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const event = events[i];
    if (event.type === 'shot_rejected' && event.itemId === itemId && event.reason) return event.reason;
  }
  if (TOOL_REASONS.has(snapshot.lastRejectReason)) return snapshot.lastRejectReason;
  return null;
}

function describeItem(id, index, player, snapshot) {
  const weapon = WEAPONS[id] || null;
  const selected = player.selected === id;
  const clock = player.itemState && player.itemState[id];
  const cooldown = clock ? clock.cooldown : null;
  const equipDelay = player.equipDelay;
  const tool = Boolean(weapon && weapon.kind === 'tool');
  let resource;
  if (!weapon) {
    resource = { kind: null, id: null, count: null, supported: false, energyFunded: false, paidThisTick: false, rejectionReason: null, target: null };
  } else if (tool) {
    const funded = player.energy != null && player.energy > 0 && (weapon.energyPerSecond || 0) > 0;
    const paying = selected && snapshot.toolPlan && snapshot.toolPlan.weaponId === id && (snapshot.toolPaid || 0) > 0;
    const rejectionReason = rejectionFor(id, selected, snapshot);
    const target = selected && snapshot.toolPlan && snapshot.toolPlan.weaponId === id
      ? 'valid'
      : (selected && rejectionReason ? 'invalid' : null);
    resource = {
      kind: 'energy',
      id: null,
      count: null,
      funding: 'energy',
      supported: true,
      energyFunded: funded,
      paidThisTick: Boolean(paying),
      rejectionReason,
      target,
    };
  } else {
    const ammo = player.ammo && weapon.resource ? player.ammo[weapon.resource] : null;
    const count = ammo == null ? null : ammo;
    resource = {
      kind: weapon.resource ? 'ammo' : null,
      id: weapon.resource || null,
      count,
      supported: true,
      energyFunded: false,
      paidThisTick: false,
      rejectionReason: null,
      target: null,
      empty: count == null ? null : count <= 0,
    };
  }
  let ready = null;
  if (tool) {
    if (resource.target === 'valid' && resource.energyFunded) ready = true;
    else if (resource.target === 'invalid') ready = false;
  } else if (cooldown != null && equipDelay != null && resource.count != null) {
    ready = cooldown <= 0 && equipDelay <= 0 && resource.count > 0;
  }
  return {
    slot: index + 1,
    index,
    id,
    name: weapon ? weapon.name : (heldItem(id) ? heldItem(id).name : null),
    kind: tool ? 'tool' : (weapon ? 'weapon' : null),
    selected,
    cooldown,
    equipDelay: selected && equipDelay != null ? equipDelay : 0,
    ready,
    resource,
  };
}

/** One line, and only while a funded repair beam is held on a valid target with an empty pool. */
function releaseLine(player, snapshot, selected) {
  if (!selected || selected.id !== 'repair') return null;
  if (!snapshot.input || snapshot.input.fire !== true) return null;
  const reason = selected.resource && selected.resource.rejectionReason;
  if (reason && TOOL_REASONS.has(reason)) return null;
  const empty = player.energy != null && player.energy <= 1e-9;
  const aimed = Boolean(snapshot.toolPlan && snapshot.toolPlan.weaponId === 'repair');
  if (ENERGY_REASONS.has(reason) || (empty && aimed && !reason)) return DRILL_TEXT.release;
  return null;
}

function equipmentView(player, snapshot) {
  const source = Array.isArray(player.slots) ? player.slots : [];
  const slots = [];
  for (let index = 0; index < source.length; index += 1) {
    const id = source[index];
    if (id == null || id === '') continue;
    slots.push(describeItem(id, index, player, snapshot));
  }
  const selected = slots.find((slot) => slot.selected) || null;
  const packId = player.pack;
  const packRecord = packId ? PACKS[packId] : null;
  const shieldEquipped = packId === 'shield';
  return {
    slots,
    selected,
    rechargeText: releaseLine(player, snapshot, selected),
    pack: {
      id: packId,
      name: packRecord ? packRecord.displayName : null,
      passive: packId == null ? null : packId === 'energy',
      active: shieldEquipped ? player.shieldActive === true : false,
    },
    shield: {
      equipped: shieldEquipped,
      active: player.shieldActive === true,
      lockout: player.shieldLockout,
      depleted: player.shieldDepleted === true,
    },
    medkit: {
      count: finite(player.medkits),
      known: finite(player.medkits) != null,
      healing: Boolean(player.medkit),
      delivered: player.medkit ? player.medkit.delivered : null,
      elapsed: player.medkit ? player.medkit.elapsed : null,
      duration: player.medkit ? MEDKIT.duration : null,
      amount: player.medkit ? MEDKIT.heal : null,
    },
  };
}

function marker(player, role) {
  const point = role === 'home' ? HOME_FLAG : ENEMY_FLAG;
  const position = player.position;
  const distance = position && position.known
    ? Math.hypot(point.x - position.x, point.z - position.z)
    : null;
  return {
    role,
    label: role === 'home' ? 'HOME' : 'STANDARD',
    point: { x: point.x, z: point.z },
    horizontalMetres: distance,
  };
}

/** One restart action. The elapsed string matches the run clock. */
function exerciseResult(key, title, elapsed, cause) {
  return {
    key,
    title,
    elapsed,
    time: formatRunClock(elapsed),
    cause,
    actions: [{ id: 'restart', label: 'Restart' }],
  };
}

function homeStation(snapshot) {
  const stations = snapshot && Array.isArray(snapshot.stations) ? snapshot.stations : [];
  return stations.find((station) => station && station.id === 'home') || null;
}

/** Real station numbers. Operational is the latch, never inferred from HP. */
export function drillStationRecord(snapshot) {
  if (!snapshot || snapshot.mode !== 'repair-drill') return null;
  const home = homeStation(snapshot);
  if (!home) return null;
  const hp = home.hp;
  const maxHp = home.maxHp;
  const operational = home.operational === true;
  const threshold = STATION_REENABLE_HP;
  const fraction = hp != null && maxHp != null && maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
  const tick = maxHp != null && maxHp > 0 ? threshold / maxHp : null;
  const hpText = shownStationHp(hp, maxHp, operational);
  const maxText = maxHp == null ? '—' : String(maxHp);
  const shown = hpText == null ? '—' : String(hpText);
  return {
    id: 'home',
    hp,
    maxHp,
    operational,
    threshold,
    text: `Station ${shown} / ${maxText} · Online at ${threshold}`,
    compactText: `${shown} / ${maxText} · online ${threshold}`,
    fraction,
    tick,
  };
}

/**
 * Whole hit points for the station line. Floor, so a value under the
 * reactivation threshold never prints as that threshold. A full station
 * prints its maximum, not the floor of a fraction just under it.
 */
function shownStationHp(hp, maxHp, operational) {
  if (hp == null) return null;
  if (maxHp != null && hp >= maxHp - 1e-6) return maxHp;
  let shown = Math.floor(hp);
  if (shown < 0) shown = 0;
  if (operational !== true && shown >= STATION_REENABLE_HP) shown = STATION_REENABLE_HP - 1;
  return shown;
}

function drillObjective(snapshot, view) {
  const home = homeStation(snapshot);
  const hp = home ? home.hp : null;
  const maxHp = home ? home.maxHp : null;
  const full = hp != null && maxHp != null && hp >= maxHp - 1e-6;
  const online = snapshot.drillComplete === true || (home != null && home.operational === true);
  view.kicker = DRILL_TEXT.kicker;
  view.carrier = false;
  view.carrierInstruction = null;
  view.marker = null;
  view.elapsed = null;
  view.clock = null;
  view.hits = null;
  view.result = null;
  if (full) {
    view.instructionKey = 'drill.full';
    view.instruction = DRILL_TEXT.full;
  } else if (online) {
    view.instructionKey = 'drill.online';
    view.instruction = DRILL_TEXT.online;
  } else {
    view.instructionKey = 'drill.restore';
    view.instruction = DRILL_TEXT.restore;
  }
  return view;
}

function objectiveView(snapshot) {
  const player = snapshot.player;
  const mode = snapshot.mode;
  const phase = snapshot.phase;
  const exercise = mode == null || mode === 'exercise';
  const elapsed = exercise ? snapshot.elapsed : null;
  const view = {
    mode,
    phase,
    kicker: exercise ? 'FIELD EXERCISE' : null,
    carrier: false,
    carrierInstruction: null,
    instructionKey: null,
    instruction: null,
    marker: null,
    elapsed,
    clock: formatRunClock(elapsed),
    hits: snapshot.hits,
    result: null,
  };
  if (mode === 'repair-drill') return drillObjective(snapshot, view);
  // Any other non-exercise mode does not inherit the flag instruction.
  if (!exercise) return view;
  const dead = player.alive === false || phase === 'failed';
  if (dead) {
    const death = [...snapshot.events].reverse().find((event) => event.type === 'player_died');
    view.result = exerciseResult('exercise.failed', OBJECTIVE_TEXT.failed, snapshot.elapsed, death ? death.cause : null);
    return view;
  }
  if (phase === 'complete') {
    view.instructionKey = 'exercise.complete';
    view.instruction = OBJECTIVE_TEXT.complete;
    view.result = exerciseResult('exercise.complete', OBJECTIVE_TEXT.complete, snapshot.elapsed, null);
    return view;
  }
  if (phase === 'carrying') {
    view.carrier = true;
    view.instructionKey = 'flag.local_carrier';
    view.instruction = OBJECTIVE_TEXT.carrier;
    view.carrierInstruction = OBJECTIVE_TEXT.carrier;
    view.marker = marker(player, 'home');
    return view;
  }
  if (phase === 'outbound') {
    view.instructionKey = 'exercise.outbound';
    view.instruction = OBJECTIVE_TEXT.outbound;
    view.marker = marker(player, 'enemy');
    return view;
  }
  if (phase === 'ready') {
    view.instructionKey = 'exercise.ready';
    view.instruction = OBJECTIVE_TEXT.ready;
    view.marker = marker(player, 'enemy');
  }
  return view;
}

/** Pure view-model. Does not read or write the live simulation. */
export function adaptSnapshot(snapshot) {
  const source = snapshot || {};
  const player = source.player || {};
  const input = source.input || {};
  const suit = player.armourId ? SUITS[player.armourId] : null;
  const flags = capabilityFlags(source.catalog);
  return {
    session: {
      tick: source.tick ?? null,
      simTime: source.simTime ?? null,
      mode: source.mode ?? null,
      phase: source.phase ?? null,
      paused: source.paused ?? null,
    },
    capabilities: flags,
    health: flags.health ? healthView(player) : { known: false, maxKnown: false, hp: null, maxHp: null, displayHp: null, label: null, dead: null, fraction: null, critical: null },
    energy: flags.energy ? energyView(player) : { known: false, fraction: null, percent: null, low: null },
    movement: movementView(player, input),
    suit: {
      id: player.armourId,
      name: suit ? suit.name : null,
    },
    equipment: equipmentView(player, source),
    loadout: {
      queued: player.pendingPreset || null,
      editor: flags.loadoutEditor,
    },
    objective: flags.exercise ? objectiveView(source) : {
      mode: source.mode ?? null,
      phase: source.phase ?? null,
      carrier: false,
      carrierInstruction: null,
      instructionKey: null,
      instruction: null,
      marker: null,
      elapsed: null,
      clock: null,
      hits: null,
      result: null,
    },
    stations: {
      presented: flags.stations,
      drillComplete: source.drillComplete === true,
      facts: Array.isArray(source.stations) ? source.stations.map((station) => ({ ...station })) : [],
      drill: drillStationRecord(source),
    },
    online: { enabled: flags.online, connection: null },
    roster: flags.roster ? [] : null,
    chat: flags.chat ? [] : null,
  };
}

function carriedCount(body, key) {
  if (body?.hand && Number.isFinite(body.hand[key])) return body.hand[key];
  const pools = handCapacity(body?.armourId || 'light', packIdOf(body || {}));
  return pools[key] || 0;
}

function helperMark(slot, label) {
  if (!slot) return null;
  const placed = Number.isFinite(slot.yaw) && Number.isFinite(slot.pitch);
  return {
    label,
    state: slot.state || '',
    text: slot.text || '',
    yaw: placed ? slot.yaw : null,
    pitch: placed ? slot.pitch : null,
    placed,
  };
}

function helperReadout(source, body) {
  const hidden = {
    visible: false, marks: false, text: '', statusText: '',
    low: null, high: null, rangeText: '', predicted: true,
  };
  const selected = body?.selected;
  if (selected !== 'grenade' && selected !== 'mortar') return hidden;
  const helper = source?.helper;
  if (!helper || (helper.phase !== 'ready' && helper.phase !== 'lost')) return hidden;
  if (helper.phase === 'lost') {
    return {
      visible: true, marks: false, text: 'Target lost', statusText: 'Target lost',
      low: null, high: null, rangeText: '', predicted: true,
    };
  }
  const low = helperMark(helper.low, 'LOW');
  const high = helperMark(helper.high, 'HIGH');
  const rangeText = Number.isFinite(helper.range) ? `${Math.round(helper.range)} m` : '';
  const note = helper.predicted === false ? ' · not predicted' : '';
  const statusText = `LOW ${low?.text || ''} · HIGH ${high?.text || ''}${rangeText ? ` · ${rangeText}` : ''}${note}`;
  return {
    visible: true,
    marks: Boolean(low?.placed || high?.placed),
    text: statusText,
    statusText,
    low,
    high,
    rangeText,
    predicted: helper.predicted !== false,
  };
}

function selectedStatus(body) {
  const id = body?.selected;
  const energy = Number.isFinite(body?.energy) ? body.energy : 0;
  if (id === 'blaster') {
    const shots = Math.floor(energy / 0.08);
    return `BLASTER · 8%/shot · ${shots} shots`;
  }
  if (id === 'plasma') {
    const cap = ammoCapacity('plasma', body.armourId || 'light', packIdOf(body));
    const ammo = Number.isFinite(body.ammo?.plasma) ? body.ammo.plasma : 0;
    return `PLASMA · ${ammo}/${cap}`;
  }
  if (id === 'laserRifle') {
    if (energy < 0.2) return 'LASER RIFLE · needs 20%';
    const hp = Math.round(75 * Math.min(energy, 0.6) / 0.6);
    return `LASER RIFLE · ${hp} HP`;
  }
  if (id === 'drainLance') {
    const beam = body.drainBeam;
    if (beam?.state === 'starved') return 'DRAIN LANCE · Energy empty — release to recharge';
    if (beam?.state === 'active') return 'DRAIN LANCE · Draining';
    return 'DRAIN LANCE · No target';
  }
  if (id === 'finder') {
    const finder = body.finder;
    if (finder?.active && (finder.needsRelease || energy < 0.05)) return 'FINDER · Energy empty — release';
    if (finder?.active && finder.point == null) return 'FINDER · NO RETURN';
    if (finder?.active && Number.isFinite(finder.range)) return `FINDER · RANGE ${Math.round(finder.range)} m`;
    if (finder?.active) return 'FINDER · NO RETURN';
    return 'FINDER';
  }
  return '';
}

function veilReadout(body, tick) {
  if (packIdOf(body || {}) !== 'veil') return { shown: false, text: '', state: '' };
  const pack = body?.pack;
  if (!pack || typeof pack !== 'object') return { shown: true, text: 'VEIL · Off', state: 'Off' };
  const energy = Number.isFinite(body.energy) ? body.energy : 0;
  const locked = (pack.lockoutUntilTick || 0) > tick;
  let state = 'Off';
  if (pack.active === true) state = 'On';
  else if (locked && energy < 0.05) state = 'Depleted';
  else if (locked) {
    const remain = (pack.lockoutUntilTick - tick) / SIM_TICKS_PER_SECOND;
    state = `Locked ${remain.toFixed(1)} s`;
  }
  return { shown: true, text: `VEIL · ${state}`, state };
}

/**
 * Additive gear readout. Does not replace the snapshot.
 * Plasma ammo stays on the existing weapon line. This adds the plan's status.
 * Pack label overrides are only for Ammo and Veil, where the old line would lie.
 */
export function equipmentReadout(game, player) {
  const body = player || {};
  const source = game || {};
  const tick = Number.isFinite(source.tick) ? source.tick : 0;
  const grenades = carriedCount(body, 'handGrenade');
  const mines = carriedCount(body, 'mine');
  const beacons = carriedCount(body, 'beacon');
  const helper = helperReadout(source, body);
  const itemStatus = selectedStatus(body);
  const veil = veilReadout(body, tick);
  const pack = packIdOf(body);
  let chargeText = '';
  if (body.throwCharge) {
    const cap = THROWABLES.handGrenade.chargeTicks;
    const start = Number.isFinite(body.throwCharge.startTick) ? body.throwCharge.startTick : tick;
    const k = Math.min(cap, Math.max(0, tick - start));
    const strength = THROWABLES.handGrenade.strengthMin
      + (THROWABLES.handGrenade.strengthMax - THROWABLES.handGrenade.strengthMin) * (k / cap);
    chargeText = `CHARGE ${Math.round(strength * 100)}%`;
  }
  let throwLock = '';
  if (!body.throwCharge && Number.isFinite(body.throwReadyTick) && tick < body.throwReadyTick) {
    const remain = (body.throwReadyTick - tick) / SIM_TICKS_PER_SECOND;
    throwLock = `THROW LOCK ${remain.toFixed(1)} s`;
  }
  const finder = body.selected === 'finder';
  let packLabel = null;
  let shieldText = null;
  if (pack === 'ammo') {
    packLabel = 'PACK · AMMO';
    shieldText = 'Ammo pack';
  } else if (pack === 'veil') {
    packLabel = 'PACK · VEIL';
    shieldText = veil.state === 'On' ? 'Veil on' : veil.state === 'Off' ? 'Veil off' : veil.state;
  }
  return {
    grenades,
    mines,
    beacons,
    grenadesZero: grenades === 0,
    minesZero: mines === 0,
    beaconsZero: beacons === 0,
    countText: `G Grenade ${grenades} · F Mine ${mines} · B Beacon ${beacons}`,
    status: helper.visible ? helper.statusText : itemStatus,
    veil,
    chargeText,
    throwLock,
    weaponName: finder ? 'Laser finder' : null,
    ammoText: finder ? '—' : null,
    packLabel,
    shieldText,
    helper,
  };
}

/**
 * Out-of-bounds countdown row. Visible for the whole time the player is outside
 * the mission area or the refill timer is below full, until the attempt ends.
 */
export function boundaryView(game, countdownSeconds = BOUNDARY_RULES.countdownSeconds) {
  const source = game || {};
  const time = Number.isFinite(source.boundaryTime) ? source.boundaryTime : countdownSeconds;
  const ended = source.phase === 'failed' || source.phase === 'complete';
  const visible = !ended && (source.outsideMission === true || time < countdownSeconds);
  return {
    visible,
    outside: source.outsideMission === true,
    seconds: Math.max(0, time),
    text: 'Return to the mission area',
    timeText: Math.max(0, time).toFixed(1),
  };
}

/** Build a snapshot from the live objects and adapt it. Does not mutate them. */
export function adaptState(game, player, input = {}) {
  const view = adaptSnapshot(buildSnapshot(game, player, input));
  view.gear = equipmentReadout(game, player);
  view.boundary = boundaryView(game);
  return view;
}

import * as THREE from './vendor/three.module.js';
import { presentation } from './levels/relay-valley.js';

/** Presentation only. These values never feed terrain contact or movement rules. */
export const WORLD_ART = Object.freeze({
  sky: '#d8b49d',
  skyHigh: '#a49bb3',
  skyHorizon: '#ebc6a0',
  terrainLow: '#777087',
  terrainHigh: '#b3a3ad',
  terrainRock: '#69677b',
  ceramic: '#c6beb0',
  graphite: '#474653',
  copper: '#98694f',
  occupation: '#d7a16b',
  home: 0x80e8e6,
  enemy: 0xffbc72,
});

function addSky(scene, radius) {
  const geometry = new THREE.SphereGeometry(radius, 32, 16);
  const positions = geometry.attributes.position;
  const colours = new Float32Array(positions.count * 3);
  const horizon = new THREE.Color(WORLD_ART.skyHorizon);
  const high = new THREE.Color(WORLD_ART.skyHigh);
  const below = new THREE.Color(WORLD_ART.terrainRock);
  const colour = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i) / radius;
    colour.copy(horizon).lerp(y > 0 ? high : below, Math.min(1, Math.abs(y) * (y > 0 ? 1.4 : 2)));
    colour.toArray(colours, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const sky = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false,
  }));
  sky.name = 'Atmosphere / non-solid sky dome';
  sky.userData.role = 'sky';
  sky.renderOrder = -1000;
  scene.add(sky);
  return sky;
}

/**
 * Placeholder ridge outside the terrain square. The inner ring sits on the
 * perimeter samples so the seam has no gap and no interior overlap.
 * Later rings step outward along the radial and rise, then fall away.
 */
function addPlaceholderRidge(scene, worldSize, heightAt) {
  const half = worldSize / 2;
  const step = 32;
  const distances = [0, 40, 120, 240, 420, 680];
  const lifts = [0, 8, 28, 70, 90, 50];
  const perimeter = [];
  const pushEdge = (x0, z0, x1, z1) => {
    const count = Math.round(Math.hypot(x1 - x0, z1 - z0) / step);
    for (let i = 0; i < count; i++) {
      const t = i / count;
      perimeter.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t });
    }
  };
  pushEdge(half, -half, half, half);
  pushEdge(half, half, -half, half);
  pushEdge(-half, half, -half, -half);
  pushEdge(-half, -half, half, -half);
  const rings = distances.length;
  const positions = new Float32Array(perimeter.length * rings * 3);
  for (let i = 0; i < perimeter.length; i++) {
    const point = perimeter[i];
    const radial = Math.hypot(point.x, point.z) || 1;
    const rx = point.x / radial;
    const rz = point.z / radial;
    const edgeY = heightAt(point.x, point.z);
    for (let ring = 0; ring < rings; ring++) {
      const offset = (i * rings + ring) * 3;
      positions[offset] = point.x + rx * distances[ring];
      positions[offset + 1] = edgeY + lifts[ring];
      positions[offset + 2] = point.z + rz * distances[ring];
    }
  }
  const indices = [];
  const pushUp = (a, b, c) => {
    const ax = positions[a * 3];
    const ay = positions[a * 3 + 1];
    const az = positions[a * 3 + 2];
    const bx = positions[b * 3] - ax;
    const by = positions[b * 3 + 1] - ay;
    const bz = positions[b * 3 + 2] - az;
    const cx = positions[c * 3] - ax;
    const cy = positions[c * 3 + 1] - ay;
    const cz = positions[c * 3 + 2] - az;
    const ny = bz * cx - bx * cz;
    if (ny >= 0) indices.push(a, b, c);
    else indices.push(a, c, b);
  };
  for (let i = 0; i < perimeter.length; i++) {
    const next = (i + 1) % perimeter.length;
    for (let ring = 0; ring < rings - 1; ring++) {
      const a = i * rings + ring;
      const b = next * rings + ring;
      const c = i * rings + ring + 1;
      const d = next * rings + ring + 1;
      pushUp(a, b, c);
      pushUp(b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const ridge = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color: WORLD_ART.terrainRock, roughness: 1,
  }));
  ridge.name = 'Placeholder ridge / outside the terrain square';
  ridge.userData.role = 'placeholder-ridge';
  scene.add(ridge);
}

function taperedPier() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -85, 0, -60, 85, 0, -60, 85, 0, 60, -85, 0, 60,
    -46, 190, -44, 46, 190, -44, 46, 190, 44, -46, 190, 44,
  ], 3));
  geometry.setIndex([
    0, 5, 1, 0, 4, 5, 1, 6, 2, 1, 5, 6,
    2, 7, 3, 2, 6, 7, 3, 4, 0, 3, 7, 4,
    4, 6, 5, 4, 7, 6, 3, 1, 2, 3, 0, 1,
  ]);
  const flat = geometry.toNonIndexed();
  geometry.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** A remote working relay, inspired by plate 01. It has no gameplay collisions. */
function addRelay(scene, worldSize, heightAt) {
  const relay = new THREE.Group();
  relay.name = 'Quiet Works / remote relay landmark';
  relay.userData.role = 'solid-scenery';
  // rotation.y = +PI/2 sends local +z toward world -x, so the near face
  // (local z about +95) sits 95 m closer to the map than the group origin.
  // half+420 keeps that face outside the terrain square. The group sits
  // above the placeholder ridge rather than in the edge slope.
  const half = worldSize / 2;
  relay.position.set(half + 420, heightAt(half, 0) + 140, 0);
  relay.rotation.y = Math.PI / 2;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const ceramic = new THREE.MeshStandardMaterial({ color: WORLD_ART.ceramic, roughness: .78, metalness: .1 });
  const graphite = new THREE.MeshStandardMaterial({ color: WORLD_ART.graphite, roughness: .7, metalness: .3 });
  const copper = new THREE.MeshStandardMaterial({ color: WORLD_ART.copper, roughness: .85, metalness: .12 });
  const lit = new THREE.MeshBasicMaterial({ color: WORLD_ART.occupation });
  const block = (name, size, position, material = ceramic) => {
    const mesh = new THREE.Mesh(box, material);
    mesh.name = name;
    mesh.scale.set(...size);
    mesh.position.set(...position);
    relay.add(mesh);
    return mesh;
  };

  block('Excavated foundation', [1100, 70, 190], [0, -5, 0], graphite);
  block('Transfer gallery / primary span', [1040, 54, 138], [0, 238, 0]);
  block('Continuous roof cap', [1060, 8, 144], [0, 269, 0]);
  const pierGeometry = taperedPier();
  for (const x of [-350, 350]) {
    const pier = new THREE.Mesh(pierGeometry, ceramic);
    pier.name = `Tapered support ${x < 0 ? 'north' : 'south'}`;
    pier.position.set(x, 30, 0);
    relay.add(pier);
    block('Support footing', [200, 12, 158], [x, 36, 0]);
    for (const offset of [-12, 12]) {
      const mark = block('Provisional household stripe', [12, 40, 2], [x + offset, 132, -52], copper);
      mark.rotation.z = -.2;
    }
  }

  // Recessed warm galleries are horizontal occupied spaces, distinct from the
  // cyan/amber objective beams in the playable valley.
  for (const side of [-1, 1]) {
    block('Recessed occupied gallery', [930, 13, 2], [0, 235, side * 70], graphite);
    block('Occupied gallery light', [918, 3.5, 2], [0, 235, side * 71.2], lit);
    for (let i = 0; i < 18; i++) {
      block('Gallery structural division', [4, 13, 3], [-442 + i * 52, 235, side * 72]);
    }
  }
  const tankGeometry = new THREE.CylinderGeometry(57, 57, 66, 24);
  const tankRim = new THREE.CylinderGeometry(59, 59, 4, 24);
  for (const x of [-270, 0, 270]) {
    const tank = new THREE.Mesh(tankGeometry, ceramic);
    tank.name = 'Reservoir vessel';
    tank.position.set(x, 306, 0);
    relay.add(tank);
    const rim = new THREE.Mesh(tankRim, graphite);
    rim.name = 'Reservoir service rim';
    rim.position.set(x, 337, 0);
    relay.add(rim);
  }
  const pipeGeometry = new THREE.CylinderGeometry(10, 10, 940, 12);
  for (const z of [-30, 30]) {
    const pipe = new THREE.Mesh(pipeGeometry, graphite);
    pipe.name = 'Protected transfer conduit';
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, 194, z);
    relay.add(pipe);
  }
  scene.add(relay);
}

export function addWorldArt(scene, { worldSize, heightAt }) {
  scene.background = new THREE.Color(presentation.haze.color);
  scene.fog = new THREE.Fog(presentation.haze.color, presentation.haze.near, presentation.haze.far);
  const hemisphere = new THREE.HemisphereLight(presentation.fill.sky, presentation.fill.ground, presentation.fill.intensity);
  hemisphere.name = 'Warm sky / cool mineral fill';
  const sun = new THREE.DirectionalLight(presentation.sun.color, presentation.sun.intensity);
  sun.name = 'Low warm frontier sun';
  sun.position.set(presentation.sun.position.x, presentation.sun.position.y, presentation.sun.position.z);
  scene.add(hemisphere, sun);
  const sky = addSky(scene, presentation.backdrop.skyRadius);
  addPlaceholderRidge(scene, worldSize, heightAt);
  addRelay(scene, worldSize, heightAt);
  return { sky };
}

/** Original first-person shell study; does not alter weapon simulation. */
export function createLauncher(accent = WORLD_ART.home) {
  const group = new THREE.Group();
  group.name = 'Ceramic shell / wrist launcher';
  const graphite = new THREE.MeshStandardMaterial({ color: '#383743', roughness: .65, metalness: .28 });
  const ceramic = new THREE.MeshStandardMaterial({ color: WORLD_ART.ceramic, roughness: .6, metalness: .12 });
  const copper = new THREE.MeshStandardMaterial({ color: WORLD_ART.copper, roughness: .7, metalness: .15 });
  const illuminated = new THREE.MeshBasicMaterial({ color: accent });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const part = (name, size, position, material) => {
    const mesh = new THREE.Mesh(box, material);
    mesh.name = name;
    mesh.scale.set(...size);
    mesh.position.set(...position);
    group.add(mesh);
    return mesh;
  };
  part('Protected launcher core', [.15, .13, .38], [0, 0, 0], graphite);
  for (const side of [-1, 1]) {
    const shell = part('Replaceable ceramic shell', [.045, .13, .29], [side * .087, .015, .025], ceramic);
    shell.rotation.z = side * -.12;
  }
  part('Upper sensor spine', [.13, .04, .27], [0, .085, .02], ceramic);
  part('Recessed ready indicator', [.012, .012, .12], [0, .11, .005], illuminated);
  part('Wrist interface', [.17, .115, .17], [0, -.09, .11], graphite);
  part('Household colour field', [.04, .006, .085], [.035, .109, .085], copper);
  const muzzle = new THREE.Mesh(new THREE.TorusGeometry(.048, .009, 6, 18), illuminated);
  muzzle.name = 'Contained muzzle aperture';
  muzzle.position.z = -.194;
  group.add(muzzle);
  return group;
}

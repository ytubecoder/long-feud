import * as THREE from './vendor/three.module.js';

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

const seeded = n => {
  const value = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return value - Math.floor(value);
};

function addSky(scene) {
  const geometry = new THREE.SphereGeometry(3800, 32, 16);
  const positions = geometry.attributes.position;
  const colours = new Float32Array(positions.count * 3);
  const horizon = new THREE.Color(WORLD_ART.skyHorizon);
  const high = new THREE.Color(WORLD_ART.skyHigh);
  const below = new THREE.Color(WORLD_ART.terrainRock);
  const colour = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i) / 3800;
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
}

/** Exterior ground begins at the existing boundary; no playable terrain is replaced. */
function addExteriorGround(scene, worldSize, heightAt) {
  const half = worldSize / 2;
  const outer = 3000;
  const floor = -40;
  const group = new THREE.Group();
  group.name = 'Exterior ground / beyond movement bounds';
  group.userData.role = 'exterior-ground';
  const material = new THREE.MeshStandardMaterial({ color: '#8a7f91', roughness: 1 });
  const rectangle = (width, depth, x, z, name) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
    mesh.name = name;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, floor, z);
    group.add(mesh);
  };
  rectangle(outer - half, worldSize, (outer + half) / 2, 0, 'East mineral plain');
  rectangle(outer - half, worldSize, -(outer + half) / 2, 0, 'West mineral plain');
  rectangle(outer * 2, outer - half, 0, (outer + half) / 2, 'South mineral plain');
  rectangle(outer * 2, outer - half, 0, -(outer + half) / 2, 'North mineral plain');

  // A vertical skirt joins the exact heightfield edge to the exterior plain. It
  // stays on the boundary, beyond the controller's inset horizontal limit.
  const positions = [], indices = [];
  const samples = worldSize / 4;
  for (let side = 0; side < 4; side++) {
    const start = positions.length / 3;
    for (let i = 0; i <= samples; i++) {
      const value = -half + worldSize * i / samples;
      const x = side === 0 ? half : side === 1 ? -half : value;
      const z = side === 2 ? half : side === 3 ? -half : value;
      positions.push(x, heightAt(x, z), z, x, floor, z);
      if (i < samples) {
        const a = start + i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  const skirtGeometry = new THREE.BufferGeometry();
  skirtGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  skirtGeometry.setIndex(indices);
  skirtGeometry.computeVertexNormals();
  const skirt = new THREE.Mesh(skirtGeometry, new THREE.MeshStandardMaterial({
    color: WORLD_ART.terrainRock, roughness: 1, side: THREE.DoubleSide,
  }));
  skirt.name = 'Heightfield boundary skirt';
  skirt.userData.role = 'edge-skirt';
  group.add(skirt);
  scene.add(group);
}

function addMountains(scene, worldSize) {
  const group = new THREE.Group();
  group.name = 'Distant mineral peaks';
  const geometry = new THREE.ConeGeometry(1, 1, 5);
  const material = new THREE.MeshStandardMaterial({ color: '#81788e', roughness: 1, flatShading: true });
  const squareRadius = worldSize / Math.SQRT2;
  for (let i = 0; i < 34; i++) {
    const angle = i / 34 * Math.PI * 2;
    const radius = 130 + seeded(i + 20) * 140;
    const height = 160 + seeded(i + 30) * 290;
    // The entire base circle clears the playable square's circumscribed circle.
    const distance = squareRadius + radius + 90 + seeded(i) * 320;
    const mountain = new THREE.Mesh(geometry, material);
    mountain.name = `Remote peak ${i + 1}`;
    mountain.userData.role = 'solid-scenery';
    mountain.scale.set(radius, height, radius);
    mountain.position.set(Math.cos(angle) * distance, height / 2 - 40, Math.sin(angle) * distance);
    mountain.rotation.y = seeded(i + 5) * Math.PI * 2;
    group.add(mountain);
  }
  scene.add(group);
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
function addRelay(scene, worldSize) {
  const relay = new THREE.Group();
  relay.name = 'Quiet Works / remote relay landmark';
  relay.userData.role = 'solid-scenery';
  // All local Z extents are within 100 m; after rotation the nearest face lies
  // east of X=750, well beyond the current X=512 playable boundary.
  relay.position.set(worldSize / 2 + 338, 0, 0);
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
  scene.background = new THREE.Color(WORLD_ART.sky);
  scene.fog = new THREE.FogExp2(WORLD_ART.sky, .0005);
  const hemisphere = new THREE.HemisphereLight('#eadbda', '#5f536c', 1.7);
  hemisphere.name = 'Warm sky / cool mineral fill';
  const sun = new THREE.DirectionalLight('#ffe0b3', 2.25);
  sun.name = 'Low warm frontier sun';
  sun.position.set(-650, 650, 360);
  scene.add(hemisphere, sun);
  addSky(scene);
  addExteriorGround(scene, worldSize, heightAt);
  addMountains(scene, worldSize);
  addRelay(scene, worldSize);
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

import * as THREE from './vendor/three.module.js';
import { presentation } from './levels/relay-valley.js';
import { addBackdrop } from './backdrop.js';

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

export function addWorldArt(scene, { worldSize, heightAt }) {
  scene.background = new THREE.Color(presentation.haze.color);
  scene.fog = new THREE.Fog(presentation.haze.color, presentation.haze.near, presentation.haze.far);
  const hemisphere = new THREE.HemisphereLight(presentation.fill.sky, presentation.fill.ground, presentation.fill.intensity);
  hemisphere.name = 'Warm sky / cool mineral fill';
  const sun = new THREE.DirectionalLight(presentation.sun.color, presentation.sun.intensity);
  sun.name = 'Low warm frontier sun';
  sun.position.set(presentation.sun.position.x, presentation.sun.position.y, presentation.sun.position.z);
  scene.add(hemisphere, sun);
  const backdrop = addBackdrop(scene, { worldSize, heightAt });
  return { sky: backdrop.sky, backdrop };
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

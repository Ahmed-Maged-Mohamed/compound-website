// Furniture for the hero-villa stage: garden, balcony and the rooms seen through the glass.
// Simple low-poly pieces built from boxes and cylinders, merged per material (a handful of draw calls).
// Positions are in the villa-stage frame: ground floor at y = 2.0, first floor at y = 5.0, street on +x, pool on -x.
// The furniture is not in the Revit model — it is dressing, laid out by hand. Edit LAYOUT to move things.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { world } from './world.js';

const MATS = {
  linen: new THREE.MeshStandardMaterial({ color: 0xd9cfbd, roughness: 0.95 }),
  cushion: new THREE.MeshStandardMaterial({ color: 0xb5623f, roughness: 0.9 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x8a6243, roughness: 0.7 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2c2d30, roughness: 0.6, metalness: 0.3 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.8 }),
  rug: new THREE.MeshStandardMaterial({ color: 0xa9987c, roughness: 1 }),
  plant: new THREE.MeshStandardMaterial({ color: 0x4f7a3a, roughness: 0.9 }),
  pot: new THREE.MeshStandardMaterial({ color: 0xb9694a, roughness: 0.9 }),
  car: new THREE.MeshStandardMaterial({ color: 0x2f3b4a, roughness: 0.35, metalness: 0.6 }),
  carB: new THREE.MeshStandardMaterial({ color: 0xb9b4aa, roughness: 0.35, metalness: 0.6 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.1, metalness: 0.4 }),
  flower: new THREE.MeshStandardMaterial({ color: 0xc8457a, roughness: 0.9 }),
  stone: new THREE.MeshStandardMaterial({ color: 0xcab597, roughness: 0.9 }),
  shade: new THREE.MeshStandardMaterial({ color: 0xefe6d2, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xffc98a, emissiveIntensity: 0 }),
};

const bins = {};
const put = (mat, geo, x, y, z, ry = 0) => {
  geo.rotateY(ry); geo.translate(x, y, z);
  (bins[mat] ||= []).push(geo.index ? geo.toNonIndexed() : geo);
};
const box = (mat, w, h, d, x, y, z, ry = 0) => put(mat, new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, ry);
const cyl = (mat, r, h, x, y, z, r2 = r, seg = 12) => put(mat, new THREE.CylinderGeometry(r2, r, h, seg), x, y + h / 2, z);
// place a piece built around its own origin at (x, y, z) turned by ry
function piece(x, y, z, ry, build) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  build({
    box: (m, w, h, d, lx, ly, lz) => { const [px, pz] = at(lx, lz); box(m, w, h, d, px, y + ly, pz, ry); },
    cyl: (m, r, h, lx, ly, lz, r2, seg) => { const [px, pz] = at(lx, lz); cyl(m, r, h, px, y + ly, pz, r2, seg); },
  });
}

const sofa = (x, y, z, ry, w = 2.3) => piece(x, y, z, ry, (p) => {
  p.box('linen', w, 0.42, 0.95, 0, 0, 0); p.box('linen', w, 0.45, 0.22, 0, 0.42, -0.36);
  p.box('linen', 0.2, 0.25, 0.95, -w / 2 + 0.1, 0.42, 0); p.box('linen', 0.2, 0.25, 0.95, w / 2 - 0.1, 0.42, 0);
  p.box('cushion', 0.45, 0.4, 0.14, -w / 4, 0.44, -0.2); p.box('white', 0.45, 0.4, 0.14, w / 4, 0.44, -0.2);
});
const armchair = (x, y, z, ry) => sofa(x, y, z, ry, 0.95);
const table = (x, y, z, ry, w, d, h, top = 'wood') => piece(x, y, z, ry, (p) => {
  p.box(top, w, 0.06, d, 0, h - 0.06, 0);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => p.box('dark', 0.06, h - 0.06, 0.06, a * (w / 2 - 0.08), 0, b * (d / 2 - 0.08)));
});
const chair = (x, y, z, ry, m = 'wood') => piece(x, y, z, ry, (p) => {
  p.box(m, 0.44, 0.05, 0.44, 0, 0.44, 0); p.box(m, 0.44, 0.45, 0.05, 0, 0.49, -0.2);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => p.box('dark', 0.04, 0.44, 0.04, a * 0.19, 0, b * 0.19));
});
const dining = (x, y, z, ry, seats = 6, m = 'wood') => piece(x, y, z, ry, () => {
  const w = seats > 4 ? 2.1 : 1.3;
  table(x, y, z, ry, w, 0.95, 0.75, m === 'white' ? 'white' : 'wood');
  const c = Math.cos(ry), s = Math.sin(ry);
  const n = seats / 2;
  for (let i = 0; i < n; i++) {
    const lx = (i - (n - 1) / 2) * (w / n);
    [[0.78, Math.PI], [-0.78, 0]].forEach(([lz, r]) => chair(x + lx * c + lz * s, y, z - lx * s + lz * c, ry + r, m));
  }
});
const bed = (x, y, z, ry) => piece(x, y, z, ry, (p) => {
  p.box('wood', 1.9, 0.3, 2.1, 0, 0, 0); p.box('white', 1.8, 0.2, 2.0, 0, 0.3, 0); p.box('wood', 1.9, 0.9, 0.08, 0, 0.2, -1.06);
  p.box('linen', 1.82, 0.08, 1.2, 0, 0.5, 0.4); p.box('white', 0.7, 0.12, 0.4, -0.45, 0.5, -0.75); p.box('white', 0.7, 0.12, 0.4, 0.45, 0.5, -0.75);
  p.box('wood', 0.45, 0.45, 0.4, -1.25, 0, -0.8); p.box('wood', 0.45, 0.45, 0.4, 1.25, 0, -0.8);
  p.cyl('shade', 0.14, 0.2, -1.25, 0.6, -0.8, 0.1); p.cyl('dark', 0.02, 0.15, -1.25, 0.45, -0.8);
});
const plant = (x, y, z, h = 1.1) => { cyl('pot', 0.16, 0.34, x, y, z, 0.22); put('plant', new THREE.IcosahedronGeometry(h * 0.36, 0), x, y + 0.34 + h * 0.36, z); };
const floorLamp = (x, y, z) => { cyl('dark', 0.14, 0.03, x, y, z); cyl('dark', 0.015, 1.45, x, y, z); cyl('shade', 0.2, 0.3, x, y + 1.4, z, 0.14); };
const lounger = (x, y, z, ry) => piece(x, y, z, ry, (p) => {
  p.box('wood', 0.7, 0.08, 1.4, 0, 0.26, 0.25); p.box('white', 0.64, 0.07, 1.35, 0, 0.34, 0.25);
  [[-1, -0.3], [1, -0.3], [-1, 0.85], [1, 0.85]].forEach(([a, b]) => p.box('wood', 0.05, 0.26, 0.05, a * 0.3, 0, b));
});
const backrest = (x, y, z, ry) => { const g = new THREE.BoxGeometry(0.64, 0.07, 0.62); g.rotateX(0.75); put('white', g, x - Math.sin(ry) * 0.62, y + 0.55, z - Math.cos(ry) * 0.62, ry); };
const parasol = (x, y, z) => { cyl('dark', 0.03, 2.3, x, y, z); cyl('dark', 0.22, 0.06, x, y, z); put('shade', new THREE.ConeGeometry(1.5, 0.45, 8, 1, true), x, y + 2.35, z); };

const car = (x, y, z, ry, m = 'car') => piece(x, y, z, ry, (p) => {
  p.box(m, 1.8, 0.55, 4.3, 0, 0.3, 0); p.box('glass', 1.6, 0.5, 2.2, 0, 0.85, -0.2); p.box(m, 1.62, 0.06, 2.0, 0, 1.33, -0.2);
  [[-1, -1.35], [1, -1.35], [-1, 1.35], [1, 1.35]].forEach(([a, b]) => p.box('dark', 0.24, 0.64, 0.64, a * 0.84, 0, b));
  p.box('shade', 0.5, 0.12, 0.05, -0.55, 0.6, 2.15); p.box('shade', 0.5, 0.12, 0.05, 0.55, 0.6, 2.15);
});
const lantern = (x, y, z) => { box('dark', 0.14, 0.05, 0.14, x, y + 0.3, z); box('shade', 0.12, 0.3, 0.12, x, y, z); };
const pathLight = (x, y, z) => { cyl('dark', 0.03, 0.5, x, y, z); cyl('shade', 0.07, 0.1, x, y + 0.5, z); };
const shrub = (x, y, z, r = 0.5, m = 'plant') => put(m, new THREE.IcosahedronGeometry(r, 0), x, y + r * 0.7, z);
const pergola = (x, y, z, w, d) => {
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box('wood', 0.12, 2.4, 0.12, x + a * w / 2, y, z + b * d / 2));
  box('wood', w + 0.4, 0.1, 0.14, x, y + 2.4, z - d / 2); box('wood', w + 0.4, 0.1, 0.14, x, y + 2.4, z + d / 2);
  for (let i = 0; i <= 6; i++) box('wood', 0.07, 0.07, d + 0.5, x - w / 2 + (i * w) / 6, y + 2.5, z);
};
// exterior detail around one villa: cars, entrance, garden planting, lighting, services
function DETAILS() {
  car(13.6, 1.5, 0.5, 0, 'carB');
  car(13.6, 1.5, -9.5, 0, 'car');                            // parked on the street
  lantern(7.62, 3.7, -5.4); lantern(7.62, 3.7, -3.3);        // either side of the front door
  plant(7.9, GF, -5.5, 0.9); plant(7.9, GF, -3.2, 0.9);
  box('rug', 0.9, 0.02, 0.5, 7.95, GF, -4.35);               // door mat
  box('stone', 0.5, 1.1, 0.3, 11.5, 1.5, -1.6); box('dark', 0.34, 0.2, 0.04, 11.5, 2.2, -1.44); // gate post with mailbox
  pergola(-9.9, LAWN, -5.0, 2.4, 3.0);                       // pool pergola
  sofa(-9.9, LAWN, -5.9, 0, 1.8); table(-9.9, LAWN, -4.6, 0, 0.8, 0.5, 0.36, 'wood');
  for (let i = 0; i < 9; i++) {                              // planting along the garden boundaries
    shrub(-11.7 + i * 2.6, LAWN, -13.5, 0.45 + (i % 3) * 0.08, i % 3 === 1 ? 'flower' : 'plant');
    shrub(-11.7 + i * 2.6, LAWN, 3.6, 0.42 + (i % 2) * 0.1, i % 4 === 2 ? 'flower' : 'plant');
  }
  for (let i = 0; i < 5; i++) pathLight(8.6 + (i % 2) * 0.0, 1.55, -11.5 + i * 3.1);
  for (let i = 0; i < 4; i++) pathLight(-8.2, LAWN, -9 + i * 2.6);
  box('white', 0.9, 0.75, 0.35, -2.0, GF - 0.4, -11.25); box('dark', 0.7, 0.55, 0.04, -2.0, GF - 0.3, -11.44); // AC condenser
  box('white', 0.9, 0.75, 0.35, 2.4, GF - 0.4, 1.25);
  box('wood', 1.6, 0.45, 0.45, 8.6, 1.55, 0.2); // garden bench by the entrance path
  cyl('dark', 0.25, 0.9, 11.3, 1.5, -7.2); cyl('dark', 0.25, 0.9, 11.3, 1.5, -7.9); // bins
}

// one villa (the one around z = -5); the other three are copies at these z offsets
const OFFSETS = [0, -18, 18, -36];
const GF = 2.02, FF = 5.02, LAWN = 1.6;
function LAYOUT() {
  // living room, garden side
  box('rug', 3.2, 0.02, 2.4, -4.3, GF, -7.2);
  sofa(-4.3, GF, -8.6, 0); armchair(-6.0, GF, -7.0, Math.PI / 2); armchair(-2.6, GF, -7.0, -Math.PI / 2);
  table(-4.3, GF, -7.1, 0, 1.2, 0.7, 0.36); floorLamp(-5.9, GF, -8.7); plant(-2.4, GF, -8.8, 1.3);
  box('wood', 1.8, 0.45, 0.4, -4.3, GF, -5.3); // media console
  // dining
  dining(-3.6, GF, -2.4, 0, 6); plant(-6.3, GF, -0.9, 1.2);
  // street-side sitting room
  sofa(3.6, GF, -8.8, 0, 1.9); table(3.6, GF, -7.6, 0, 0.9, 0.55, 0.36); floorLamp(5.2, GF, -8.8);
  // bedrooms upstairs
  bed(-4.4, FF, -8.2, 0); bed(3.6, FF, -8.4, 0); bed(-4.4, FF, -2.2, Math.PI);
  floorLamp(-6.2, FF, -6.4); plant(5.6, FF, -6.6, 1.1);
  // balcony above the entrance
  table(8.8, FF, -6.9, 0, 0.7, 0.7, 0.72, 'white'); chair(8.8, FF, -7.7, 0, 'dark'); chair(8.8, FF, -6.1, Math.PI, 'dark'); plant(8.9, FF, -2.0, 0.9);
  // garden: pool side
  lounger(-10.4, LAWN, 1.6, Math.PI); backrest(-10.4, LAWN, 1.6, Math.PI);
  lounger(-9.2, LAWN, 1.6, Math.PI); backrest(-9.2, LAWN, 1.6, Math.PI);
  parasol(-9.8, LAWN, 2.5);
  // garden: outdoor dining in the side yard
  dining(-3.0, LAWN, 2.6, 0, 4, 'white'); parasol(-3.0, LAWN, 2.6);
  plant(-6.6, LAWN, 2.9, 1.4); plant(0.6, LAWN, 3.2, 1.2);
}

export function furnitureInit() {
  LAYOUT(); DETAILS();
  const one = new THREE.Group();
  Object.entries(bins).forEach(([k, list]) => {
    const m = new THREE.Mesh(mergeGeometries(list.map((g) => { g.deleteAttribute('uv'); return g; })), MATS[k]);
    m.castShadow = k !== 'rug'; m.receiveShadow = true; one.add(m);
  });
  const all = new THREE.Group(); all.name = 'furniture';
  OFFSETS.forEach((dz) => { const c = one.clone(); c.position.z = dz; all.add(c); });
  world.stages.villa.add(all);
  world.furniture = all;
  world.lampMats.push(MATS.shade); // shades glow with the street lamps at dusk and night
}

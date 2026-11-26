// Three.js world: renderer, sky, lights, model loading, stages and the camera rig.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import gsap from 'gsap';

export const isMobile = matchMedia('(max-width: 820px)').matches || matchMedia('(pointer: coarse)').matches;

export const world = {
  stage: null, onFrame: [], stages: {}, sites: {}, cams: {}, villaCams: {},
};

// ---------- renderer ----------
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.3 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.55;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = !isMobile;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
world.renderer = renderer;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.5, 6000);
world.scene = scene; world.camera = camera;

// camera rig: everything animates rig.pos / rig.target, render() applies it
const rig = { pos: new THREE.Vector3(0, 400, 600), target: new THREE.Vector3(), drift: 0 };
world.rig = rig;
const controls = new OrbitControls(camera, canvas);
controls.enabled = false; controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.48;
world.controls = controls;

// ---------- sky + lights ----------
const sky = new Sky();
sky.scale.setScalar(10000);
scene.add(sky);
const su = sky.material.uniforms;
su.turbidity.value = 6; su.rayleigh.value = 1.6; su.mieCoefficient.value = 0.004; su.mieDirectionalG.value = 0.85;

const sun = new THREE.DirectionalLight(0xfff1dc, 3);
sun.castShadow = !isMobile;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
const sc = sun.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 400;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x6b5a45, 0.9);
scene.add(hemi);
scene.fog = new THREE.Fog(0xc9d6e2, 600, 2600);

const pmrem = new THREE.PMREMGenerator(renderer);
const skyScene = new THREE.Scene();
let envRT = null;

const TOD = {
  day: { elev: 42, az: 150, sunI: 3.2, hemiI: 0.9, exp: 0.55, fog: 0xc9d6e2, lamps: 0 },
  dusk: { elev: 6, az: 250, sunI: 2.4, hemiI: 0.45, exp: 0.62, fog: 0xd9b48f, lamps: 0.6 },
  night: { elev: -4, az: 260, sunI: 0.05, hemiI: 0.12, exp: 0.9, fog: 0x1a2030, lamps: 1 },
};
world.tod = 'day';
const lampMats = [];
world.lampMats = lampMats;
world.nightLights = new THREE.Group();
scene.add(world.nightLights);

export function setTimeOfDay(name, instant = false) {
  world.tod = name;
  const p = TOD[name];
  const s = { elev: world._elev ?? p.elev, az: world._az ?? p.az };
  const apply = () => {
    world._elev = s.elev; world._az = s.az;
    const phi = THREE.MathUtils.degToRad(90 - s.elev), th = THREE.MathUtils.degToRad(s.az);
    const v = new THREE.Vector3().setFromSphericalCoords(1, phi, th);
    su.sunPosition.value.copy(v);
    sun.position.copy(v).multiplyScalar(200).add(sun.target.position);
  };
  const done = () => {
    skyScene.add(sky); // render the sky alone into the environment map
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(skyScene, 0.02);
    scene.environment = envRT.texture;
    scene.add(sky);
  };
  gsap.to(s, { elev: p.elev, az: p.az, duration: instant ? 0 : 1.6, ease: 'power2.inOut', onUpdate: apply, onComplete: done });
  gsap.to(sun, { intensity: p.sunI, duration: instant ? 0 : 1.6 });
  gsap.to(hemi, { intensity: p.hemiI, duration: instant ? 0 : 1.6 });
  gsap.to(renderer, { toneMappingExposure: p.exp, duration: instant ? 0 : 1.6 });
  const fc = new THREE.Color(p.fog);
  gsap.to(scene.fog.color, { r: fc.r, g: fc.g, b: fc.b, duration: instant ? 0 : 1.6 });
  lampMats.forEach((m) => gsap.to(m, { emissiveIntensity: p.lamps * 6, duration: instant ? 0 : 1.6 }));
  world.nightLights.children.forEach((l) => gsap.to(l, { intensity: p.lamps * l.userData.i, duration: instant ? 0 : 1.6 }));
  if (instant) { apply(); done(); }
}

// ---------- loading ----------
const draco = new DRACOLoader().setDecoderPath('/draco/');
const loader = new GLTFLoader().setDRACOLoader(draco);
const manager = { total: 0, done: 0, onProgress: () => {} };
world.loading = manager;
function load(url, weight = 1) {
  manager.total += weight;
  let last = 0;
  return loader.loadAsync(url, (e) => {
    if (e.total) { const f = e.loaded / e.total; manager.done += (f - last) * weight; last = f; manager.onProgress(manager.done / manager.total); }
  }).then((g) => { manager.done += (1 - last) * weight; manager.onProgress(manager.done / manager.total); return g; });
}

// Blender (Z-up) site coordinates -> city-group local coordinates (Y-up)
export const fromBlender = (x, y, z = 0) => new THREE.Vector3(x, z, -y);

// Blender procedural materials export as white: give each material its real-world colour.
const PALETTE = {
  sand: [0xd9c8a4, 0.95], asphalt: [0x3a3c3f, 0.85], grass: [0x7d9b4f, 0.95], planting: [0x5f7f3b, 0.95],
  bark: [0x5e4632, 0.9], leaves: [0x4c7432, 0.8], leafcards: [0x56803a, 0.8], hedge: [0x46692c, 0.9],
  paving: [0xcfc5b3, 0.85], plaster: [0xf1ebe0, 0.85], trim: [0xb8a587, 0.7], rooftile: [0xa4553a, 0.65], roof: [0xa4553a, 0.65],
  stone: [0xcab597, 0.9], wood: [0x8b5f3d, 0.6], earth: [0xc9b48c, 1],
};
function tuneMaterials(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material && !o.material.name && /earth/i.test(o.name)) o.material.name = 'Earth';
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => {
      if (!m) return;
      const n = (m.name || '').toLowerCase();
      const pal = PALETTE[n];
      if (pal && m.color && m.color.getHex() === 0xffffff) { m.color.setHex(pal[0]); m.roughness = pal[1]; }
      if (!n && m.color?.getHex() === 0xffffff) m.color.setHex(0xd9c8a4);
      if (n.includes('glass')) { m.transparent = true; m.opacity = 0.35; m.roughness = 0.05; m.metalness = 0.2; m.depthWrite = false; }
      if (n.includes('water') || n.includes('lagoon')) { m.roughness = 0.08; m.metalness = 0.1; m.color?.multiplyScalar(0.9); }
      if (n.includes('lamphead') || n === 'lamp') { m.emissive = new THREE.Color(0xffc477); m.emissiveIntensity = 0; lampMats.push(m); }
      m.envMapIntensity = 0.9;
    });
  });
}

export async function loadWorld() {
  const [site, batches, villa, steps] = await Promise.all([
    load('/models/site.glb', 1), load('/models/batches.glb', 3), load('/models/villa.glb', 1.3), load('/models/villa_steps.glb', 0.3),
  ]);

  // --- city (site + batches) centred on the origin ---
  const city = new THREE.Group(); city.name = 'city';
  const cityInner = new THREE.Group();
  city.add(cityInner);
  cityInner.add(site.scene, batches.scene);
  tuneMaterials(cityInner);
  const box = new THREE.Box3().setFromObject(batches.scene);
  const c = box.getCenter(new THREE.Vector3());
  cityInner.position.set(-c.x, -box.min.y, -c.z);
  world.cityInner = cityInner;
  world.cityBox = box.clone().translate(cityInner.position);
  // big ground plane under the site
  const ground = new THREE.Mesh(new THREE.CircleGeometry(4000, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc8b48f, roughness: 1 }));
  ground.position.y = -2.6 - box.min.y + 0.0; ground.receiveShadow = false;
  ground.position.y = cityInner.position.y - 2.6;
  city.add(ground);
  scene.add(city);
  world.stages.city = city;
  world.site = site.scene; world.batchesRoot = batches.scene;

  // Blender cameras exported in site.glb -> named tour shots
  site.scene.updateMatrixWorld(true);
  city.updateMatrixWorld(true);
  site.scene.traverse((o) => {
    if (o.isCamera) {
      const name = (o.name || o.parent?.name || '').replace(/_Orientation$/, '');
      const pos = new THREE.Vector3(); const q = new THREE.Quaternion();
      o.getWorldPosition(pos); o.getWorldQuaternion(q);
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
      const dist = Math.max(60, pos.y * 1.6);
      world.cams[name] = { pos, target: pos.clone().add(dir.multiplyScalar(dist)) };
    }
  });

  // --- hero villa ---
  const villaG = new THREE.Group(); villaG.name = 'villa';
  villaG.add(villa.scene);
  tuneMaterials(villa.scene);
  villa.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const vb = new THREE.Box3().setFromObject(villa.scene);
  const vc = vb.getCenter(new THREE.Vector3());
  villa.scene.position.set(-vc.x, -vb.min.y, -vc.z);
  villaG.updateMatrixWorld(true);
  villa.scene.traverse((o) => {
    if (o.isCamera) {
      const pos = new THREE.Vector3(); const q = new THREE.Quaternion();
      o.getWorldPosition(pos); o.getWorldQuaternion(q);
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
      world.villaCams[(o.name || o.parent?.name || '').replace(/_Orientation$/, '')] ={ pos, target: pos.clone().add(dir.multiplyScalar(18)) };
    }
  });
  const vground = new THREE.Mesh(new THREE.CircleGeometry(400, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9c8f72, roughness: 1 }));
  vground.position.y = -0.05; vground.receiveShadow = true;
  villaG.add(vground);
  // garden + wall lights (positions from the Blender scene, converted to Y-up)
  [[10.6, 1.2, .3], [10.6, 7, .3], [5, -3, .3], [-2, -3, .3], [5, 13, .3], [-2, 13, .3], [-8.3, .6, .3], [-8.3, 9.4, .3], [9.2, 4.1, 2.6], [-7.2, 2, 2.4], [-7.2, 7.7, 2.4], [-7.2, 4.8, 5.9]]
    .slice(0, isMobile ? 6 : 12).forEach(([x, y, z], i) => {
      const l = new THREE.PointLight(0xffb866, 0, 14, 2);
      l.userData.i = i < 8 ? 6 : 10;
      l.position.copy(fromBlender(x, y, z)).add(villa.scene.position);
      world.nightLights.add(l);
    });
  villaG.add(world.nightLights);
  scene.add(villaG);
  world.stages.villa = villaG;
  world.villaBox = new THREE.Box3().setFromObject(villa.scene);

  // --- construction-step villa (engineering) ---
  const stepsG = new THREE.Group(); stepsG.name = 'steps';
  stepsG.add(steps.scene);
  tuneMaterials(steps.scene);
  const sb = new THREE.Box3().setFromObject(steps.scene);
  const scc = sb.getCenter(new THREE.Vector3());
  steps.scene.position.set(-scc.x, -sb.min.y, -scc.z);
  steps.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const sground = new THREE.Mesh(new THREE.CircleGeometry(400, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 1 }));
  sground.position.y = -0.05; sground.receiveShadow = true;
  stepsG.add(sground);
  const grid = new THREE.GridHelper(80, 80, 0x6b7078, 0x4a4e55); grid.position.y = -0.02; grid.material.transparent = true; grid.material.opacity = 0.35;
  stepsG.add(grid);
  scene.add(stepsG);
  world.stages.steps = stepsG;
  world.stepsRoot = steps.scene;

  setStage('city', true);
  setTimeOfDay('day', true);
}

// ---------- stages ----------
let stageTween = null;
export function setStage(name, instant = false) {
  if (world.stage === name) return;
  const veil = document.getElementById('veil');
  const swap = () => {
    world.stage = name;
    Object.entries(world.stages).forEach(([k, g]) => { g.visible = k === name; });
    const small = name !== 'city';
    sun.castShadow = small && !isMobile;
    scene.fog.near = small ? 120 : 1100; scene.fog.far = small ? 900 : 4200;
    sun.target.position.set(0, 0, 0);
    world.onStage?.(name);
  };
  if (instant) { swap(); return; }
  stageTween?.kill();
  veil.classList.add('on');
  stageTween = gsap.delayedCall(0.45, () => { swap(); veil.classList.remove('on'); });
}

// ---------- camera helpers ----------
export function flyTo(pos, target, duration = 1.8, ease = 'power3.inOut') {
  gsap.killTweensOf(rig.pos); gsap.killTweensOf(rig.target);
  if (duration === 0) { rig.pos.copy(pos); rig.target.copy(target); return; }
  gsap.to(rig.pos, { x: pos.x, y: pos.y, z: pos.z, duration, ease });
  gsap.to(rig.target, { x: target.x, y: target.y, z: target.z, duration, ease });
}

// path of shots: progress 0..1 -> smooth interpolation (Catmull-Rom on positions and targets)
export function makePath(shots) {
  const P = new THREE.CatmullRomCurve3(shots.map((s) => s.pos), false, 'centripetal');
  const T = new THREE.CatmullRomCurve3(shots.map((s) => s.target), false, 'centripetal');
  return (p) => ({ pos: P.getPoint(THREE.MathUtils.clamp(p, 0, 1)), target: T.getPoint(THREE.MathUtils.clamp(p, 0, 1)) });
}

export function setFree(on) {
  controls.enabled = on;
  if (on) { controls.target.copy(rig.target); camera.position.copy(rig.pos); controls.update(); }
  else { rig.pos.copy(camera.position); rig.target.copy(controls.target); }
}

// ---------- picking ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
export function pick(clientX, clientY, objects) {
  ndc.set((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObjects(objects, true)[0] || null;
}

// ---------- loop ----------
const clock = new THREE.Clock();
let running = true;
document.addEventListener('visibilitychange', () => { running = !document.hidden; if (running) clock.getDelta(); });
function frame() {
  requestAnimationFrame(frame);
  if (!running || world.paused) return; // paused while the film layer is on screen
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;
  world.onFrame.forEach((fn) => fn(dt, time));
  if (controls.enabled) controls.update();
  else {
    camera.position.copy(rig.pos);
    if (rig.drift) { // gentle breathing motion on idle shots
      camera.position.x += Math.sin(time * 0.15) * rig.drift;
      camera.position.y += Math.sin(time * 0.11) * rig.drift * 0.3;
    }
    camera.lookAt(rig.target);
  }
  renderer.render(scene, camera);
}
export function start() { frame(); }

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

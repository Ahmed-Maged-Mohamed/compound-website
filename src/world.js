// The city layer: an aerial render of the compound (made from the model with AI) as the picture,
// and the real model drawn invisibly on top of it, from the same camera, for everything that must be exact:
// which villa the pointer is over, status colours, construction progress, asset pins.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import gsap from 'gsap';

export const isMobile = matchMedia('(max-width: 820px)').matches || matchMedia('(pointer: coarse)').matches;
const narrow = () => innerWidth <= 820;

export const world = { stage: null, onFrame: [], stages: {}, paused: true };

// The camera the aerial render was captured from. Do not change it without making the pictures again (see README).
export const SHOT = { pos: [40, 1080, 600], target: [0, 0, 25], fov: 42, aspect: 16 / 9 };
// Where the compound sits in the picture (0..1): used to frame it on narrow screens.
const COMPOUND = { cx: 0.485, cy: 0.5, w: 0.5 };

// ---------- renderer ----------
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, alpha: true, powerPreference: 'high-performance' });
// The model is drawn invisibly over a photo (only pins and status colours show), so a high pixel ratio buys nothing visible.
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.25 : 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.NoToneMapping;
world.renderer = renderer;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(SHOT.fov, SHOT.aspect, 5, 6000);
camera.position.set(...SHOT.pos); camera.lookAt(...SHOT.target);
world.scene = scene; world.camera = camera;

// ---------- the picture ----------
// view: zoom k (1 = the base framing) toward picture point (u, v). The <img> stack and the camera's view offset
// are both set from it every frame, so the model stays locked to the picture while zooming.
const backdrop = document.getElementById('backdrop');
const view = { k: 1, u: 0.5, v: 0.5 };
const fit = { x: 0, y: 0, w: 1, h: 1 }; // picture rectangle, CSS px (x, y = how far its top-left corner is off-screen)
const PICS = ['day', 'empty', 'night'];
const pics = {};
PICS.forEach((k) => { const im = document.createElement('img'); im.alt = ''; im.decoding = 'async'; backdrop.appendChild(im); pics[k] = im; });
let picsLoaded = false;
// the picture on screen first; the other two a few seconds later, ready before the timeline or the night view asks for them
function loadPics(first) {
  if (!pics[first].src) pics[first].src = '/aerial/' + first + '.jpg';
  if (picsLoaded) return; picsLoaded = true;
  setTimeout(() => PICS.forEach((k) => { if (!pics[k].src) pics[k].src = '/aerial/' + k + '.jpg'; }), 4000);
}
export function setBackdrop(k) { loadPics(k); PICS.forEach((n) => pics[n].classList.toggle('on', n === k)); world.pic = k; }

// the finished picture, projected onto model parts (the 4D timeline uses it to "build" villas over the empty site)
const photoTex = new THREE.TextureLoader().load('/aerial/day.jpg');
photoTex.minFilter = THREE.LinearFilter; photoTex.generateMipmaps = false;
world.matPhoto = new THREE.ShaderMaterial({
  uniforms: { map: { value: photoTex }, fit: { value: new THREE.Vector4() }, vp: { value: new THREE.Vector2() } },
  vertexShader: ['void main(){ vec4 p = vec4(position, 1.0);', '#ifdef USE_INSTANCING', '  p = instanceMatrix * p;', '#endif', '  gl_Position = projectionMatrix * modelViewMatrix * p; }'].join(String.fromCharCode(10)),
  fragmentShader: [
    'uniform sampler2D map; uniform vec4 fit; uniform vec2 vp;',
    'void main(){ vec2 css = vec2(gl_FragCoord.x / vp.x, vp.y - gl_FragCoord.y / vp.x);',
    '  vec2 uv = vec2((css.x + fit.x) / fit.z, 1.0 - (css.y + fit.y) / fit.w);',
    '  gl_FragColor = vec4(texture2D(map, uv).rgb, 1.0); }',
  ].join('\n'),
});
world.matHidden = new THREE.MeshBasicMaterial({ colorWrite: false });

let lastClip = '';
function applyView() {
  const W = innerWidth, H = innerHeight, nar = narrow();
  // base framing. Wide: cover the screen. Narrow: fit the compound to the width and sit it in the upper part.
  const s = nar ? W / (COMPOUND.w * 1.12 * SHOT.aspect) : Math.max(W / SHOT.aspect, H); // picture height, px
  const px = W / 2, py = nar ? H * 0.3 : H / 2, u0 = nar ? COMPOUND.cx : 0.5, v0 = nar ? COMPOUND.cy : 0.5;
  const mix = Math.min(1, (view.k - 1) / 0.6);
  const u = u0 + (view.u - u0) * mix, v = v0 + (view.v - v0) * mix;
  const h = s * view.k, w = h * SHOT.aspect;
  fit.w = w; fit.h = h; fit.x = u * w - px; fit.y = v * h - py;
  if (!nar) { fit.x = Math.min(Math.max(fit.x, 0), w - W); fit.y = Math.min(Math.max(fit.y, 0), h - H); } // never past the picture's edge
  backdrop.style.setProperty('--bw', w + 'px'); backdrop.style.setProperty('--bh', h + 'px');
  backdrop.style.setProperty('--bx', -fit.x + 'px'); backdrop.style.setProperty('--by', -fit.y + 'px');
  camera.setViewOffset(w, h, fit.x, fit.y, W, H);
  // Never draw the model outside the picture: on narrow screens the picture does not fill the screen, and the
  // plots beyond the photo's frame would show as loose coloured boxes on the dark area around it.
  const cut = [-fit.y, W - (w - fit.x), H - (h - fit.y), -fit.x].map((v) => Math.max(0, Math.round(v)));
  const clip = cut.some(Boolean) ? `inset(${cut.map((v) => v + 'px').join(' ')})` : '';
  if (clip !== lastClip) { lastClip = clip; canvas.style.clipPath = clip; }
  world.matPhoto.uniforms.fit.value.set(fit.x, fit.y, w, h);
  world.matPhoto.uniforms.vp.value.set(renderer.getPixelRatio(), H);
}
applyView();

// zoom toward a point of the city (and back)
const baseCam = new THREE.PerspectiveCamera(SHOT.fov, SHOT.aspect, 5, 6000);
baseCam.position.set(...SHOT.pos); baseCam.lookAt(...SHOT.target); baseCam.updateMatrixWorld(); baseCam.updateProjectionMatrix();
const tmp = new THREE.Vector3();
export function focus(point, k = 2.1, duration = 1.4) {
  tmp.copy(point).project(baseCam);
  gsap.to(view, { k, u: tmp.x * 0.5 + 0.5, v: 0.5 - tmp.y * 0.5, duration, ease: 'power3.inOut', overwrite: true });
}
export function unfocus(duration = 1.2) { gsap.to(view, { k: 1, duration, ease: 'power3.inOut', overwrite: true }); }

// ---------- loading ----------
const draco = new DRACOLoader().setDecoderPath('/draco/');
const loader = new GLTFLoader().setDRACOLoader(draco);

// Blender (Z-up) site coordinates -> city-group local coordinates (Y-up)
export const fromBlender = (x, y, z = 0) => new THREE.Vector3(x, z, -y);

export async function loadWorld() {
  const [site, batches] = await Promise.all([loader.loadAsync('/models/site.glb'), loader.loadAsync('/models/batches.glb')]);
  const city = new THREE.Group(); city.name = 'city';
  const cityInner = new THREE.Group();
  city.add(cityInner);
  cityInner.add(site.scene, batches.scene);
  // the model is never seen: it only hides what is behind it and answers "what is under the pointer"
  cityInner.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.colorWrite = false; m.transparent = false; m.depthWrite = true; }); });
  const box = new THREE.Box3().setFromObject(batches.scene);
  const c = box.getCenter(new THREE.Vector3());
  cityInner.position.set(-c.x, -box.min.y, -c.z);
  world.cityInner = cityInner;
  world.cityBox = box.clone().translate(cityInner.position);
  scene.add(city);
  world.stages.city = city; world.stage = 'city';
  world.site = site.scene; world.batchesRoot = batches.scene;
  city.updateMatrixWorld(true);
  setBackdrop('day');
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
  if (!running || world.paused) return; // paused while another layer is on screen
  const dt = Math.min(clock.getDelta(), 0.05);
  world.onFrame.forEach((fn) => fn(dt, clock.elapsedTime));
  applyView();
  renderer.render(scene, camera);
}
export function start() { frame(); }

addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); applyView(); });

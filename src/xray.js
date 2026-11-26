// X-ray lens: the photoreal render on top, the BIM model frame (same camera) seen through a lens that follows the pointer.
import gsap from 'gsap';
import { t, onLang } from './i18n.js';

const VIEWS = [{ id: 'villa_a', k: 'xr1' }, { id: 'villa_d', k: 'xr2' }, { id: 'city_lagoon', k: 'xr3' }];
const sec = document.getElementById('xray');
const box = document.getElementById('xr');
const before = document.getElementById('xrBefore');
const after = document.getElementById('xrAfter');
const ring = document.getElementById('xrRing');
const tabs = document.getElementById('xrTabs');
const s = { x: 0.62, y: 0.5, r: 0, open: 0 }; // lens centre (0..1), radius px, open = full reveal 0..1
let current = 0, loaded = false, held = false, on = false;
const baseR = () => Math.max(110, Math.min(innerWidth, innerHeight) * 0.2);

function apply() {
  const w = box.clientWidth, h = box.clientHeight;
  const full = Math.hypot(w, h);
  const r = s.r + (full - s.r) * s.open;
  before.style.clipPath = `circle(${r}px at ${s.x * w}px ${s.y * h}px)`;
  ring.style.transform = `translate(${s.x * w}px, ${s.y * h}px)`;
  ring.style.width = ring.style.height = s.r * 2 + 'px';
  ring.style.opacity = String(1 - s.open);
}
function show(i) {
  current = i; const v = VIEWS[i];
  before.src = `/renders/${v.id}-before.jpg`; after.src = `/renders/${v.id}-after.jpg`;
  tabs.querySelectorAll('.chip').forEach((c, k) => c.classList.toggle('on', k === i));
}
function drawTabs() {
  tabs.innerHTML = VIEWS.map((v, i) => `<button class="chip${i === current ? ' on' : ''}" data-i="${i}">${t(v.k)}</button>`).join('');
  tabs.querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => { show(+b.dataset.i); pulse(); }));
}
function pulse() { gsap.fromTo(s, { r: 0 }, { r: baseR(), duration: 0.9, ease: 'power3.out', onUpdate: apply }); }
function hold(v) {
  held = v;
  gsap.to(s, { open: v ? 1 : 0, duration: 0.9, ease: 'power3.inOut', onUpdate: apply });
  box.classList.toggle('held', v);
}

box.addEventListener('pointermove', (e) => {
  if (!on) return;
  const r = box.getBoundingClientRect();
  gsap.to(s, { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, duration: 0.35, ease: 'power2.out', onUpdate: apply, overwrite: 'auto' });
});
box.addEventListener('click', () => hold(!held));
addEventListener('resize', () => { s.r = baseR(); apply(); });

export function xrayInit() { drawTabs(); onLang(drawTabs); apply(); }
export function xrayEnter() {
  on = true;
  if (!loaded) { show(0); loaded = true; }
  sec.classList.add('on'); pulse();
}
export function xrayLeave() { on = false; sec.classList.remove('on'); if (held) hold(false); }

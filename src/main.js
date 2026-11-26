import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/geist';
import '@fontsource/geist-mono/400.css';
import '@fontsource/amiri/400.css';
import '@fontsource/amiri/700.css';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { world, loadWorld, setStage, setFree, start } from './world.js';
import { applyLang, getLang, t, onLang } from './i18n.js';
import { clips, setFilm, drawFilm, film, filmMobile } from './film.js';
import * as S from './sale.js';
import * as E from './engineering.js';
import * as TL from './timeline.js';
import * as FM from './fm.js';
import * as X from './xray.js';
import { furnitureInit } from './furniture.js';
import * as D from './dive.js';

gsap.registerPlugin(ScrollTrigger);
const $ = (id) => document.getElementById(id);
applyLang(getLang());
$('langBtn').addEventListener('click', () => applyLang(getLang() === 'en' ? 'ar' : 'en'));

// smooth scrolling synced with GSAP
const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
lenis.on('scroll', ScrollTrigger.update);
lenis.on('scroll', ({ scroll }) => { if (scroll > 60) document.body.dataset.scrolled = '1'; else delete document.body.dataset.scrolled; });
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.getAttribute('href'); if (id.length < 2) return;
  e.preventDefault(); lenis.scrollTo(id, { duration: 1.8 });
});

// ---------- sections ----------
// layer: 'film' (scroll film canvas) | 'still' (the section brings its own images) | 'live' (Three.js)
const SECTIONS = {
  film1: { ch: 1, layer: 'film', seq: 'film1' },
  xray: { ch: 1, layer: 'still', enter: X.xrayEnter, leave: X.xrayLeave },
  morph: { ch: 1, layer: 'still', enter: morphEnter, progress: morph },
  units: { ch: 1, layer: 'live', stage: 'city', enter: S.unitsEnter, leave: S.unitsLeave },
  villa: { ch: 1, layer: 'live', stage: 'villa', enter: S.villaEnter, progress: S.villaProgress, leave: S.villaLeave },
  dive: { ch: 2, layer: 'dive', enter: D.diveEnter, leave: D.diveLeave },
  engineering: { ch: 2, layer: 'live', stage: 'steps', enter: E.engEnter, progress: E.engProgress, leave: E.engLeave },
  d4: { ch: 3, layer: 'live', stage: 'city', enter: () => TL.tlEnter('d4') },
  d5: { ch: 4, layer: 'live', stage: 'city', enter: () => TL.tlEnter('d5') },
  film2: { ch: 5, layer: 'film', seq: 'film2' },
  fm: { ch: 5, layer: 'live', stage: 'city', enter: FM.fmEnter, leave: FM.fmLeave },
  contact: { ch: 5, layer: 'film', seq: 'film2', hold: 1 },
};
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
let current = null, worldReady = false, pendingEnter = null, cardTimer = null;

function setChapter(ch, announce) {
  $('chNum').textContent = ROMAN[ch]; $('chName').textContent = t('ch' + ch);
  document.querySelectorAll('#index a').forEach((a) => a.classList.toggle('on', +a.dataset.ch === ch));
  document.body.dataset.ch = ch;
  if (!announce) return;
  $('vcNum').textContent = ROMAN[ch]; $('vcTitle').textContent = t('ch' + ch); $('vcSub').textContent = t('sub' + ch);
}
onLang(() => { if (current) setChapter(SECTIONS[current].ch, false); });

function activate(id) {
  if (current === id) return;
  const prev = SECTIONS[current], next = SECTIONS[id];
  if ((current === 'd4' || current === 'd5') && id !== 'd4' && id !== 'd5' && worldReady) TL.tlLeave();
  if (prev && (prev.layer !== 'live' || worldReady)) prev.leave?.();
  const newChapter = prev && prev.ch !== next.ch;
  current = id; pendingEnter = null;
  document.querySelectorAll('.sec').forEach((el) => el.classList.remove('active'));
  setChapter(next.ch, newChapter);
  if (next.seq) clips[next.seq === 'film1' ? 's' : 'c'].rest();

  const swap = () => {
    if (current !== id) return;
    document.body.dataset.layer = next.layer;
    $(id).classList.add('active');
    world.paused = next.layer !== 'live';
    if (next.layer !== 'live') { next.enter?.(); $('modelWait').classList.add('hidden'); return; }
    const go = () => { if (current !== id) return; $('modelWait').classList.add('hidden'); setStage(next.stage, newChapter || world.stage == null); next.enter?.(); };
    if (worldReady) {
      const wait = !newChapter && world.stage !== next.stage ? 0.45 : 0;
      if (wait) { setStage(next.stage); gsap.delayedCall(wait, () => current === id && next.enter?.()); } else go();
    } else { $('modelWait').classList.remove('hidden'); pendingEnter = go; }
  };

  if (id !== 'film1' && lastG !== 1) portal(1);
  const veil = $('veil');
  clearTimeout(cardTimer);
  if (newChapter) { // chapter card covers the switch
    veil.classList.add('on', 'card');
    cardTimer = setTimeout(() => { swap(); cardTimer = setTimeout(() => veil.classList.remove('on', 'card'), 650); }, 520);
  } else { veil.classList.remove('card'); swap(); }
}

const progressOf = (id) => {
  const r = $(id).getBoundingClientRect();
  return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
};

function setupScroll() {
  Object.keys(SECTIONS).forEach((id) => {
    ScrollTrigger.create({ trigger: $(id), start: 'top 55%', end: 'bottom 45%', onToggle: (self) => self.isActive && activate(id) });
  });
  // live sections: scroll-scrubbed camera work
  world.onFrame.push(() => {
    const s = SECTIONS[current];
    if (!s?.progress || !worldReady || world.stage !== s.stage) return;
    s.progress(progressOf(current));
  });
}

// ---------- transformation: drawing -> structure -> home ----------
const MO = ['plan', 'raw', 'home'].map((n) => `/morph/${n}.jpg`); let moStage = -1, moLoaded = false;
function morphEnter() { if (moLoaded) return; moLoaded = true; MO.forEach((src, i) => { $('mo' + i).src = src; }); }
const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
function morph(p) {
  const w1 = ss(0.12, 0.42, p), w2 = ss(0.56, 0.88, p);
  const rtl = document.documentElement.dir === 'rtl';
  const clip = (w) => (rtl ? `inset(0 0 0 ${(1 - w) * 100}%)` : `inset(0 ${(1 - w) * 100}% 0 0)`);
  $('mo1').style.clipPath = clip(w1); $('mo2').style.clipPath = clip(w2);
  const w = w2 > 0 ? w2 : w1, edge = $('moEdge');
  edge.style.opacity = w > 0.002 && w < 0.998 ? 1 : 0; edge.style[rtl ? 'right' : 'left'] = w * 100 + '%'; edge.style[rtl ? 'left' : 'right'] = 'auto';
  const st = w2 > 0.5 ? 2 : w1 > 0.5 ? 1 : 0;
  if (st !== moStage) {
    moStage = st; const d = t('mo')[st];
    $('moTitle').innerHTML = d[0]; $('moLine').textContent = d[1];
    document.querySelectorAll('#moSteps li').forEach((li, i) => li.classList.toggle('on', i <= st));
    const c = $('moTitle').parentElement; c.classList.remove('in'); void c.offsetWidth; c.classList.add('in');
  }
}
onLang(() => { moStage = -1; });

// ---------- the space portal (start of the site) ----------
// The film canvas is clipped to a rounded window floating over a dim view of space; it tilts toward the pointer,
// and grows to fill the screen as the dive starts. Click it (or scroll) to fall to the compound.
const filmEl = $('film'), spaceEl = $('space'), pBtn = $('portalBtn');
spaceEl.src = `/film/s${filmMobile ? '-m' : ''}/001.webp`;
const REST = filmMobile ? { t: 0.1, r: 0.12, b: 0.52, l: 0.12 } : { t: 0.16, r: 0.07, b: 0.2, l: 0.57 };
const tilt = { x: 0, y: 0, tx: 0, ty: 0 }; let lastG = -1;
addEventListener('pointermove', (e) => { tilt.tx = e.clientX / innerWidth - 0.5; tilt.ty = e.clientY / innerHeight - 0.5; });
function portal(p) {
  let g = Math.min(1, Math.max(0, (p - 0.012) / 0.11)); g = g * g * (3 - 2 * g);
  tilt.x += (tilt.tx - tilt.x) * 0.08; tilt.y += (tilt.ty - tilt.y) * 0.08;
  if (g >= 1) { if (lastG !== 1) { filmEl.style.clipPath = ''; filmEl.style.transform = ''; document.body.classList.remove('portal'); lastG = 1; } return; }
  lastG = g; document.body.classList.add('portal');
  const k = 1 - g, W = innerWidth, H = innerHeight;
  const t = REST.t * k * H, r = REST.r * k * W, b = REST.b * k * H, l = REST.l * k * W;
  filmEl.style.clipPath = `inset(${t}px ${r}px ${b}px ${l}px round ${28 * k}px)`;
  filmEl.style.transformOrigin = `${(l + W - r) / 2}px ${(t + H - b) / 2}px`;
  filmEl.style.transform = `perspective(1400px) rotateY(${(tilt.x * 9 * k).toFixed(2)}deg) rotateX(${(-tilt.y * 7 * k).toFixed(2)}deg) scale(${1 - 0.03 * k})`;
  pBtn.style.cssText = `left:${l}px;top:${t}px;width:${W - r - l}px;height:${H - b - t}px;opacity:${Math.max(0, 1 - g * 3)};transform:${filmEl.style.transform};transform-origin:50% 50%;border-radius:${28 * k}px`;
}
pBtn.addEventListener('click', () => { const el = $('film1'); lenis.scrollTo(el.offsetTop + (el.offsetHeight - innerHeight) * 0.215, { duration: 5.5, easing: (x) => x * x * (3 - 2 * x) }); });

// film + captions + slate, every frame
const caps = {};
document.querySelectorAll('.film-sec').forEach((sec) => { caps[sec.id] = [...sec.querySelectorAll('.cap')].map((el) => ({ el, a: +el.dataset.in, b: +el.dataset.out })); });
let slateTxt = '';
gsap.ticker.add(() => {
  const s = SECTIONS[current]; if (!s) return;
  const L = document.body.dataset.layer;
  if (s.layer === 'film') {
    const p = s.hold ?? progressOf(current);
    setFilm(s.seq, p); drawFilm();
    portal(current === 'film1' ? p : 1);
    (caps[current] || []).forEach((c) => {
      const o = Math.min(1, Math.max(0, (p - c.a) / 0.035), Math.max(0, (c.b - p) / 0.035));
      c.el.style.opacity = o; c.el.style.transform = `translate3d(0,${(1 - o) * 26}px,0)`;
      c.el.style.pointerEvents = o > 0.5 ? '' : 'none';
    });
  }
  if (s.layer === 'still' && s.progress) s.progress(progressOf(current));
  if (s.layer === 'dive') { D.diveProgress(progressOf(current)); D.diveDraw(); }
  const txt = L === 'dive' ? '×10 / STEP' : L === 'film' ? `SC ${String((s.seq === 'film2' ? 2 : 0) + film.scene).padStart(2, '0')} · ${String(film.frame).padStart(3, '0')}/${String(film.total).padStart(3, '0')}`
    : L === 'live' ? (world.stage || '').toUpperCase() : 'BIM ⇄ RENDER';
  const mode = t(L === 'dive' ? 'slDive' : L === 'film' ? 'slFilm' : L === 'live' ? 'slLive' : 'slStill');
  if (txt + mode !== slateTxt) { slateTxt = txt + mode; $('slInfo').textContent = txt; $('slMode').textContent = mode; }
});

// free-explore mode (villa)
const exitBtn = $('exitFree');
$('villaFree').addEventListener('click', () => { lenis.stop(); document.body.classList.add('free'); exitBtn.classList.remove('hidden'); setFree(true); });
exitBtn.addEventListener('click', () => { setFree(false); document.body.classList.remove('free'); exitBtn.classList.add('hidden'); lenis.start(); });

// lead form -> WhatsApp (set the sales number here)
const WHATSAPP = ''; // e.g. '2010XXXXXXXX'
$('leadForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const msg = `MASAR 1 — ${t('cMsg')}\n${f.get('name')}\n${f.get('phone')}\n${f.get('unit') || ''}`;
  window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
});

// ---------- boot: film first, 3D in the background ----------
if (import.meta.env.DEV) window.__w = world;
const num = { v: 0 };
const setLoad = (f) => gsap.to(num, { v: f * 100, duration: 0.4, overwrite: true, onUpdate: () => { $('loadnum').textContent = Math.round(num.v); $('loadbar').style.transform = `scaleX(${num.v / 100})`; } });

X.xrayInit(); D.diveInit(); D.diveBind((y) => lenis.scrollTo(y, { duration: 2.2 }));
world.paused = true;
start();
lenis.stop();
clips.s.prime((f) => setLoad(f * 0.9)).then(async () => {
  await clips.a.one(0);
  await clips.b.one(0);
  setLoad(1);
  setupScroll(); ScrollTrigger.refresh();
  if (!current) activate('film1');
  gsap.delayedCall(0.55, () => { $('loader').classList.add('done'); document.body.classList.add('ready'); lenis.start(); });
  clips.s.rest().then(() => clips.a.rest()).then(() => clips.b.rest()).then(() => clips.c.rest());

  // the 3D world loads behind the film
  loadWorld()
    .then(async () => {
      await S.unitsInit();
      S.villaInit(); furnitureInit(); E.engInit(); TL.tlInit(); FM.fmInit();
      worldReady = true;
      D.diveLoad(); // shader + images for the dive, while the visitor is still in chapter I
      pendingEnter?.(); pendingEnter = null;
    })
    .catch((err) => { console.error(err); $('modelWait').querySelector('span').textContent = 'Could not load the 3D model. Please refresh.'; });
});

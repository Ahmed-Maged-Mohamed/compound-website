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
import { applyLang, getLang, t, onLang, fmtNum } from './i18n.js';
import { clips, seqClips, setFilm, drawFilm, filmRest, film, filmMobile, filmSmall } from './film.js';
import PRELOAD from 'virtual:preload';
import * as E from './engineering.js';
import * as V from './villa.js';
import * as Nav from './nav.js';
import * as G from './gallery.js';
import * as W from './works.js';
import * as RL from './roles.js';
import './i18n_meet.js';
import * as MT from './meet.js';
import { stepsInit, stepsUpdate, stepsReset, stepsFit } from './steps.js';
import * as J from './journey.js';
import * as Auto from './autoplay.js';

gsap.registerPlugin(ScrollTrigger);
const $ = (id) => document.getElementById(id);
applyLang(getLang());
$('langBtn').addEventListener('click', () => applyLang(getLang() === 'en' ? 'ar' : 'en'));

// smooth scrolling synced with GSAP
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // visitor asked for less motion
const lenis = new Lenis({ lerp: calm ? 1 : 0.09, smoothWheel: !calm });
lenis.on('scroll', ScrollTrigger.update);
lenis.on('scroll', ({ scroll, limit }) => { if (scroll > 60) document.body.dataset.scrolled = '1'; else delete document.body.dataset.scrolled; Nav.setProgress(scroll / (limit || 1)); });
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.getAttribute('href').slice(1); if (!id) return;
  e.preventDefault();
  if (id in SECTIONS) goTo(id); else lenis.scrollTo('#' + id, { duration: calm ? 0 : 1.8, immediate: calm });
});

// ---------- sections ----------
// layer: 'film' (scroll film canvas) | 'still' (the section brings its own renders) | 'live' (aerial render + model markers)
const SECTIONS = {
  // One page in four parts, one per audience (27 Nov restructure): each section answers a question that role asks.
  // I home buyer · II developer · III consultant · IV contractor · V operator · VI the AI at work · VII the next step
  film1: { ch: 1, layer: 'film', seq: 'film1' },
  morph: { ch: 1, layer: 'film', seq: 'morph', progress: morph },
  units: { ch: 1, layer: 'live', enter: () => S.unitsEnter(), leave: () => S.unitsLeave() },
  villa: { ch: 1, layer: 'still', warm: ['/villa/a_dusk.jpg', '/villa/d_dusk.jpg'], enter: V.villaEnter, progress: V.villaProgress, leave: V.villaLeave },
  track: { ch: 1, layer: 'live', enter: () => TL.trackEnter(), leave: () => TL.trackLeave() },
  gallery: { ch: 1, layer: 'still', warm: ['/gallery/air.jpg', '/villa/a_dusk.jpg'], enter: G.galleryEnter, progress: G.galleryProgress, leave: G.galleryLeave },
  film2: { ch: 1, layer: 'film', seq: 'film2' },
  overview: { ch: 2, layer: 'still', warm: ['/aerial/day.jpg'], enter: RL.ovEnter },
  d5: { ch: 2, layer: 'live', enter: () => TL.tlEnter('d5') },
  decisions: { ch: 2, layer: 'still', warm: ['/work/clash/v1_beam.webp'], enter: RL.decEnter },
  engineering: { ch: 3, layer: 'film', seq: 'eng', enter: E.engEnter, leave: E.engLeave },
  design: { ch: 3, layer: 'still', enter: MT.dsEnter, progress: MT.dsProgress },      // the consultant's drawings + specification
  coord: { ch: 3, layer: 'still', warm: ['/work/clash/v0_all.webp'], enter: W.clEnter, progress: W.clProgress },
  sheets: { ch: 3, layer: 'still', enter: W.shEnter, progress: W.shProgress, leave: W.shLeave },
  certify: { ch: 3, layer: 'still', warm: ['/eng/structure.jpg'], enter: RL.cerEnter },
  inspections: { ch: 3, layer: 'still', warm: ['/work/qs/s2.webp'], enter: RL.insEnter },
  d4: { ch: 4, layer: 'live', enter: () => TL.tlEnter('d4') },
  buildwork: { ch: 4, layer: 'still', warm: ['/work/clash/v3_slab.webp'], enter: RL.bwEnter },
  qs: { ch: 4, layer: 'still', warm: ['/work/qs/s0.webp'], enter: W.qsEnter, progress: W.qsProgress },
  boq: { ch: 4, layer: 'still', enter: MT.xlEnter, progress: MT.xlProgress, leave: MT.xlLeave },  // the Excel workbook
  ipc: { ch: 4, layer: 'still', warm: ['/work/site_pour.jpg'], enter: W.ipcEnter, leave: W.ipcLeave },
  // V · the operator, after handover (review meeting 27 Nov: facility management was too thin)
  fm: { ch: 5, layer: 'live', enter: () => FM.fmEnter(), leave: () => FM.fmLeave() },
  twin: { ch: 5, layer: 'live', enter: () => TW.twinEnter(), leave: () => TW.twinLeave() },
  assets: { ch: 5, layer: 'still' },   // asset intelligence: the AI agent on the digital twin (TEKNORA recording)
  maint: { ch: 5, layer: 'still', warm: ['/aerial/night.jpg'], enter: MT.mtEnter, leave: MT.mtLeave },
  ops: { ch: 5, layer: 'still', warm: ['/aerial/night.jpg'], enter: MT.opEnter, progress: MT.opProgress },
  leasing: { ch: 5, layer: 'still' },  // leases drive occupancy (TEKNORA recording)
  films: { ch: 6, layer: 'still', enter: RL.fsEnter },  // VI · the AI at work: every film on one player
  why: { ch: 6, layer: 'still', warm: ['/aerial/day.jpg'], enter: MT.whyEnter },
  contact: { ch: 7, layer: 'film', seq: 'film2', hold: 1 },
};
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
let current = null, shown = null, worldReady = false, pendingEnter = null, cardTimer = null, jumping = false;
let ORDER = Object.keys(SECTIONS); // the visitor's path (journey.js); every section until one is chosen
let triggers = [];

// The map layer (three.js, the model, unit picker, timeline, FM) is its own chunk (live.js). It loads behind the
// film, and only when the visitor's path has a map screen.
let world = { paused: true }, S = null, TL = null, FM = null, TW = null, liveLoading = null;
function loadLive() {
  return liveLoading ??= import('./live.js').then(async (m) => {
    ({ S, TL, FM, TW } = m);
    m.world.paused = world.paused; world = m.world;
    if (import.meta.env.DEV) window.__w = world;
    m.start();
    await m.loadWorld();
    await S.unitsInit();
    TL.tlInit(); FM.fmInit(); TW.twinInit();
    // draw the map once now, behind the opening screen: shaders compile and buffers upload here, not on the
    // first frame of the map screen (that was a 0.3 s freeze)
    try { world.renderer.render(world.scene, world.camera); } catch (e) { /* the map still draws on its own screen */ }
    worldReady = true;
    pendingEnter?.(); pendingEnter = null;
  }).catch((err) => { console.error(err); $('modelWait').querySelector('span').textContent = t('modelFail'); });
}
// Get the next screen ready while the visitor is still on this one: the first frames of its film, its first pictures.
function warm(id) {
  const s = SECTIONS[id]; if (!s || s.warmed) return; s.warmed = true;
  if (s.seq && s.hold == null) seqClips(s.seq).forEach((c) => c.prime());
  (s.warm || []).forEach((u) => { new Image().src = u; });
  if (s.layer === 'live') loadLive();
}

function setChapter(ch, announce) {
  document.body.dataset.ch = ch;
  if (J.role) J.setStep(shown);
  $('chNum').textContent = ROMAN[ch]; $('chName').textContent = t('ch' + ch);
  $('stripNo').textContent = ROMAN[ch]; $('stripName').textContent = t('aud' + ch); document.body.dataset.aud = ch; // the top bar names the part you are in
  if (!announce) return;
  $('vcNum').textContent = ROMAN[ch]; $('vcTitle').textContent = t('ch' + ch); $('vcSub').textContent = t('sub' + ch);
}
onLang(() => { if (shown) setChapter(SECTIONS[shown].ch, false); requestAnimationFrame(stepsFit); }); // Arabic text runs longer or shorter

// `current` is the section the scroll position is in; `shown` is the one on screen. They differ while a wipe or
// chapter card is closing: the old section stays exactly as it was until it is covered, then swap() changes everything.
function activate(id) {
  if (current === id) return;
  const next = SECTIONS[id], from = SECTIONS[shown], prevId = shown, prev = from;
  const newChapter = from && from.ch !== next.ch && J.role === 'all'; // paths use the quick wipe only
  current = id; pendingEnter = null;
  if (shown === id) { // came back before the cover closed: nothing to change
    clearTimeout(cardTimer); $('wipe').className = ''; $('veil').classList.remove('on', 'titled', 'lift'); Nav.setActive(id); return;
  }
  if (next.seq) {
    const cs = seqClips(next.seq), last = cs[cs.length - 1];
    if (next.hold != null) last.one(last.n - 1); // a held frame (contact): one picture, not the whole clip
    else afterLoad.then(() => cs.reduce((p, c) => p.then(() => c.rest()), Promise.resolve()));
  }
  if (next.layer === 'live') loadLive();
  warm(ORDER[ORDER.indexOf(id) + 1]);

  // cut = the screen is covered (wipe, card): switch instantly, so the cover opens on the new section already in place
  const swap = (cut) => {
    if (current !== id || shown === id) return;
    if (cut) { document.body.classList.add('cut'); requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('cut'))); }
    const old = SECTIONS[shown];
    if (['d4', 'd5', 'track'].includes(shown) && id !== 'd4' && id !== 'd5' && worldReady) TL.tlLeave();
    if (old && (old.layer !== 'live' || worldReady)) old.leave?.();
    shown = id;
    document.querySelectorAll('.sec').forEach((el) => el.classList.remove('active'));
    setChapter(next.ch, false);
    document.body.dataset.layer = next.layer;
    if (next.layer !== 'film') filmRest(); // free the decoded film frames while another layer is on screen
    $(id).classList.add('active');
    world.paused = next.layer !== 'live';
    if (next.layer !== 'live') { next.enter?.(); $('modelWait').classList.add('hidden'); return; }
    const go = () => { if (shown !== id) return; $('modelWait').classList.add('hidden'); next.enter?.(); };
    if (worldReady) go(); else { $('modelWait').classList.remove('hidden'); pendingEnter = go; }
  };
  if (newChapter) { $('vcNum').textContent = ROMAN[next.ch]; $('vcTitle').textContent = t('ch' + next.ch); $('vcSub').textContent = t('sub' + next.ch); }

  if (id !== 'film1' && lastG !== 1) portal(1);
  Nav.setActive(id); stepsReset(id);
  const veil = $('veil'), wipe = $('wipe');
  clearTimeout(cardTimer);
  // the picture settles in (a small push-out) every time the section changes
  const settle = () => { if (calm || id === 'film1') return; document.body.classList.remove('settle'); void document.body.offsetWidth; document.body.classList.add('settle'); };
  if (jumping || !prev) { swap(!!prev); return; } // a menu jump brings its own cover
  if (newChapter && !calm) { // chapter card covers the switch, then lifts like a curtain
    wipe.className = ''; veil.classList.remove('lift'); veil.classList.add('on', 'titled');
    cardTimer = setTimeout(() => {
      swap(true); settle();
      cardTimer = setTimeout(() => { veil.classList.add('lift'); cardTimer = setTimeout(() => veil.classList.remove('on', 'titled', 'lift'), 760); }, 560);
    }, 560);
  } else if (!calm) { // same chapter: a quick wipe in the direction of travel
    veil.classList.remove('on', 'titled', 'lift');
    wipe.className = ''; wipe.dataset.dir = ORDER.indexOf(id) > ORDER.indexOf(prevId) ? 'down' : 'up'; void wipe.offsetWidth; wipe.classList.add('in');
    cardTimer = setTimeout(() => { swap(true); settle(); wipe.className = 'out'; cardTimer = setTimeout(() => { wipe.className = ''; }, 460); }, 300);
  } else if (newChapter) { // reduced motion: the part card still marks the split between audiences, shown still, no curtain
    wipe.className = ''; veil.classList.remove('lift'); veil.classList.add('on', 'titled'); swap(true);
    cardTimer = setTimeout(() => veil.classList.remove('on', 'titled'), 1400);
  } else { veil.classList.remove('on', 'titled', 'lift'); swap(); }
}

// Go to a section from the rail, the menu or a link. Next door: scroll there. Further: cover, jump, uncover,
// so the sections in between do not flash past.
function goTo(id) {
  if (!ORDER.includes(id)) return;
  const el = $(id), y = el.offsetTop + (id === 'film1' ? 0 : 2);
  const gap = Math.abs(ORDER.indexOf(id) - ORDER.indexOf(current));
  if (id === current) { lenis.scrollTo(y, { duration: calm ? 0 : 1.2, immediate: calm }); return; }
  if (calm) { jumping = true; lenis.scrollTo(y, { immediate: true, force: true }); ScrollTrigger.update(); activate(id); jumping = false; return; }
  if (gap === 1 && Math.abs(y - lenis.scroll) < innerHeight * 3) { lenis.scrollTo(y, { duration: 1.5 }); return; }
  const veil = $('veil'), ch = SECTIONS[id].ch;
  clearTimeout(cardTimer); $('wipe').className = '';
  if (J.role && J.role !== 'all') { $('vcNum').textContent = fmtNum(ORDER.indexOf(id) + 1); $('vcTitle').textContent = J.title(id); $('vcSub').textContent = J.goal(id); }
  else { $('vcNum').textContent = ROMAN[ch]; $('vcTitle').textContent = t('nav_' + id); $('vcSub').textContent = t('ch' + ch); }
  veil.classList.remove('lift'); veil.classList.add('on', 'titled');
  jumping = true;
  cardTimer = setTimeout(() => {
    lenis.scrollTo(y, { immediate: true, force: true }); ScrollTrigger.update();
    activate(id); // straight to the target, whatever the scroll triggers said on the way
    document.body.classList.remove('settle'); void document.body.offsetWidth; if (id !== 'film1') document.body.classList.add('settle');
    cardTimer = setTimeout(() => { jumping = false; veil.classList.add('lift'); cardTimer = setTimeout(() => veil.classList.remove('on', 'titled', 'lift'), 760); }, 520);
  }, 520);
}

const progressOf = (id) => {
  const r = $(id).getBoundingClientRect();
  return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
};

// Lay the page out for the current path: the path's sections in its order, the others taken out of the page.
function layout() {
  const main = document.querySelector('main');
  Object.keys(SECTIONS).forEach((id) => $(id).classList.toggle('off', !ORDER.includes(id)));
  ORDER.forEach((id) => main.appendChild($(id)));
  document.body.dataset.path = ORDER.join(' '); // CSS hides links to sections that are not on the path
  triggers.forEach((tr) => tr.kill());
  triggers = ORDER.map((id) => ScrollTrigger.create({ trigger: $(id), start: 'top 55%', end: 'bottom 45%', onToggle: (self) => self.isActive && !jumping && activate(id) }));
  lenis.resize?.(); ScrollTrigger.refresh();
}

// ---------- the page: one path through all four parts ----------
// Contact speaks to buyers about a visit, and to professionals about their own project.
function contactCopy() {
  const pro = J.isPro();
  document.querySelector('#contact h2').dataset.i18nHtml = pro ? 'cTitlePro' : 'cTitle';
  document.querySelector('#contact .muted').dataset.i18n = pro ? 'cLeadPro' : 'cLead';
  document.querySelector('label[for=leadUnit]').dataset.i18n = pro ? 'cUnitPro' : 'cUnit';
  $('leadUnit').dataset.i18nPh = pro ? 'cUnitPhPro' : 'cUnitPh';
  document.querySelectorAll('a.btn[href="#contact"]').forEach((a) => { a.dataset.i18n = pro ? 'ctaPro' : 'cta'; });
  applyLang(getLang());
}
let journeyNo = 0;
function startJourney(r) {
  const my = ++journeyNo;
  Auto.pause(false);
  jumping = true; // the scroll triggers stay quiet while the page is rebuilt under the cover
  J.setRole(r); ORDER = J.steps;
  Object.values(SECTIONS).forEach((s) => { s.warmed = false; });
  layout(); contactCopy();
  Nav.setOrder(ORDER, r === 'all');
  // the map (three.js + model + aerial pictures, ~7 MB) waits until the opening film is in, so the two do not
  // share the connection; the screen before the map warms it anyway (warm), and it never waits more than 25 s
  // cover with the path's card (role, number of screens, the route), go to its start, uncover, then play by itself
  const veil = $('veil');
  clearTimeout(cardTimer); $('wipe').className = '';
  $('vcNum').textContent = ROMAN[1]; $('vcTitle').textContent = t('ch1'); $('vcSub').textContent = t('sub1');
  veil.classList.remove('lift'); veil.classList.add('on', 'titled', 'route');
  cardTimer = setTimeout(() => {
    const t0 = performance.now();
    lenis.start(); lenis.scrollTo(0, { immediate: true, force: true }); ScrollTrigger.update();
    if (current === ORDER[0]) J.setStep(current); else activate(ORDER[0]);
    primed.then(() => { // the card stays until the first film frames are in
      if (my !== journeyNo) return;
      cardTimer = setTimeout(() => {
        jumping = false; veil.classList.add('lift');
        cardTimer = setTimeout(() => { veil.classList.remove('on', 'titled', 'lift', 'route'); if (!calm) Auto.play(); }, 760);
      }, Math.max(0, 1300 - (performance.now() - t0)));
    });
  }, calm ? 0 : 560);
}
function choosePath() { Auto.pause(false); $('menuBtn').click(); } // the part name in the top bar opens the menu

// ---------- transformation: drawing -> structure -> home (text follows the film) ----------
let moStage = -1;
function morph(p) {
  // the column-free clips (Manus/Seedance, 27 Nov) are paced evenly: the concrete shows from a third of the way in
  const st = p > 0.62 ? 2 : p > 0.22 ? 1 : 0;
  if (st === moStage) return;
  moStage = st; const d = t('mo')[st];
  $('moTitle').innerHTML = d[0]; $('moLine').textContent = d[1];
  document.querySelectorAll('#moSteps li').forEach((li, i) => li.classList.toggle('on', i <= st));
  const c = $('moTitle').parentElement; c.classList.remove('in'); void c.offsetWidth; c.classList.add('in');
}
onLang(() => { moStage = -1; });

// ---------- the space portal (start of the site) ----------
// The film canvas is clipped to a rounded window floating over a dim view of space; it tilts toward the pointer,
// and grows to fill the screen as the dive starts. Click it (or scroll) to fall to the compound.
const filmEl = $('film'), spaceEl = $('space'), pBtn = $('portalBtn');
spaceEl.src = `/film/24fps/s${filmSmall ? '-m' : ''}/001.webp`;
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
pBtn.addEventListener('click', () => { const el = $('film1'); lenis.scrollTo(el.offsetTop + (el.offsetHeight - innerHeight) * 0.215, calm ? { immediate: true } : { duration: 5.5, easing: (x) => x * x * (3 - 2 * x) }); });

// film + captions + slate, every frame
const caps = {};
document.querySelectorAll('.film-sec').forEach((sec) => { caps[sec.id] = [...sec.querySelectorAll('.cap')].map((el) => ({ el, a: +el.dataset.in, b: +el.dataset.out })); });
let slateTxt = '';
gsap.ticker.add(() => {
  const s = SECTIONS[shown]; if (!s) return;
  const L = document.body.dataset.layer;
  const sp = progressOf(shown);
  stepsUpdate(shown, sp); // side panels open one block at a time
  if (J.role) J.setBar(shown, sp);
  if (s.layer === 'film') {
    const p = s.hold ?? sp;
    setFilm(s.seq, p); drawFilm(); s.progress?.(p);
    portal(shown === 'film1' ? p : 1);
    (caps[shown] || []).forEach((c) => {
      const o = Math.min(1, Math.max(0, (p - c.a) / 0.035), Math.max(0, (c.b - p) / 0.035));
      c.el.style.opacity = o; c.el.style.transform = calm ? '' : `translate3d(0,${(1 - o) * 26}px,0)`;
      c.el.style.pointerEvents = o > 0.5 ? '' : 'none';
    });
  }
  if (s.layer === 'still' && s.progress) s.progress(sp);
  const txt = L === 'film' ? `${String(film.frame).padStart(3, '0')} / ${String(film.total).padStart(3, '0')}` : L === 'live' ? t('slModel') : '';
  const mode = t(L === 'film' ? 'slFilm' : L === 'live' ? 'slLive' : 'slStill');
  if (txt + mode !== slateTxt) { slateTxt = txt + mode; $('slInfo').textContent = txt; $('slMode').textContent = mode; }
});

// lead form -> WhatsApp (set the sales number here)
const WHATSAPP = ''; // e.g. '2010XXXXXXXX'
$('leadForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const msg = `MASAR 1 — ${t('cMsg')}${J.role ? ` · ${J.roleName()}` : ''}\n${f.get('name')}\n${f.get('phone')}\n${f.get('unit') || ''}`;
  window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
});

// ---------- boot: film first, 3D in the background ----------
const num = { v: 0 };
const setLoad = (f) => gsap.to(num, { v: f * 100, duration: 0.4, overwrite: true, onUpdate: () => { $('loadnum').textContent = Math.round(num.v); $('loadbar').style.transform = `scaleX(${num.v / 100})`; } });

V.villaInit(); E.engInit(); G.galleryInit(); W.worksInit(); RL.rolesInit(); MT.howInit(); MT.meetInit(); stepsInit();
Nav.navInit({ sections: SECTIONS, goTo: (id) => { Auto.pause(false); goTo(id); }, onMenu: (open) => { if (open) { Auto.pause(false); lenis.stop(); } else lenis.start(); }, onPaths: choosePath, titleOf: (id) => J.title(id) });
J.journeyInit({ ids: Object.keys(SECTIONS), estimateOf: (id) => Auto.estimate(id), pick: startJourney });
Auto.autoInit({ lenis, order: () => ORDER, current: () => current || ORDER[0], layer: (id) => SECTIONS[id].layer, onState: (on, byUser) => J.setAuto(on, byUser) });
$('jhPlay').addEventListener('click', Auto.toggle);
$('jhPrev').addEventListener('click', () => Auto.skip(() => Nav.step(-1)));
$('jhNext').addEventListener('click', () => Auto.skip(() => Nav.step(1)));
const nums = () => document.querySelectorAll('[data-num]').forEach((el) => { el.textContent = fmtNum(+el.dataset.num); });
nums(); onLang(nums);
// a film opened full screen: the tour, the page scroll and the 3D map behind it all stop until it closes
addEventListener('masar:modal', (e) => { if (e.detail) { Auto.pause(false); lenis.stop(); world.paused = true; } else { lenis.start(); world.paused = SECTIONS[shown]?.layer !== 'live'; } });
lenis.stop();
// Loading.
// 1. The opening screen stays up until the core is in: the opening dive (every 4th frame), a first pass of the rest
//    of the arrival film and of the room film, and the map. It never waits more than GATE_MAX.
// 2. Nothing else is requested until the page's load event has fired, so the browser tab stops showing "loading".
// 3. Then the film on screen loads in full, and everything else downloads quietly in page order: three files at a
//    time, waiting while a film is playing, the page is moving or the tab is hidden (playback and scrolling never
//    fight the downloads).
// 4. public/sw.js keeps it all on the device, so the next visit opens at once.
let revealed = false;
const GATE_MAX = 25000;
const net = navigator.connection || {}, lean = !!net.saveData || /(^|-)(2g|3g)$/.test(net.effectiveType || '');
const every = (c, step) => { const r = []; for (let i = 0; i < c.n; i += step) r.push(i); if (!r.includes(c.n - 1)) r.push(c.n - 1); return r; };
const pool = (fns, conc, each) => { let k = 0; return Promise.all(Array.from({ length: conc }, async () => { while (k < fns.length) { const f = fns[k++]; await f(); each?.(); } })); };
const gateFrames = [
  ...['s', 'sa'].flatMap((id) => every(clips[id], 4).map((i) => () => clips[id].one(i))),
  ...['a', 'ab', 'b'].flatMap((id) => every(clips[id], 8).map((i) => () => clips[id].one(i))),
  ...['m1', 'm2'].flatMap((id) => every(clips[id], 16).map((i) => () => clips[id].one(i))),
];
const MAP_UNITS = 30; // the map counts as this many frames on the progress bar
let gDone = 0; const gTotal = gateFrames.length + MAP_UNITS;
const tick = (n = 1) => { gDone += n; if (!revealed) setLoad(Math.min(0.99, gDone / gTotal)); };
const core = Promise.all([pool(gateFrames, 8, tick), loadLive().then(() => tick(MAP_UNITS))]);
const primed = Promise.race([core, new Promise((r) => setTimeout(r, GATE_MAX))]);
// the load event, or 5 s after the opening screen lifts if something keeps it from firing
const pageLoaded = new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true })));
const afterLoad = primed.then(() => Promise.race([pageLoaded, new Promise((r) => setTimeout(r, 5000))]));
const reveal = () => { revealed = true; setLoad(1); return new Promise((res) => gsap.delayedCall(0.5, () => { $('loader').classList.add('done'); document.body.classList.add('ready'); res(); })); };
clips.s.one(0).then(() => {
  layout();
  if (!current) activate('film1');
  // no chooser page: straight into the view named by the link (?for=consultant), or the default view
  primed.then(reveal).then(() => startJourney(J.savedRole()));
});
const img = (u) => new Promise((r) => { const i = new Image(); i.decoding = 'async'; i.onload = i.onerror = r; i.src = u; });
const files = (dirs, test) => dirs.flatMap((d) => PRELOAD[d] || []).filter(test);
const filmPlaying = () => [...document.querySelectorAll('#filmBox video, #films video')].some((v) => !v.paused && !v.ended);
// ... and while the page is moving (a visitor scrolling, or the tour): measured on the live site, downloads running
// during a scroll film cost a 50-100 ms hiccup about once a second, with nothing blocking in the page's own code.
let lastMove = 0;
lenis.on('scroll', () => { lastMove = performance.now(); });
const quiet = async () => { while (document.hidden || filmPlaying() || performance.now() - lastMove < 700) await new Promise((r) => setTimeout(r, 350)); };
const gently = (fns) => pool(fns.map((f) => async () => { await quiet(); await f(); }), 3);
async function preloadRest() {
  await afterLoad;
  for (const id of ['s', 'sa', 'a', 'ab', 'b', 'm1', 'm2']) await clips[id].rest(quiet);        // the opening films, every frame
  const pics = (u) => /\.(jpe?g|webp|png)$/i.test(u) && !(lean && /_full\./.test(u));
  await gently(files(['villa', 'gallery', 'aerial'], pics).map((u) => () => img(u)));            // part I pictures
  await clips.c.rest(quiet);                                                                      // the evening film
  await gently(files(['data'], (u) => u.endsWith('.json')).map((u) => () => fetch(u).catch(() => {})));
  await gently(files(['eng', 'work'], pics).map((u) => () => img(u)));                            // engineering, sheets, stills, posters
  await clips.e.rest(quiet);                                                                      // the engineering film
  if (filmSmall) return; // phones, slow or data-saving links: videos load when played, not ahead (mobile data)
  // the short films (720p) and the site loop; the full 1080p films stream when played
  await gently(files(['work'], (u) => u.endsWith('.mp4') && !u.includes('/films/') && !u.includes('_hd')).map((u) => () => fetch(u).then((r) => r.blob()).catch(() => {})));
}
const film1Loaded = preloadRest();
// registered as soon as the opening screen lifts (not on 'load', which the background downloads keep delaying),
// so the background downloads of this first visit are kept too
if ('serviceWorker' in navigator && !import.meta.env.DEV) primed.then(() => navigator.serviceWorker.register(`/sw.js?v=${__BUILD__}`).catch(() => {}));

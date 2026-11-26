// Sections 3 + 4: 4D construction simulation and 5D cost, sharing one timeline.
import * as THREE from 'three';
import gsap from 'gsap';
import { world, flyTo, pick, isMobile } from './world.js';
import { t, fmtNum, getLang, onLang } from './i18n.js';
import { BATCHES, TOTAL_MONTHS, RATES, STEPS, fmtMonth } from './data/project.js';
import { sale, overUI } from './sale.js';

const groups = {}; // batch id -> [{node, base, mats}]
let month = 0, mode = 'planned', finishK = 1, playing = false, active = null; // active: 'd4' | 'd5' | null
let trees = null, lamps = [];
const mProg = new THREE.MeshStandardMaterial({ color: 0xff9a3d, roughness: 0.6, transparent: true, opacity: 0.92 });
const mLate = new THREE.MeshStandardMaterial({ color: 0xe8615a, roughness: 0.6, transparent: true, opacity: 0.92 });
const mSel = new THREE.MeshStandardMaterial({ color: 0xe7b46a, emissive: 0x6a4a18, roughness: 0.5 });
let selBatch = null;

const el = (id) => document.getElementById(id);
const smooth = (p) => p * p * (3 - 2 * p);

export function tlInit() {
  world.batchesRoot.traverse((o) => {
    if (!o.isMesh) return;
    let n = o; while (n && !n.userData.batch && n.parent) n = n.parent;
    const id = n.userData.batch || (o.name.match(/^(B\d\d|SVC)/) || [])[1];
    if (!id) return;
    o.geometry.computeBoundingBox();
    (groups[id] ||= []).push({ node: o, base: o.geometry.boundingBox.min.y, mat: o.material, pos: o.position.clone() });
  });
  world.site.traverse((o) => {
    if (o.name === 'TREES') trees = o;
    if (/Lamp/i.test(o.name) && o.isMesh) lamps.push(o);
  });
  // costs per batch from the real villa list (GFA) x sample rate
  BATCHES.forEach((b) => {
    const vs = sale.units.filter((u) => u.batch === b.id);
    b.villas = vs.length;
    b.gfa = vs.reduce((s, u) => s + (u.gfa || RATES.villaArea), 0);
    b.base = b.id === 'SVC' ? RATES.infraCost : b.gfa * RATES.buildRate;
  });

  const tl = el('tl');
  tl.max = TOTAL_MONTHS; tl.addEventListener('input', () => { stop(); setMonth(+tl.value); });
  el('play').addEventListener('click', () => (playing ? stop() : play()));
  document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('[data-mode]').forEach((x) => x.classList.toggle('on', x === b));
    mode = b.dataset.mode; setMonth(month);
  }));
  document.querySelectorAll('#finishChips .chip').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('#finishChips .chip').forEach((x) => x.classList.toggle('on', x === b));
    const from = { k: finishK };
    gsap.to(from, { k: +b.dataset.k, duration: 0.8, onUpdate: () => { finishK = from.k; drawCurve(); updateMoney(); } });
  }));
  // gantt
  const g = el('gantt');
  g.innerHTML = BATCHES.map((b, i) => `<i data-b="${b.id}" style="left:${(b.start / TOTAL_MONTHS) * 100}%;width:${(b.dur / TOTAL_MONTHS) * 100}%;top:${(i % 12) * 2.8}px"></i>`).join('') + '<b id="gNow"></b>';
  document.querySelectorAll('#stepDots').forEach((d) => { d.innerHTML = '<i></i>'.repeat(15); });
  addEventListener('click', onClick);
  onLang(() => { setMonth(month); if (selBatch) showBatch(selBatch); });
  setMonth(TOTAL_MONTHS);
}

const bp = (b, m, which = mode) => {
  const s = b.start + (which === 'actual' ? b.delay * 0.5 : 0), d = b.dur + (which === 'actual' ? b.delay * 0.5 : 0);
  return THREE.MathUtils.clamp((m - s) / d, 0, 1);
};

export function setMonth(m) {
  month = m; el('tl').value = m;
  let building = 0, done = 0, late = 0;
  BATCHES.forEach((b) => {
    const p = bp(b, m), pPlan = bp(b, m, 'planned');
    const isLate = mode === 'actual' && p < pPlan - 0.04;
    if (p > 0 && p < 1) building++; if (p >= 1) done++; if (isLate) late++;
    const bar = document.querySelector(`#gantt [data-b="${b.id}"]`);
    if (bar) bar.className = isLate ? 'late' : p >= 1 ? 'done' : p > 0 ? 'prog' : '';
    (groups[b.id] || []).forEach((g) => {
      const n = g.node;
      if (p <= 0) { n.visible = false; return; }
      n.visible = true;
      // grow from the base: structure rises during the first 70%, finishes the rest
      const s = Math.max(0.02, smooth(Math.min(1, p / 0.7)));
      n.scale.y = s; n.position.y = g.pos.y + g.base * (1 - s);
      n.material = selBatch === b.id ? mSel : p >= 1 ? g.mat : isLate ? mLate : mProg;
    });
  });
  const svcDone = bp(BATCHES[0], m) >= 1;
  lamps.forEach((l) => { l.visible = svcDone; });
  if (trees) trees.visible = m > TOTAL_MONTHS * 0.55;
  el('tlDate').textContent = fmtMonth(m, getLang());
  el('tlInfo').textContent = `${t('month')} ${fmtNum(Math.floor(m))}/${fmtNum(TOTAL_MONTHS)} · ${fmtNum(done)} ✓ · ${fmtNum(building)} ⚒${late ? ` · ${fmtNum(late)} ⚠` : ''}`;
  el('gNow').style.left = (m / TOTAL_MONTHS) * 100 + '%';
  // typical villa step for the first batch under construction
  const cur = BATCHES.find((b) => b.id !== 'SVC' && bp(b, m) > 0 && bp(b, m) < 1);
  const idx = cur ? Math.min(14, Math.floor(bp(b2(cur), m) * 15)) : m >= TOTAL_MONTHS - 1 ? 14 : -1;
  el('stepName').textContent = cur ? `${cur.id} · ${STEPS[getLang()][idx]}` : idx === 14 ? STEPS[getLang()][14] + ' ✓' : '—';
  document.querySelectorAll('#stepDots i').forEach((d, i) => d.classList.toggle('on', i <= idx));
  updateMoney(); drawCurve();
  if (selBatch) showBatch(selBatch, true);
}
const b2 = (b) => b;

// ----- 5D -----
const spentAt = (m, which = mode) => BATCHES.reduce((s, b) => s + b.base * (b.id === 'SVC' ? 1 : finishK) * smooth(bp(b, m, which)), 0);
const totalCost = () => BATCHES.reduce((s, b) => s + b.base * (b.id === 'SVC' ? 1 : finishK), 0);
const money = (v) => (getLang() === 'ar' ? `${fmtNum(v / 1e9, 2)} مليار ج.م` : `EGP ${fmtNum(v / 1e9, 2)} bn`);
function updateMoney() {
  el('costNow').textContent = money(spentAt(month));
  el('costOf').textContent = `${t('of')} ${money(totalCost())}`;
}
function drawCurve() {
  const c = el('scurve'); const x = c.getContext('2d'); const W = c.width, H = c.height, pad = 24;
  x.clearRect(0, 0, W, H);
  const tot = totalCost();
  const X = (m) => pad + (m / TOTAL_MONTHS) * (W - pad * 2), Y = (v) => H - pad - (v / tot) * (H - pad * 2);
  x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(pad, Y((tot * i) / 4)); x.lineTo(W - pad, Y((tot * i) / 4)); x.stroke(); }
  const line = (which, color, dash) => {
    x.setLineDash(dash); x.strokeStyle = color; x.lineWidth = 2.5; x.beginPath();
    for (let m = 0; m <= TOTAL_MONTHS; m += 0.5) { const v = spentAt(m, which); m ? x.lineTo(X(m), Y(v)) : x.moveTo(X(m), Y(v)); }
    x.stroke(); x.setLineDash([]);
  };
  line('planned', 'rgba(244,239,230,.55)', [6, 5]);
  if (mode === 'actual') line('actual', '#e8615a', []);
  // filled progress to now
  x.fillStyle = 'rgba(231,180,106,.18)'; x.beginPath(); x.moveTo(X(0), Y(0));
  for (let m = 0; m <= month; m += 0.5) x.lineTo(X(m), Y(spentAt(m)));
  x.lineTo(X(month), Y(0)); x.closePath(); x.fill();
  x.fillStyle = '#d2a763'; x.beginPath(); x.arc(X(month), Y(spentAt(month)), 5, 0, 7); x.fill();
  x.fillStyle = 'rgba(244,239,230,.6)'; x.font = '11px Geist Mono, monospace'; x.fillText('S-curve', pad, 14);
}

// ----- picking a batch -----
function onClick(e) {
  if (!active || overUI(e)) return;
  const meshes = Object.values(groups).flat().map((g) => g.node).filter((n) => n.visible);
  const hit = pick(e.clientX, e.clientY, meshes);
  if (!hit) return;
  const id = Object.keys(groups).find((k) => groups[k].some((g) => g.node === hit.object));
  if (id) { selBatch = id; setMonth(month); showBatch(id); }
}
function showBatch(id, quiet) {
  const b = BATCHES.find((x) => x.id === id); const card = el('batchCard');
  if (!b) return;
  const p = bp(b, month);
  const types = {}; sale.units.filter((u) => u.batch === id).forEach((u) => { types[u.type] = (types[u.type] || 0) + 1; });
  card.innerHTML = `<button class="close">×</button><p class="eyebrow">${t('batch')}</p><h3>${id}</h3>
    <dl>
      <div><dt>${t('units')}</dt><dd>${fmtNum(b.villas)}</dd></div>
      <div><dt>${t('area')}</dt><dd>${fmtNum(b.gfa)} m²</dd></div>
      <div><dt>${t('start')}</dt><dd>${fmtMonth(b.start + (mode === 'actual' ? b.delay * 0.5 : 0), getLang())}</dd></div>
      <div><dt>${t('end')}</dt><dd>${fmtMonth(b.start + b.dur + (mode === 'actual' ? b.delay : 0), getLang())}</dd></div>
      <div><dt>${t('progress')}</dt><dd>${fmtNum(p * 100)}%</dd></div>
      <div><dt>${t('cost')}</dt><dd>${money(b.base * (id === 'SVC' ? 1 : finishK))}</dd></div>
      <div style="grid-column:1/-1"><dt>${t('type')}</dt><dd>${Object.entries(types).map(([k, v]) => `${k} × ${fmtNum(v)}`).join('<br>') || '—'}</dd></div>
    </dl>`;
  if (active === 'd5' || active === 'd4') card.classList.remove('hidden');
  card.querySelector('.close').onclick = () => { card.classList.add('hidden'); selBatch = null; setMonth(month); };
  if (!quiet) card.style.animation = 'none', card.offsetWidth, card.style.animation = '';
}

// ----- play -----
let playTween = null;
function play() {
  playing = true; el('play').textContent = '❚❚';
  if (month >= TOTAL_MONTHS - 0.1) setMonth(0);
  const o = { m: month };
  playTween = gsap.to(o, { m: TOTAL_MONTHS, duration: (TOTAL_MONTHS - month) * 0.32, ease: 'none', onUpdate: () => setMonth(o.m), onComplete: stop });
}
function stop() { playing = false; playTween?.kill(); el('play').textContent = '▶'; }

// ----- enter / leave -----
export function tlEnter(which) {
  const first = !active;
  active = which;
  el('timeline').classList.remove('hidden');
  el('batchCard').classList.add('hidden');
  const sz = world.cityBox.getSize(new THREE.Vector3());
  const R = Math.max(sz.x, sz.z);
  if (which === 'd4') flyTo(new THREE.Vector3(-R * 0.42, R * (isMobile ? 0.75 : 0.42), R * 0.5), new THREE.Vector3(0, 0, 0), 2);
  else flyTo(new THREE.Vector3(R * 0.5, R * (isMobile ? 0.8 : 0.48), R * 0.36), new THREE.Vector3(0, 0, -R * 0.05), 2);
  if (first && which === 'd4') { setMonth(0); gsap.delayedCall(1.2, () => { if (active) play(); }); }
}
export function tlLeave() {
  active = null; stop(); el('timeline').classList.add('hidden'); el('batchCard').classList.add('hidden');
  selBatch = null; setMonth(TOTAL_MONTHS);
}

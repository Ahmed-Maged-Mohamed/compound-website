// Sections 3 + 4: 4D construction simulation and 5D cost, sharing one timeline.
import * as THREE from 'three';
import gsap from 'gsap';
import { world, pick, setBackdrop, fromBlender, focus, unfocus } from './world.js';
import { t, fmtNum, getLang, onLang } from './i18n.js';
import { BATCHES, TOTAL_MONTHS, RATES, STEPS, TODAY, fmtMonth } from './data/project.js';
import { sale, overUI } from './sale.js';

// One box per villa plot, drawn in one of four ways: the finished picture (built), orange (under construction),
// red (behind plan), gold (selected batch). Plots not started draw nothing, so the empty site shows.
const layers = {}; let hit = null;
let month = 0, mode = 'planned', finishK = 1, playing = false, active = null; // active: 'd4' | 'd5' | null
let trees = null, lamps = [];
const mProg = new THREE.MeshBasicMaterial({ color: 0xff9a3d, transparent: true, opacity: 0.82, toneMapped: false });
const mLate = new THREE.MeshBasicMaterial({ color: 0xe8615a, transparent: true, opacity: 0.85, toneMapped: false });
const mSel = new THREE.MeshBasicMaterial({ color: 0xf2c57c, transparent: true, opacity: 0.8, toneMapped: false });
let selBatch = null;

const el = (id) => document.getElementById(id);
const smooth = (p) => p * p * (3 - 2 * p);

export function tlInit() {
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); // grows up from its base
  const n = Math.max(1, sale.units.length);
  Object.entries({ photo: world.matPhoto, prog: mProg, late: mLate, sel: mSel }).forEach(([k, mat]) => {
    const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false; im.visible = false; im.renderOrder = k === 'photo' ? 0 : 2;
    layers[k] = im; world.cityInner.add(im);
  });
  hit = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ visible: false }), n); hit.frustumCulled = false; hit.visible = false;
  sale.units.forEach((u, i) => { place(hit, i, u, 1, true); });
  world.cityInner.add(hit);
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
  onLang(() => { setMonth(month); if (selBatch && active !== 'track') showBatch(selBatch); if (active === 'track' && trU) trackDraw(trU); });
  setMonth(TOTAL_MONTHS);
}

const bp = (b, m, which = mode) => {
  const s = b.start + (which === 'actual' ? b.delay * 0.5 : 0), d = b.dur + (which === 'actual' ? b.delay * 0.5 : 0);
  return THREE.MathUtils.clamp((m - s) / d, 0, 1);
};

const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s4 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function place(im, i, u, grow, show) {
  const top = u.top ?? 8;
  q4.setFromAxisAngle(UP, u.rot);
  if (show) s4.set(u.w, 11 * grow, u.d); else s4.set(0, 0, 0);
  m4.compose(fromBlender(u.x, u.y, top - 10.5), q4, s4); im.setMatrixAt(i, m4);
}

export function setMonth(m) {
  month = m; el('tl').value = m;
  let building = 0, done = 0, late = 0; const prog = {};
  BATCHES.forEach((b) => {
    const p = bp(b, m), pPlan = bp(b, m, 'planned');
    const isLate = mode === 'actual' && p < pPlan - 0.04;
    if (p > 0 && p < 1) building++; if (p >= 1) done++; if (isLate) late++;
    const bar = document.querySelector(`#gantt [data-b="${b.id}"]`);
    if (bar) bar.className = isLate ? 'late' : p >= 1 ? 'done' : p > 0 ? 'prog' : '';
    prog[b.id] = { p, isLate };
  });
  sale.units.forEach((u, i) => {
    const st = prog[u.batch] || { p: 1 };
    // structure rises during the first 70% of the batch, finishes take the rest
    const grow = Math.max(0.03, smooth(Math.min(1, st.p / 0.7)));
    const kind = !active || st.p <= 0 ? null : selBatch === u.batch ? 'sel' : st.p >= 1 ? 'photo' : st.isLate ? 'late' : 'prog';
    Object.keys(layers).forEach((k) => place(layers[k], i, u, k === 'photo' ? 1 : grow, k === kind));
  });
  Object.values(layers).forEach((im) => { im.instanceMatrix.needsUpdate = true; im.visible = !!active; });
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
  if (active === 'd4') lookahead(m);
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
  const h = pick(e.clientX, e.clientY, [hit]);
  const id = h && sale.units[h.instanceId]?.batch;
  if (id && BATCHES.some((b) => b.id === id)) { selBatch = id; setMonth(month); showBatch(id); }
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
  playing = true; el('play').classList.add('playing'); el('play').setAttribute('aria-label', t('pause'));
  if (month >= TOTAL_MONTHS - 0.1) setMonth(0);
  const o = { m: month };
  playTween = gsap.to(o, { m: TOTAL_MONTHS, duration: (TOTAL_MONTHS - month) * 0.32, ease: 'none', onUpdate: () => setMonth(o.m), onComplete: stop });
}
function stop() { playing = false; playTween?.kill(); el('play').classList.remove('playing'); el('play').setAttribute('aria-label', t('play')); }

// ----- enter / leave -----
export function tlEnter(which) {
  const first = !active;
  active = which;
  el('timeline').classList.remove('hidden');
  el('batchCard').classList.add('hidden');
  setBackdrop('empty'); hit.visible = true;
  // 4D opens on an empty site and plays the build; 5D (and any later visit) shows the month the slider is on.
  // setMonth must run here either way: it is what draws the villas, and 5D may now be the first of the two the visitor sees.
  if (first && which === 'd4') { setMonth(0); gsap.delayedCall(1.2, () => { if (active) play(); }); } else setMonth(month);
}
export function tlLeave() {
  active = null; stop(); el('timeline').classList.add('hidden'); el('batchCard').classList.add('hidden');
  selBatch = null; setMonth(TOTAL_MONTHS); setBackdrop('day'); hit.visible = false;
}

// ----- the contractor's look-ahead (4D): what each batch on site does over the next half month (about two weeks) -----
function lookahead(m) {
  const L = getLang(), S = STEPS[L], step = (p) => Math.min(14, Math.floor(p * 15));
  const rows = BATCHES.map((b) => ({ b, p: bp(b, m), q: bp(b, m + 0.5) })).filter((r) => r.q > 0 && r.p < 1).slice(0, 5);
  el('laList').innerHTML = rows.length ? rows.map(({ b, p, q }) => {
    if (b.id === 'SVC') return `<li><b>SVC</b><span>${t('laInfra')} · ${fmtNum(p * 100)}%</span></li>`; // roads and utilities
    const now = p > 0 ? S[step(p)] : t('laStart'), next = S[step(q)];
    return `<li><b>${b.id}</b><span>${now}${now !== next ? ` → ${next}` : ''}</span></li>`;
  }).join('') : `<li class="none"><span>${t('laNone')}</span></li>`;
}

// ----- track your villa (home buyer): the villa picked on the map, in its batch, at the programme date -----
let trU = null;
function trackDraw(u) {
  const L = getLang(), b = BATCHES.find((x) => x.id === u.batch), p = b ? bp(b, TODAY) : 0, k = Math.min(15, Math.floor(p * 15));
  el('trMark').textContent = u.mark; el('trBatch').textContent = u.batch || '—'; el('trPct').textContent = `${fmtNum(p * 100)}%`;
  el('trHand').textContent = b ? fmtMonth(b.start + b.dur, L) : '—'; el('trDate').textContent = fmtMonth(TODAY, L);
  el('trSteps').innerHTML = STEPS[L].map((s, i) => `<li class="${i < k ? 'done' : i === k && p < 1 ? 'now' : ''}">${s}</li>`).join('');
}
export function trackEnter() {
  active = 'track';
  el('timeline').classList.add('hidden'); el('batchCard').classList.add('hidden');
  setBackdrop('empty'); hit.visible = false;
  // the villa picked on the map; with none picked, a reserved villa whose batch is under way at the programme date
  const mid = (x) => { const b = BATCHES.find((y) => y.id === x.batch); const p = b ? bp(b, TODAY) : 0; return p > 0.35 && p < 0.8; };
  trU = sale.lastPicked || sale.units.find((x) => x.status === 'reserved' && mid(x)) || sale.units.find(mid) || sale.units[0];
  selBatch = trU?.batch || null; setMonth(TODAY);
  if (trU) { trackDraw(trU); focus(fromBlender(trU.x, trU.y, trU.top ?? 8).add(world.cityInner.position), 2.2); }
}
export function trackLeave() {
  if (active === 'track') { active = null; selBatch = null; setMonth(TOTAL_MONTHS); setBackdrop('day'); }
  unfocus(0.6);
}

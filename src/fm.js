// Section 5: facility management — live asset pins, asset cards, KPI dashboard, ticket flow (demo data).
import * as THREE from 'three';
import gsap from 'gsap';
import { world, flyTo, pick, setTimeOfDay, isMobile } from './world.js';
import { t, fmtNum, getLang, onLang } from './i18n.js';
import { rng, START } from './data/project.js';
import { overUI } from './sale.js';

const COL = { ok: new THREE.Color('#5fd08a'), warn: new THREE.Color('#f0b44c'), fault: new THREE.Color('#e8615a') };
let assets = [], pins, on = false, filter = 'all', tickets = 0, selected = null;
const card = document.getElementById('assetCard');

// group vertices (world space, in cityInner frame) into clusters of radius r
function clusters(meshes, r) {
  const cells = new Map(), out = [];
  const v = new THREE.Vector3();
  meshes.forEach((m) => {
    m.updateWorldMatrix(true, false);
    const inv = new THREE.Matrix4().copy(world.cityInner.matrixWorld).invert();
    const mat = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld);
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mat);
      const cx = Math.floor(v.x / r), cz = Math.floor(v.z / r);
      let found = null;
      for (let dx = -1; dx <= 1 && !found; dx++) for (let dz = -1; dz <= 1 && !found; dz++) {
        const list = cells.get(`${cx + dx},${cz + dz}`);
        if (list) found = list.find((c) => Math.hypot(c.x / c.n - v.x, c.z / c.n - v.z) < r);
      }
      if (!found) { found = { x: 0, y: 0, z: 0, n: 0, top: -1e9 }; out.push(found); const k = `${cx},${cz}`; (cells.get(k) || cells.set(k, []).get(k)).push(found); }
      found.x += v.x; found.y += v.y; found.z += v.z; found.n++; found.top = Math.max(found.top, v.y);
    }
  });
  return out.map((c) => ({ pos: new THREE.Vector3(c.x / c.n, c.top, c.z / c.n) }));
}

export function fmInit() {
  const find = (root, re) => { const a = []; root.traverse((o) => { if (o.isMesh && re.test(o.name + ' ' + (o.material?.name || ''))) a.push(o); }); return a; };
  const lampHeads = find(world.site, /Lamp_?Head/i);
  const pools = find(world.batchesRoot, /Pool/i);
  const water = find(world.site, /MASAR_Water|Lagoon/i);
  const R = rng(42);
  const mk = (type, list, prefix) => list.map((c, i) => {
    const roll = R();
    const st = roll < (type === 'lamp' ? 0.03 : 0.08) ? 'fault' : roll < 0.12 ? 'warn' : 'ok';
    const inst = new Date(START.getFullYear() + 3, Math.floor(R() * 12), 1);
    return { type, id: `${prefix}-${String(i + 1).padStart(3, '0')}`, pos: c.pos, status: st, health: st === 'ok' ? 85 + Math.floor(R() * 15) : st === 'warn' ? 55 + Math.floor(R() * 20) : 10 + Math.floor(R() * 30), installed: inst, last: Math.floor(R() * 120), next: Math.floor(R() * 90) + 5 };
  });
  assets = [
    ...mk('lamp', lampHeads.length ? clusters(lampHeads, 3) : [], 'LMP'),
    ...mk('pool', pools.length ? clusters(pools, 8) : [], 'POL'),
    ...mk('pump', water.length ? clusters(water, 140).slice(0, 10) : [], 'PMP'),
  ];
  const geo = new THREE.SphereGeometry(1, 14, 10);
  const mat = new THREE.MeshBasicMaterial({ toneMapped: false });
  pins = new THREE.InstancedMesh(geo, mat, Math.max(1, assets.length));
  assets.forEach((a, i) => { a.i = i; pins.setColorAt(i, COL[a.status]); });
  layout(0);
  pins.visible = false;
  world.cityInner.add(pins);

  document.querySelectorAll('#fmChips .chip').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('#fmChips .chip').forEach((x) => x.classList.toggle('on', x === b));
    filter = b.dataset.a; layout(0);
  }));
  addEventListener('click', onClick);
  addEventListener('pointermove', (e) => {
    if (!on || overUI(e)) return;
    const hit = pick(e.clientX, e.clientY, [pins]);
    document.body.style.cursor = hit ? 'pointer' : '';
  });
  tickets = assets.filter((a) => a.status === 'fault').length;
  world.onFrame.push((dt, time) => { if (on) layout(time); });
  onLang(() => { kpis(); if (selected) openCard(selected); });
}

const SIZE = { lamp: 1.5, pool: 3.2, pump: 5 };
const LIFT = { lamp: 1.5, pool: 6, pump: 10 };
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3();
function layout(time) {
  assets.forEach((a) => {
    const show = filter === 'all' || filter === a.type;
    // keep pins readable at any zoom: grow with camera distance
    const zoom = THREE.MathUtils.clamp(world.camera.position.distanceTo(pv.copy(a.pos).add(world.cityInner.position)) / 420, 1, 3);
    let s = show ? SIZE[a.type] * zoom * (isMobile ? 1.5 : 1) : 0.0001;
    if (show && a.status === 'fault') s *= 1 + 0.35 * Math.sin(time * 5);
    if (a === selected) s *= 1.8;
    pv.copy(a.pos); pv.y += LIFT[a.type]; sv.setScalar(s);
    m4.compose(pv, q, sv); pins.setMatrixAt(a.i, m4);
  });
  pins.instanceMatrix.needsUpdate = true;
}

function onClick(e) {
  if (!on || overUI(e)) return;
  const hit = pick(e.clientX, e.clientY, [pins]);
  if (!hit) return;
  const a = assets[hit.instanceId];
  if (a && (filter === 'all' || filter === a.type)) {
    openCard(a);
    const c = a.pos.clone().add(world.cityInner.position);
    flyTo(c.clone().add(new THREE.Vector3(60, 55, 60)), c, 1.5);
  }
}
const dstr = (d) => d.toLocaleDateString(getLang() === 'ar' ? 'ar-EG' : 'en-GB', { month: 'short', year: 'numeric' });
function openCard(a) {
  selected = a;
  const warrantyTo = new Date(a.installed); warrantyTo.setFullYear(warrantyTo.getFullYear() + (a.type === 'lamp' ? 5 : 3));
  const flow = t('flow');
  card.innerHTML = `<button class="close">×</button><p class="eyebrow">${t(a.type)}</p><h3>${a.id}</h3>
    <span class="status"><i class="dot ${a.status === 'ok' ? 'available' : a.status === 'warn' ? 'reserved' : 'sold'}"></i>${t(a.status)}</span>
    <dl style="margin-top:1rem">
      <div><dt>${t('health')}</dt><dd>${fmtNum(a.health)}%</dd></div>
      <div><dt>${t('installed')}</dt><dd>${dstr(a.installed)}</dd></div>
      <div><dt>${t('warranty')}</dt><dd>${dstr(warrantyTo)}</dd></div>
      <div><dt>${t('lastSvc')}</dt><dd>${fmtNum(a.last)} ${getLang() === 'ar' ? 'يوم' : 'days ago'}</dd></div>
      <div><dt>${t('nextSvc')}</dt><dd>${fmtNum(a.next)} ${getLang() === 'ar' ? 'يوم' : 'days'}</dd></div>
    </dl>
    <div class="flow">${flow.map((f, i) => `<span data-s="${i}">${f}</span>`).join('')}</div>
    <div class="actions"><button class="btn small" id="reportBtn">${t('report')}</button></div>`;
  card.classList.remove('hidden');
  card.querySelector('.close').onclick = () => { card.classList.add('hidden'); selected = null; };
  card.querySelector('#reportBtn').onclick = () => report(a);
}
function report(a) {
  const steps = [...card.querySelectorAll('.flow span')];
  tickets++; kpis();
  a.status = 'fault'; pins.setColorAt(a.i, COL.fault); pins.instanceColor.needsUpdate = true;
  steps.forEach((s, i) => gsap.delayedCall(i * 1.3, () => {
    steps.forEach((x, k) => x.classList.toggle('on', k <= i));
    if (i === steps.length - 1) {
      a.status = 'ok'; a.health = 100; a.last = 0; tickets--; kpis();
      pins.setColorAt(a.i, COL.ok); pins.instanceColor.needsUpdate = true;
    }
  }));
}

// KPI dashboard (simulated)
const series = { e: [], w: [] }; let kTimer = null; const R2 = rng(7);
function kpis() {
  const ok = assets.length ? assets.reduce((s, a) => s + a.health, 0) / assets.length : 0;
  document.getElementById('kTickets').textContent = fmtNum(tickets);
  document.getElementById('kHealth').textContent = fmtNum(ok) + '%';
}
function tick() {
  const lampsKW = assets.filter((a) => a.type === 'lamp').length * 0.09;
  const e = 620 + lampsKW + Math.sin(Date.now() / 4000) * 40 + (R2() - 0.5) * 30;
  const w = (series.w.at(-1) || 1800) + R2() * 6;
  series.e.push(e); series.w.push(w);
  if (series.e.length > 40) { series.e.shift(); series.w.shift(); }
  document.getElementById('kEnergy').textContent = fmtNum(e) + ' kW';
  document.getElementById('kWater').textContent = fmtNum(w) + ' m³';
  spark('sEnergy', series.e, '#e7b46a'); spark('sWater', series.w, '#6fb7e8');
}
function spark(id, d, col) {
  const c = document.getElementById(id); const x = c.getContext('2d'); const W = c.width, H = c.height;
  x.clearRect(0, 0, W, H); if (d.length < 2) return;
  const mn = Math.min(...d), mx = Math.max(...d) || 1;
  x.strokeStyle = col; x.lineWidth = 2; x.beginPath();
  d.forEach((v, i) => { const X = (i / (d.length - 1)) * W, Y = H - 3 - ((v - mn) / (mx - mn || 1)) * (H - 6); i ? x.lineTo(X, Y) : x.moveTo(X, Y); });
  x.stroke();
}

export function fmEnter() {
  on = true; pins.visible = true; kpis(); tick();
  kTimer = setInterval(tick, 1000);
  setTimeOfDay('dusk');
  const sz = world.cityBox.getSize(new THREE.Vector3()); const R = Math.max(sz.x, sz.z);
  flyTo(new THREE.Vector3(R * 0.05, R * (isMobile ? 0.9 : 0.5), R * 0.55), new THREE.Vector3(0, 0, -R * 0.02), 2);
}
export function fmLeave() {
  on = false; if (pins) pins.visible = false; clearInterval(kTimer); card.classList.add('hidden'); selected = null;
  document.body.style.cursor = '';
  if (world.tod !== 'day') setTimeOfDay('day');
}

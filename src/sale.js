// Chapter I: the unit picker (markers from the model over the aerial render) .
import * as THREE from 'three';
import gsap from 'gsap';
import { world, fromBlender, pick, focus, unfocus, setBackdrop } from './world.js';
import { t, fmtNum, getLang, onLang } from './i18n.js';
import { BATCHES, fmtMonth } from './data/project.js';

const STATUS_COL = { available: new THREE.Color('#5fd08a'), reserved: new THREE.Color('#f0b44c'), sold: new THREE.Color('#e8615a') };
export const sale = { units: [] };
const PLATE = 0.46;
// Front view per villa type. Villa 150 B is rendered from its BIM model; the others have no model yet,
// so theirs are artist's impressions and the caption says so. Drop a type from IMPRESSION when its real render lands.
const FRONT = {
  'Villa 150 B': '/villa/front-150b.jpg', 'Villa 200': '/villa/front-200.jpg', 'Villa 150 A': '/villa/front-150a.jpg',
  'Villa 250': '/villa/front-250.jpg', 'Villa 150': '/villa/front-150.jpg',
};
const IMPRESSION = new Set(['Villa 200', 'Villa 150 A', 'Villa 250', 'Villa 150']);
// how strongly the status colour tints each roof

// ---------- unit picker ----------
let plates, hoverBox, pickMesh, units = [], filter = 'all', pickerOn = false, selected = null;
const tip = document.getElementById('hoverTip');
const card = document.getElementById('unitCard');
const handover = (u) => { const b = BATCHES.find((x) => x.id === u.batch); return b ? b.start + b.dur : null; };

export async function unitsInit() {
  const res = await fetch('/data/units.json');
  units = (await res.json()).units;
  sale.units = units;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: PLATE, depthWrite: false, toneMapped: false });
  plates = new THREE.InstancedMesh(geo, mat, units.length);
  pickMesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ visible: false }), units.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  units.forEach((u, i) => {
    const top = u.top ?? 8;
    p.copy(fromBlender(u.x, u.y, top + 0.6)); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), u.rot);
    s.set(Math.max(u.w - 2, 4), 0.5, Math.max(u.d - 2, 4)); m.compose(p, q, s); plates.setMatrixAt(i, m);
    p.copy(fromBlender(u.x, u.y, top - 5)); s.set(u.w, 11, u.d); m.compose(p, q, s); pickMesh.setMatrixAt(i, m);
    plates.setColorAt(i, STATUS_COL[u.status] || STATUS_COL.available);
    u.i = i;
  });
  plates.visible = false; pickMesh.visible = false;
  hoverBox = new THREE.Group();
  const hb = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.28, depthWrite: false, depthTest: false }));
  const he = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xfff1cf, depthTest: false }));
  hoverBox.add(hb, he); hoverBox.visible = false;
  world.cityInner.add(plates, pickMesh, hoverBox);
  renderCounts();
  document.getElementById('unitNote').textContent = t('sampleData');
  onLang(() => { renderCounts(); document.getElementById('unitNote').textContent = t('sampleData'); if (selected) openCard(selected, false); });

  document.querySelectorAll('#unitFilters .chip').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('#unitFilters .chip').forEach((x) => x.classList.toggle('on', x === b));
    filter = b.dataset.f; applyFilter();
  }));
  addEventListener('pointermove', onMove);
  addEventListener('click', onClick);
}
function renderCounts() {
  const c = { available: 0, reserved: 0, sold: 0 };
  units.forEach((u) => c[u.status]++);
  document.getElementById('unitCounts').innerHTML = ['available', 'reserved', 'sold']
    .map((k) => `<div><b>${fmtNum(c[k])}</b><small><i class="dot ${k}"></i> ${t(k)}</small></div>`).join('');
}
function applyFilter() {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  units.forEach((u, i) => {
    const show = filter === 'all' || u.status === filter;
    p.copy(fromBlender(u.x, u.y, (u.top ?? 8) + 0.6)); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), u.rot);
    s.set(show ? Math.max(u.w - 2, 4) : 0.0001, show ? 0.5 : 0.0001, show ? Math.max(u.d - 2, 4) : 0.0001);
    m.compose(p, q, s); plates.setMatrixAt(i, m);
  });
  plates.instanceMatrix.needsUpdate = true;
}
export const overUI = (e) => e.target.id !== 'gl';
function onMove(e) {
  if (!pickerOn || overUI(e)) { tip.classList.add('hidden'); return; }
  const hit = pick(e.clientX, e.clientY, [pickMesh]);
  const u = hit && units[hit.instanceId];
  if (u && (filter === 'all' || u.status === filter)) {
    placeBox(u); document.body.style.cursor = 'pointer';
    tip.classList.remove('hidden'); tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px';
    tip.innerHTML = `<b>${u.mark}</b> · ${u.type} · <span style="color:${'#' + STATUS_COL[u.status].getHexString()}">${t(u.status)}</span>`;
  } else {
    if (!selected) hoverBox.visible = false; else placeBox(selected);
    tip.classList.add('hidden'); document.body.style.cursor = '';
  }
}
function placeBox(u) {
  hoverBox.visible = true;
  hoverBox.position.copy(fromBlender(u.x, u.y, (u.top ?? 8) - 4.5));
  hoverBox.rotation.set(0, u.rot, 0); hoverBox.scale.set(u.w + 1, 10.5, u.d + 1);
}
function onClick(e) {
  if (!pickerOn || overUI(e)) return;
  const hit = pick(e.clientX, e.clientY, [pickMesh]);
  const u = hit && units[hit.instanceId];
  if (u && (filter === 'all' || u.status === filter)) openCard(u, true);
}
export function openCard(u, fly) {
  selected = u; placeBox(u);
  const ho = handover(u);
  const L = getLang();
  const front = FRONT[u.type];
  card.innerHTML = `<button class="close" aria-label="close">×</button>
    ${front ? `<figure class="front"><img src="${front}" alt="${t('frontAlt')} ${u.type}" decoding="async" /><figcaption>${t(IMPRESSION.has(u.type) ? 'frontImpression' : 'frontView')} · ${u.type}</figcaption></figure>`
      : `<p class="front none">${t('frontSoon')}</p>`}
    <p class="eyebrow">${t('villa')} · ${u.compound || ''}</p><h3>${u.mark}</h3>
    <span class="status"><i class="dot ${u.status}"></i>${t(u.status)}</span>
    <dl style="margin-top:1rem">
      <div><dt>${t('type')}</dt><dd>${u.type}</dd></div>
      <div><dt>${t('area')}</dt><dd>${fmtNum(u.gfa)} m²</dd></div>
      <div><dt>${t('plot')}</dt><dd>${fmtNum(u.plot)} m²</dd></div>
      <div><dt>${t('floors')}</dt><dd>G+1</dd></div>
      <div><dt>${t('batch')}</dt><dd>${u.batch || '—'}</dd></div>
      <div><dt>${t('handover')}</dt><dd>${ho != null ? fmtMonth(ho, L) : '—'}</dd></div>
      <div class="wide"><dt>${t('price')}</dt><dd class="big">${u.status === 'sold' ? '—' : 'EGP ' + fmtNum(u.price / 1e6, 1) + 'M'}</dd></div>
    </dl>
    <div class="actions">
      ${u.status !== 'sold' ? `<a class="btn small" href="#contact" data-book="${u.mark}">${t('book')}</a>` : ''}
      ${u.type === 'Villa 150 B' ? `<a class="btn small ghost" href="#villa">${t('see3d')}</a>` : ''}
    </div>`;
  card.classList.remove('hidden');
  card.querySelector('.close').onclick = () => closeCard();
  card.querySelector('[data-book]')?.addEventListener('click', () => { document.getElementById('leadUnit').value = u.mark + ' · ' + u.type; });
  if (fly) focus(fromBlender(u.x, u.y, u.top ?? 8).add(world.cityInner.position), 2.2);
}
function closeCard() { card.classList.add('hidden'); selected = null; hoverBox.visible = false; unfocus(); }
export function unitsEnter() {
  pickerOn = true; plates.visible = true; pickMesh.visible = true; setBackdrop('day');
  plates.material.opacity = 0; gsap.to(plates.material, { opacity: PLATE, duration: 1.2, delay: 0.5 });
}
export function unitsLeave() {
  pickerOn = false; plates.visible = false; pickMesh.visible = false; hoverBox.visible = false;
  tip.classList.add('hidden'); card.classList.add('hidden'); selected = null; document.body.style.cursor = ''; unfocus(0.6);
}

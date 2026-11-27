// The operator's digital twin (ported from Ahmed Sherif's branch, 3omar53/masar1-compound-website). Every villa of the model reports its sensors (power, water, indoor temperature,
// occupancy); the roofs are coloured by the chosen metric, villas with an alert get a pulsing pin, and a villa
// opens a card with its live readings, today's power curve and a work order. Data: twin-sim.js (simulated).
import * as THREE from 'three';
import gsap from 'gsap';
import { world, fromBlender, pick, focus, unfocus, setBackdrop, isMobile } from './world.js';
import { sale, overUI } from './sale.js';
import { t, fmtNum, getLang, onLang } from './i18n.js';
import { simInit, read, home, outdoor, RANGE, UNIT } from './twin-sim.js';

const $ = (id) => document.getElementById(id);
const PLATE = 0.62;
// colour scales (low -> high). Alerts use the status colours of the rest of the site.
const SCALE = {
  power: ['#1d4e6b', '#3f8fb8', '#e7b46a', '#e8615a'],
  water: ['#1b3d5c', '#2f7fc1', '#6fd3e8', '#e8f6ff'],
  tin: ['#2f6fd0', '#5fd08a', '#f0b44c', '#e8615a'],
  occ: ['#2a2622', '#7a5a34', '#e7b46a', '#fff1cf'],
};
const ST = { ok: new THREE.Color('#5fd08a'), warn: new THREE.Color('#f0b44c'), fault: new THREE.Color('#e8615a'), none: new THREE.Color('#5a5650') };
const SEVERE = new Set(['leak', 'offline']);

let units = [], plates, pickMesh, pins, hoverBox, on = false, metric = 'power', live = true, hour = 0, jit = 0;
let readings = [], selected = null, timer = null, woTimers = [];
const tip = () => $('hoverTip');
const card = () => $('twinCard');
const scaleCol = (m, v) => {
  const [a, b] = RANGE[m], s = SCALE[m], x = THREE.MathUtils.clamp((v - a) / (b - a), 0, 0.9999) * (s.length - 1);
  const k = Math.floor(x); return new THREE.Color(s[k]).lerp(new THREE.Color(s[k + 1]), x - k);
};
const nowHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; };
const clock = (h) => {
  const d = new Date(2000, 0, 1, Math.floor(h) % 24, Math.floor((h % 1) * 60));
  return d.toLocaleTimeString(getLang() === 'ar' ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
};
const val = (m, v) => (v == null ? '—' : m === 'occ' ? fmtNum(v * 100) + '%' : m === 'tin' ? fmtNum(v, 1) + ' °C' : fmtNum(v, m === 'power' ? 1 : 0) + ' ' + UNIT[m]);

export function twinInit() {
  units = sale.units; simInit(units);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  plates = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity: PLATE, depthWrite: false, toneMapped: false }), units.length);
  pickMesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ visible: false }), units.length);
  pins = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ toneMapped: false }), units.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  units.forEach((u, i) => {
    const top = u.top ?? 8;
    p.copy(fromBlender(u.x, u.y, top + 0.7)); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), u.rot);
    s.set(Math.max(u.w - 2, 4), 0.5, Math.max(u.d - 2, 4)); m.compose(p, q, s); plates.setMatrixAt(i, m);
    p.copy(fromBlender(u.x, u.y, top - 5)); s.set(u.w, 11, u.d); m.compose(p, q, s); pickMesh.setMatrixAt(i, m);
    plates.setColorAt(i, ST.none); pins.setColorAt(i, ST.fault);
  });
  hoverBox = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xfff1cf, depthTest: false }));
  [plates, pickMesh, pins, hoverBox].forEach((o) => { o.visible = false; });
  world.cityInner.add(plates, pickMesh, pins, hoverBox);

  document.querySelectorAll('#twinChips .chip').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('#twinChips .chip').forEach((x) => x.classList.toggle('on', x === b));
    metric = b.dataset.m; paint(); legend();
  }));
  $('twinLive').addEventListener('click', () => setLive(true));
  $('twinHour').addEventListener('input', (e) => { live = false; hour = +e.target.value; $('twinLive').classList.remove('on'); update(); });
  addEventListener('pointermove', onMove);
  addEventListener('click', onClick);
  world.onFrame.push((dt, time) => { if (on) pulse(time); });
  onLang(() => { if (!on) return; legend(); update(); });
}

function setLive(v) {
  live = v; $('twinLive').classList.toggle('on', v);
  if (v) { hour = nowHour(); $('twinHour').value = hour; }
  update();
}
// read every villa for the current hour, then redraw roofs, figures, alerts and the open card
function update() {
  if (live) { hour = nowHour(); jit = Math.floor(Date.now() / 1000) % 997; $('twinHour').value = hour; } else jit = 0;
  readings = units.map((_, i) => read(i, hour, jit));
  $('twinClock').textContent = clock(hour);
  $('twinOut').textContent = fmtNum(outdoor(hour), 1) + ' °C';
  paint(); kpis(); alertList();
  if (selected != null) openCard(selected, false);
}
function paint() {
  readings.forEach((r, i) => {
    let c;
    if (metric === 'alerts') c = r.offline ? ST.none : r.alerts.some((a) => SEVERE.has(a)) ? ST.fault : r.alerts.length ? ST.warn : ST.ok;
    else c = r.offline ? ST.none : scaleCol(metric, r[metric]);
    plates.setColorAt(i, c);
    pins.setColorAt(i, r.alerts.some((a) => SEVERE.has(a)) ? ST.fault : ST.warn);
  });
  plates.instanceColor.needsUpdate = true; pins.instanceColor.needsUpdate = true;
}
const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3();
function pulse(time) {
  const zoom = THREE.MathUtils.clamp(world.camera.position.length() / 900, 1, 3) * (isMobile ? 1.5 : 1);
  readings.forEach((r, i) => {
    const u = units[i], show = r.alerts.length > 0;
    const s = show ? (2.6 + 0.8 * Math.sin(time * 4 + i)) * zoom * (selected === i ? 1.6 : 1) : 0.0001;
    pv.copy(fromBlender(u.x, u.y, (u.top ?? 8) + 7)); sv.setScalar(s); m4.compose(pv, q0, sv); pins.setMatrixAt(i, m4);
  });
  pins.instanceMatrix.needsUpdate = true;
}

// ---------- panel ----------
function legend() {
  const el = $('twinLegend');
  if (metric === 'alerts') {
    el.innerHTML = `<span class="tw-keys"><i class="dot available"></i>${t('twNormal')} <i class="dot reserved"></i>${t('warn')} <i class="dot sold"></i>${t('fault')} <i class="dot" style="background:#5a5650"></i>${t('al_offline')}</span>`;
    return;
  }
  const [a, b] = RANGE[metric];
  el.innerHTML = `<span class="tw-bar" style="background:linear-gradient(90deg,${SCALE[metric].join(',')})"></span>`
    + `<span class="tw-ends"><small>${val(metric, a)}</small><small>${val(metric, b)}</small></span>`;
}
function kpis() {
  const okR = readings.filter((r) => !r.offline);
  const sum = (k) => okR.reduce((s, r) => s + r[k], 0);
  const comfort = okR.filter((r) => r.tin >= 21 && r.tin <= 26).length / (okR.length || 1);
  $('twLoad').textContent = fmtNum(sum('power') / 1000, 2) + ' MW';
  $('twFlow').textContent = fmtNum(sum('water') / 1000, 1) + ' m³/h';
  $('twComfort').textContent = fmtNum(comfort * 100) + '%';
  $('twAlerts').textContent = fmtNum(readings.filter((r) => r.alerts.length).length);
}
function alertList() {
  const list = [];
  readings.forEach((r, i) => r.alerts.forEach((a) => list.push({ i, a, sev: SEVERE.has(a) ? 0 : 1 })));
  list.sort((x, y) => x.sev - y.sev || x.i - y.i);
  $('twinFeed').innerHTML = list.length
    ? list.slice(0, isMobile ? 3 : 5).map(({ i, a, sev }) => `<li><button type="button" data-i="${i}"><i class="dot ${sev ? 'reserved' : 'sold'}"></i><b>${units[i].mark}</b><span>${t('al_' + a)}</span>${home(i).wo === 1 ? `<em>${t('twWOOpen')}</em>` : ''}</button></li>`).join('')
      + (list.length > 5 ? `<li class="more">+ ${fmtNum(list.length - (isMobile ? 3 : 5))}</li>` : '')
    : `<li class="more">${t('twAllOk')}</li>`;
  $('twinFeed').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => openCard(+b.dataset.i, true)));
}

// ---------- the villa card ----------
function openCard(i, fly) {
  if (!on) return;
  selected = i; const u = units[i], r = readings[i], H = home(i);
  placeBox(u);
  const cell = (k, v, cls = '') => `<div class="${cls}"><dt>${t(k)}</dt><dd>${v}</dd></div>`;
  const al = r.alerts.map((a) => `<li class="${SEVERE.has(a) ? 'bad' : 'warn'}"><b>${t('al_' + a)}</b><small>${t('al_' + a + '_d')}</small></li>`).join('');
  card().innerHTML = `<button class="close" aria-label="close">×</button>
    <p class="eyebrow">${t('twTwin')} · ${u.type}</p><h3>${u.mark}</h3>
    <span class="status"><i class="dot ${r.offline || r.alerts.some((a) => SEVERE.has(a)) ? 'sold' : r.alerts.length ? 'reserved' : 'available'}"></i>${t('health')} ${fmtNum(r.health)}% · ${clock(hour)}</span>
    <dl style="margin-top:1rem">
      ${cell('tIndoor', r.offline ? '—' : fmtNum(r.tin, 1) + ' °C')}${cell('tHum', r.offline ? '—' : fmtNum(r.rh) + '%')}
      ${cell('tPower', r.offline ? '—' : fmtNum(r.power, 2) + ' kW')}${cell('tWater', r.offline ? '—' : fmtNum(r.water) + ' L/h')}
      ${cell('tCo2', r.offline ? '—' : fmtNum(r.co2) + ' ppm')}${cell('tOcc', r.offline ? '—' : t(r.occ > 0.5 ? 'twHome' : 'twAway'))}
    </dl>
    <p class="tw-sub">${t('tToday')}</p><canvas class="tw-day" width="600" height="110"></canvas>
    ${al ? `<ul class="tw-al">${al}</ul>` : `<p class="tw-ok">${t('twAllOk')}</p>`}
    ${H.wo ? `<div class="flow">${t('flow').map((f, k) => `<span data-s="${k}" class="${H.wo === 2 ? 'on' : ''}">${f}</span>`).join('')}</div>` : ''}
    <p class="note">${t(u.type === 'Villa 150 B' ? 'twBim150' : 'twBimOther')} · ${fmtNum(H.people)} ${t('twPeople')} · AC ${fmtNum(H.set)} °C</p>
    <div class="actions">${r.alerts.length && !H.wo ? `<button class="btn small" id="twWO">${t('twWO')}</button>` : ''}
      ${u.type === 'Villa 150 B' ? `<a class="btn small ghost" href="#design">${t('nav_design')}</a><a class="btn small ghost" href="#boq">${t('nav_boq')}</a>` : ''}</div>`;
  card().classList.remove('hidden');
  card().querySelector('.close').onclick = closeCard;
  card().querySelector('#twWO')?.addEventListener('click', () => workOrder(i));
  dayCurve(card().querySelector('.tw-day'), i);
  if (fly) focus(fromBlender(u.x, u.y, u.top ?? 8).add(world.cityInner.position), 2.4);
}
// today's power for this villa, with the usual profile dashed and a line at the current hour
function dayCurve(c, i) {
  const x = c.getContext('2d'), W = c.width, H = c.height, N = 96;
  const pts = [], usual = [];
  for (let k = 0; k <= N; k++) { const r = read(i, (k / N) * 24); pts.push(r.offline ? 0 : r.power); usual.push(r.usual); }
  const mx = Math.max(...pts, ...usual) * 1.1 || 1;
  const X = (k) => (k / N) * W, Y = (v) => H - 14 - (v / mx) * (H - 22);
  x.clearRect(0, 0, W, H);
  x.strokeStyle = 'rgba(242,234,219,.35)'; x.setLineDash([5, 5]); x.lineWidth = 1.5; x.beginPath();
  usual.forEach((v, k) => (k ? x.lineTo(X(k), Y(v)) : x.moveTo(X(k), Y(v)))); x.stroke(); x.setLineDash([]);
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(231,180,106,.35)'); g.addColorStop(1, 'rgba(231,180,106,0)');
  x.beginPath(); pts.forEach((v, k) => (k ? x.lineTo(X(k), Y(v)) : x.moveTo(X(k), Y(v)))); x.lineTo(W, H - 14); x.lineTo(0, H - 14); x.fillStyle = g; x.fill();
  x.strokeStyle = '#e7b46a'; x.lineWidth = 2.5; x.beginPath(); pts.forEach((v, k) => (k ? x.lineTo(X(k), Y(v)) : x.moveTo(X(k), Y(v)))); x.stroke();
  const nx = (hour / 24) * W; x.strokeStyle = '#f2eadb'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(nx, 4); x.lineTo(nx, H - 14); x.stroke();
  x.fillStyle = 'rgba(242,234,219,.55)'; x.font = '18px monospace';
  [0, 6, 12, 18].forEach((h) => x.fillText(String(h).padStart(2, '0'), (h / 24) * W + 3, H - 1));
}
function workOrder(i) {
  const H = home(i); H.wo = 1; openCard(i, false); alertList();
  const steps = () => [...card().querySelectorAll('.flow span')];
  t('flow').forEach((_, k) => woTimers.push(gsap.delayedCall(k * 1.3 + 0.2, () => {
    if (selected === i) steps().forEach((s, n) => s.classList.toggle('on', n <= k));
    if (k === t('flow').length - 1) { H.wo = 2; update(); }
  })));
}
function placeBox(u) {
  hoverBox.visible = true;
  hoverBox.position.copy(fromBlender(u.x, u.y, (u.top ?? 8) - 4.5));
  hoverBox.rotation.set(0, u.rot, 0); hoverBox.scale.set(u.w + 1, 10.5, u.d + 1);
}
function closeCard() { card().classList.add('hidden'); selected = null; hoverBox.visible = false; unfocus(); }

function onMove(e) {
  if (!on) return;
  if (overUI(e)) { tip().classList.add('hidden'); return; }
  const hit = pick(e.clientX, e.clientY, [pickMesh]);
  const i = hit ? hit.instanceId : -1, r = readings[i];
  if (r) {
    if (selected == null) placeBox(units[i]);
    document.body.style.cursor = 'pointer';
    tip().classList.remove('hidden'); tip().style.left = e.clientX + 'px'; tip().style.top = e.clientY + 'px';
    tip().innerHTML = `<b>${units[i].mark}</b> · ${metric === 'alerts' ? (r.alerts.length ? r.alerts.map((a) => t('al_' + a)).join(', ') : t('twNormal')) : val(metric, r.offline ? null : r[metric])}`;
  } else {
    tip().classList.add('hidden'); document.body.style.cursor = '';
    if (selected == null) hoverBox.visible = false; else placeBox(units[selected]);
  }
}
function onClick(e) {
  if (!on || overUI(e)) return;
  const hit = pick(e.clientX, e.clientY, [pickMesh]);
  if (hit) openCard(hit.instanceId, true);
}

export function twinEnter() {
  on = true; [plates, pickMesh, pins].forEach((o) => { o.visible = true; });
  setBackdrop('night'); legend(); setLive(live);
  timer = setInterval(() => { if (live) update(); }, 2000);
  plates.material.opacity = 0; gsap.to(plates.material, { opacity: PLATE, duration: 1.2, delay: 0.4 });
}
export function twinLeave() {
  on = false; clearInterval(timer);
  [plates, pickMesh, pins, hoverBox].forEach((o) => { if (o) o.visible = false; });
  tip().classList.add('hidden'); card().classList.add('hidden'); selected = null; document.body.style.cursor = '';
  setBackdrop('day'); unfocus(0.6);
}

// Engineering work from the real model (Omar Raafat, FirstOption MCP): quantity survey, Navisworks coordination,
// the films recorded while the MCP worked, and contractor invoicing.
// Each section follows the site's pattern: a full-screen picture or video, one side panel, one compact sheet.
// Data: public/data/qs.json, clash.json, ipc.json. Media: public/work/.
// REAL = read from the Revit / Navisworks model. Rates and the programme behind the invoices are DEMO (labelled on screen).
import { t, getLang, onLang, fmtNum } from './i18n.js';

const $ = (id) => document.getElementById(id);
let QS = null, CL = null, IPC = null, loading = null;
const load = () => loading ??= Promise.all(['qs', 'clash', 'ipc'].map((n) => fetch(`/data/${n}.json`).then((r) => r.json())))
  .then(([q, c, i]) => { QS = q; CL = c; IPC = i; });
const n = (v, d = 0) => fmtNum(v, d);
const M = (v) => `${fmtNum(v / 1e6, 1)} ${t('mEGP')}`;

// stills that cross-fade with the scroll (same idea as the villa section)
function stills(boxId, files) {
  const box = $(boxId); if (box.children.length) return;
  files.forEach((f, i) => { const im = document.createElement('img'); im.alt = ''; im.decoding = 'async'; im.src = f; im.classList.toggle('on', i === 0); box.appendChild(im); });
}
function stage(boxId, listId, k, p) {
  const box = $(boxId);
  [...box.children].forEach((im, i) => im.classList.toggle('on', i <= k));
  box.style.transform = `scale(${1 + p * 0.05})`;
  document.querySelectorAll(`#${listId} li`).forEach((li, i) => li.classList.toggle('on', i === k));
}

// ---------- quantity survey ----------
const SEC = { 'A. Concrete works': 'qsA', 'B. Formwork': 'qsB', 'C. Reinforcement': 'qsC', 'D. Masonry': 'qsD', 'E. Openings': 'qsE', 'F. MEP': 'qsF' };
const UNIT = { m3: 'u_m3', m2: 'u_m2', ton: 'u_t', m: 'u_m', nr: 'u_nr' };
let qsScale = 'one', qsSection = 'A. Concrete works', qsAt = -1;

function qsBig() {
  if (!QS || qsAt < 0) return;
  const k = qsScale === 'one' ? 1 : QS.summary.villas_150B, s = QS.summary[qsScale];
  const frame = QS.rebar_by_element.filter((e) => e.element !== 'Slabs').reduce((a, e) => a + e.bars, 0) * k;
  const big = [[t('qsKConc'), `${n(s.concrete_m3, k === 1 ? 1 : 0)} ${t('u_m3')}`, t('qsBig0')], [t('qsSt1'), n(frame), t('qsBig1')], [t('qsKRebar'), `${n(s.rebar_t, k === 1 ? 2 : 0)} ${t('u_t')}`, `${n(s.bars)} ${t('qsBig2')}`]][qsAt];
  $('qsBigL').textContent = big[0]; $('qsBig').textContent = big[1]; $('qsBigS').textContent = big[2];
}
function qsDraw() {
  if (!QS) return;
  const s = QS.summary[qsScale], k = qsScale === 'one' ? 1 : QS.summary.villas_150B;
  $('qsConc').textContent = n(s.concrete_m3, k === 1 ? 1 : 0) + ' ' + t('u_m3');
  $('qsRebar').textContent = n(s.rebar_t, k === 1 ? 2 : 0) + ' ' + t('u_t');
  $('qsForm').textContent = n(s.formwork_m2) + ' ' + t('u_m2');
  $('qsBars').textContent = n(s.bars);
  document.querySelectorAll('#qsScale .chip').forEach((b) => b.classList.toggle('on', b.dataset.k === qsScale));
  document.querySelectorAll('#qsTabs .chip').forEach((b) => b.classList.toggle('on', b.dataset.s === qsSection));
  const rows = QS.boq.filter((r) => r.section === qsSection);
  $('qsTable').innerHTML = '<tbody>' + rows.map((r) => `<tr><td>${r.item.replace(/ \(net of.*?\)/, '')}</td><td class="num">${n(r.qty * k, r.unit === 'ton' && k === 1 ? 2 : r.qty * k < 100 ? 1 : 0)} ${t(UNIT[r.unit] || r.unit)}</td></tr>`).join('') + '</tbody>';
  $('qsDia').innerHTML = QS.rebar_by_dia.map((d) => `<div><small>Ø${d.dia} ${t('u_mm')}</small><b>${n(d.kg * k / (k > 1 ? 1000 : 1))} ${t(k > 1 ? 'u_t' : 'u_kg')}</b></div>`).join('');
  qsBig();
}
export function qsProgress(p) {
  const k = p < 0.3 ? 0 : p < 0.6 ? 1 : 2;
  if ($('qsStills').children.length) stage('qsStills', 'qsStages', k, p);
  if (k !== qsAt) { qsAt = k; qsBig(); }
}

// ---------- coordination ----------
const CLS = { 'Builders work': 'cl_bw', 'Design decision': 'cl_dd', 'By design': 'cl_ok' };
let clAt = -1;
function clDraw() {
  if (!CL) return;
  const b = CL.by_class;
  $('clTotal').textContent = n(CL.total); $('clBw').textContent = n(b['Builders work']); $('clDd').textContent = n(b['Design decision']); $('clOk').textContent = n(b['By design']);
  $('clSplit').innerHTML = ['Builders work', 'Design decision', 'By design'].map((c) => `<i class="${CLS[c]}" style="flex:${b[c]}"></i>`).join('');
  $('clTable').innerHTML = '<tbody>' + CL.groups.map((g) => `<tr><td><i class="dot ${CLS[g.class]}"></i>${g.pair.replace(' x ', ' × ')}</td><td class="num">${n(g.n)}</td><td class="num">${n(g.worst_mm, 1)} ${t('u_mm')}</td></tr>`).join('') + '</tbody>';
  if (clAt >= 0) $('clCap').textContent = t('clCap' + clAt);
}
export function clProgress(p) {
  const k = p < 0.34 ? 0 : p < 0.67 ? 1 : 2;
  if ($('clStills').children.length) stage('clStills', 'clStages', k, p);
  if (k !== clAt) { clAt = k; $('clCap').textContent = t('clCap' + k); }
}

// ---------- films ----------
const FILMS = ['F6_showreel', 'F2_rebar', 'F3_qs', 'F4_navis', 'F5_4d_ipc', 'F1_dwg_bim'];
let film = 0;
function fmDraw(play) {
  const v = $('fmVideo'), id = FILMS[film];
  if (!v.src.endsWith(`/work/films/${id}.mp4`)) { v.poster = `/work/films/${id}.jpg`; v.src = `/work/films/${id}.mp4`; $('fmAmb').src = `/work/films/${id}.jpg`; $('fmBar').firstElementChild.style.width = '0'; }
  if (play) v.play().catch(() => {});
  $('fmTitle').textContent = t('film_' + id)[0]; $('fmLine').textContent = t('film_' + id)[1];
  $('fmList').innerHTML = FILMS.map((f, i) => `<li><button type="button" class="${i === film ? 'on' : ''}" data-i="${i}"><i>${String(i + 1).padStart(2, '0')}</i><b>${t('film_' + f)[0]}</b></button></li>`).join('');
  $('fmList').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { film = +b.dataset.i; fmDraw(true); }));
  $('fmSound').textContent = t(v.muted ? 'fmSoundOff' : 'fmSoundOn');
}
function fmInit() {
  const v = $('fmVideo'), toggle = () => (v.paused ? v.play().catch(() => {}) : v.pause());
  $('fmPlay').addEventListener('click', toggle); v.addEventListener('click', toggle);
  ['play', 'pause'].forEach((e) => v.addEventListener(e, () => $('fmPlay').classList.toggle('playing', !v.paused)));
  v.addEventListener('timeupdate', () => { $('fmBar').firstElementChild.style.width = `${(v.currentTime / (v.duration || 1)) * 100}%`; });
  v.addEventListener('ended', () => { film = (film + 1) % FILMS.length; fmDraw(true); });
  $('fmBar').addEventListener('click', (e) => { const r = e.currentTarget.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width; v.currentTime = (document.dir === 'rtl' ? 1 - x : x) * (v.duration || 0); });
  $('fmSound').addEventListener('click', () => { v.muted = !v.muted; $('fmSound').textContent = t(v.muted ? 'fmSoundOff' : 'fmSoundOn'); $('fmSound').classList.toggle('on', !v.muted); });
}

// ---------- invoicing ----------
function ipcDraw() {
  if (!IPC) return;
  const C = IPC.certificates, last = C[C.length - 1], L = getLang();
  $('ipcDue').textContent = M(last.due); $('ipcOf').textContent = t('ipcOf');
  $('ipcGross').textContent = M(last.gross_cum); $('ipcPct').textContent = n(last.pct, 1) + '%';
  $('ipcRet').textContent = n(last.retention / 1e6, 1) + ' ' + t('u_M'); $('ipcContract').textContent = n(IPC.project_value_150B / 1e6) + ' ' + t('u_M');
  const mon = (d) => new Date(d).toLocaleDateString(L === 'ar' ? 'ar-EG' : 'en-GB', { month: 'short', year: '2-digit' });
  $('ipcTable').innerHTML = `<thead><tr><th>${t('ipcNo')}</th><th>${t('ipcDate')}</th><th class="num">${t('ipcGrossC')}</th><th class="num">${t('ipcDueC')}</th><th class="num">%</th></tr></thead><tbody>`
    + C.map((c) => `<tr class="${c === last ? 'now' : ''}"><td>IPC-${String(c.no).padStart(2, '0')}</td><td>${mon(c.date)}</td><td class="num">${n(c.gross_cum / 1e6, 1)}</td><td class="num">${n(c.due / 1e6, 1)}</td><td class="num">${n(c.pct, 1)}</td></tr>`).join('') + '</tbody>';
  const villas = IPC.project_value_150B / IPC.villa_value;
  $('ipcStages').innerHTML = IPC.stages.map((s, i) => {
    const done = last.by_stage[i] / (s.value * villas);
    return `<div class="bar"><b>${t('stages')[i] || s.name}</b><span><i style="width:${Math.min(100, done * 100)}%"></i></span><em>${n(done * 100)}%</em></div>`;
  }).join('');
}

// ---------- drawing sheets (consultant view) ----------
// public/data/sheets.json lists the sheets exported from Revit; pictures and PDFs are in public/work/sheets/.
let SH = null, shLoading = null, shAt = 0, shScroll = -1;
const shLoad = () => shLoading ??= fetch('/data/sheets.json').then((r) => (r.ok ? r.json() : null)).then((d) => { SH = d && d.sheets?.length ? d : null; }).catch(() => { SH = null; });
function shShow(k) {
  if (!SH) return;
  shAt = k; const s = SH.sheets[k], im = $('shImg');
  if (!im.src.endsWith(`/work/sheets/${s.no}.webp`)) { im.style.opacity = 0; im.onload = () => { im.style.opacity = 1; }; im.src = `/work/sheets/${s.no}.webp`; }
  im.alt = `${s.no} ${s.name}`;
  $('shCap').textContent = [s.no, s.element, s.scale, s.bars ? `${n(s.bars)} ${t('shBars')}` : '', s.kg ? `${n(s.kg)} ${t('u_kg')}` : ''].filter(Boolean).join(' · ');
  $('shPdf').href = `/work/sheets/${s.no}.pdf`;
  document.querySelectorAll('#shList button').forEach((b, i) => b.classList.toggle('on', i === k));
}
function shDraw() {
  if (!SH) return;
  $('shList').innerHTML = SH.sheets.map((s, i) => `<li><button type="button" data-i="${i}"><i>${s.no}</i><b>${s.element}</b></button></li>`).join('');
  $('shList').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => shShow(+b.dataset.i)));
  $('shN').textContent = n(SH.sheets.length); $('shMin').textContent = SH.minutes ? `${n(SH.minutes, 1)} ${t('shMinU')}` : '—';
  shShow(shAt);
}
function shZoom(open) {
  const z = $('shZoom'); if (open && !SH) return;
  z.classList.toggle('open', open); z.classList.remove('big'); z.setAttribute('aria-hidden', String(!open));
  if (open) z.querySelector('img').src = `/work/sheets/${SH.sheets[shAt].no}_full.webp`;
}
function shInit() {
  $('shOpen').addEventListener('click', () => shZoom(true));
  $('shZoomClose').addEventListener('click', () => shZoom(false));
  $('shZoom').querySelector('img').addEventListener('click', () => $('shZoom').classList.toggle('big'));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('shZoom').classList.contains('open')) shZoom(false); });
}
export const shEnter = () => shLoad().then(shDraw);
export const shLeave = () => shZoom(false);
export function shProgress(p) {
  if (!SH) return;
  const k = Math.min(SH.sheets.length - 1, Math.floor(Math.min(0.999, p / 0.92) * SH.sheets.length));
  if (k !== shScroll) { shScroll = k; shShow(k); } // the scroll moves through the set; a click on the list wins until the next step
}

// ---------- section hooks ----------
export function worksInit() {
  document.querySelectorAll('#qsScale .chip').forEach((b) => b.addEventListener('click', () => { qsScale = b.dataset.k; qsDraw(); }));
  $('qsTabs').innerHTML = Object.keys(SEC).map((s) => `<button type="button" class="chip" data-s="${s}" data-i18n="${SEC[s]}">${t(SEC[s])}</button>`).join('');
  document.querySelectorAll('#qsTabs .chip').forEach((b) => b.addEventListener('click', () => { qsSection = b.dataset.s; qsDraw(); }));
  fmInit(); shInit();
  onLang(() => { qsDraw(); clDraw(); ipcDraw(); shDraw(); if ($('fmList').innerHTML) fmDraw(false); });
}
export const qsEnter = () => { stills('qsStills', [0, 1, 2].map((i) => `/work/qs/s${i}.webp`)); return load().then(qsDraw); };
export const clEnter = () => { stills('clStills', ['v0_all', 'v1_beam', 'v3_slab'].map((f) => `/work/clash/${f}.webp`)); return load().then(clDraw); };
export const ipcEnter = () => { const v = $('ipcBg'); if (!v.src) v.src = '/work/site_pour.mp4'; v.play().catch(() => {}); return load().then(ipcDraw); };
export const ipcLeave = () => $('ipcBg').pause();
export const filmsEnter = () => fmDraw(true);
export const filmsLeave = () => $('fmVideo').pause();

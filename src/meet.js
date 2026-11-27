// The screens added after the review meeting of 27 Nov 2026 (text: i18n_meet.js).
// - howInit: every screen's panel says how it works, in three lines (starts from / what is done / what you get)
// - design: the consultant's drawing set of villa 150 B (public/work/design/, exported from Revit) + outline specification
// - boq: the QS team's Excel workbook, drawn like Excel from public/data/boq_book.json, and the .xlsx to download
// - maint: predictive maintenance, from sensor to work order, as a running sequence
// - ops: running the compound, parts 1 to 6 of the operation proposal
// - why: the company's credentials
import gsap from 'gsap';
import { t, getLang, onLang, fmtNum } from './i18n.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
function stills(boxId, files) {
  const box = $(boxId); if (!box || box.children.length) return;
  files.forEach((f, i) => { const im = document.createElement('img'); im.alt = ''; im.decoding = 'async'; im.src = f; im.classList.toggle('on', i === 0); box.appendChild(im); });
}

// ---------- how it works: one block in every side panel, after the opening sentence ----------
function howDraw() {
  const L = t('howL');
  document.querySelectorAll('.how[data-how]').forEach((el) => {
    const lines = t('how_' + el.dataset.how);
    el.innerHTML = `<p class="how-h">${t('howHead')}</p><ol>${lines.map((s, i) => `<li><i>${L[i]}</i><span>${esc(s)}</span></li>`).join('')}</ol>`;
  });
}
export function howInit() {
  document.querySelectorAll('.sec').forEach((sec) => {
    const side = sec.querySelector('.side'); if (!side || side.querySelector('.how')) return;
    if (!Array.isArray(t('how_' + sec.id))) return;
    const el = document.createElement('div'); el.className = 'how'; el.dataset.how = sec.id;
    // after the kicker, the headline and the sentence under it
    const lead = [...side.children].find((c) => c.matches('p.muted:not(.small), p.lead'));
    if (lead) lead.after(el); else side.prepend(el);
  });
  howDraw();
}

// ---------- consultant: the design drawings ----------
let DS = null, dsLoading = null, dsAt = 0, dsScroll = -1;
const dsLoad = () => dsLoading ??= fetch('/work/design/index.json').then((r) => (r.ok ? r.json() : null)).then((d) => { DS = Array.isArray(d) && d.length ? d : null; }).catch(() => { DS = null; });
const disc = (no) => (no.match(/^[A-Z]/) || ['A'])[0];
function dsShow(k) {
  if (!DS) return;
  dsAt = k; const s = DS[k], im = $('dsImg'), src = `/work/design/${s.no}.webp`;
  if (!im.src.endsWith(src)) { im.style.opacity = 0; im.onload = () => { im.style.opacity = 1; }; im.src = src; }
  im.alt = `${s.no} ${s.title}`;
  $('dsCap').textContent = [s.no, getLang() === 'ar' && s.title_ar ? s.title_ar : s.title, s.scale].filter(Boolean).join(' · ');
  $('dsPdf').href = `/work/design/${s.no}.pdf`;
  document.querySelectorAll('#dsList button').forEach((b, i) => b.classList.toggle('on', i === k));
  const d = disc(s.no), spec = t('spec')[d] || [];
  $('dsSpecH').textContent = `${t('dsSpec')} · ${t('dsDisc')[d] || ''}`;
  $('dsSpecL').innerHTML = spec.map((x) => `<li>${esc(x)}</li>`).join('');
}
function dsDraw() {
  if (!DS) return;
  $('dsList').innerHTML = DS.map((s, i) => `<li><button type="button" data-i="${i}"><i>${s.no}</i><b>${esc(getLang() === 'ar' && s.title_ar ? s.title_ar : s.title)}</b></button></li>`).join('');
  $('dsList').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => dsShow(+b.dataset.i)));
  dsShow(dsAt);
}
function dsZoom() {
  if (!DS) return;
  const z = $('shZoom'); z.querySelector('img').src = `/work/design/${DS[dsAt].no}_full.webp`;
  z.classList.add('open'); z.classList.remove('big'); z.setAttribute('aria-hidden', 'false');
}
export const dsEnter = () => dsLoad().then(dsDraw);
export function dsProgress(p) {
  if (!DS) return;
  const k = Math.min(DS.length - 1, Math.floor(Math.min(0.999, p / 0.92) * DS.length));
  if (k !== dsScroll) { dsScroll = k; dsShow(k); }
}

// ---------- contractor: the BOQ workbook, drawn like Excel ----------
let BK = null, bkLoading = null, xlAt = -1, xlScroll = -1, xlTimer = 0, xlCell = 0;
const bkLoad = () => bkLoading ??= fetch('/data/boq_book.json').then((r) => r.json()).then((d) => { BK = d; });
const col = (i) => String.fromCharCode(65 + i);
const cv = (c) => (Array.isArray(c) ? c[0] : c);
const cst = (c) => (Array.isArray(c) ? c[1] : '');
function cfmt(c) {
  const v = cv(c); if (v == null || v === '') return '';
  if (typeof v === 'number') { const f = Array.isArray(c) ? c[2] : ''; return /%/.test(f) || (v > 0 && v < 1 && !Number.isInteger(v) && f.includes('0%')) ? (v * 100).toFixed(1) + '%' : v.toLocaleString('en-US', { maximumFractionDigits: 3 }); }
  return String(v);
}
function xlSheet(k) {
  if (!BK) return;
  xlAt = k; const S = BK.sheets[k];
  const ncol = S.widths.length;
  const head = `<tr><th class="xl-c"></th>${S.widths.map((w, i) => `<th style="width:${Math.max(46, Math.min(w, 520))}px">${col(i)}</th>`).join('')}</tr>`;
  const body = S.rows.map((r, ri) => `<tr><th class="xl-r">${ri + 1}</th>${Array.from({ length: ncol }, (_, ci) => {
    const c = r[ci], v = cv(c), st = cst(c);
    return `<td class="${typeof v === 'number' ? 'n' : ''}${st.includes('b') ? ' b' : ''}${st.includes('h') ? ' h' : ''}" data-r="${ri}" data-c="${ci}">${esc(cfmt(c))}</td>`;
  }).join('')}</tr>`).join('');
  $('xlGrid').innerHTML = `<table><thead>${head}</thead><tbody>${body}</tbody></table>`;
  $('xlTabs').querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === k));
  xlCell = 0; xlPick(0, 0);
}
function xlPick(r, c) {
  const grid = $('xlGrid'), td = grid.querySelector(`td[data-r="${r}"][data-c="${c}"]`); if (!td) return;
  grid.querySelectorAll('td.sel').forEach((x) => x.classList.remove('sel')); td.classList.add('sel');
  const S = BK.sheets[xlAt], raw = cv(S.rows[r]?.[c]);
  $('xlRef').textContent = `${col(c)}${r + 1}`; $('xlVal').textContent = raw == null ? '' : String(raw);
  // keep the selected cell in view inside the grid, not the page
  const top = td.offsetTop - grid.clientHeight / 2; if (Math.abs(grid.scrollTop - top) > grid.clientHeight * 0.3) grid.scrollTo({ top: Math.max(0, top), behavior: calm ? 'auto' : 'smooth' });
}
// the selection walks down the quantity column, the way a QS checks a bill
function xlWalk() {
  if (!BK || xlAt < 0) return;
  const S = BK.sheets[xlAt], c = S.widths.length > 4 ? 4 : S.widths.length > 2 ? 2 : 0;
  const rows = S.rows.map((r, i) => (cv(r?.[c]) !== '' && cv(r?.[c]) != null ? i : -1)).filter((i) => i >= 0);
  if (!rows.length) return; xlCell = (xlCell + 1) % rows.length; xlPick(rows[xlCell], c);
}
function xlDraw() {
  if (!BK) return;
  $('xlTabs').innerHTML = BK.sheets.map((s, i) => `<button type="button" data-i="${i}">${esc(s.name)}</button>`).join('');
  $('xlTabs').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => xlSheet(+b.dataset.i)));
  const sum = BK.sheets.find((s) => s.name === 'Summary'), boq = BK.sheets.find((s) => s.name === 'BOQ');
  const find = (label) => sum?.rows.find((r) => String(cv(r?.[0]) || '').startsWith(label));
  const f = (label, d) => { const r = find(label); return r ? fmtNum(cv(r[2]), d) : '—'; };
  $('xlK1').textContent = boq ? fmtNum(boq.rows.length - 1) : '—';
  $('xlK2').textContent = `${f('Concrete', 1)} ${t('u_m3')}`; $('xlK3').textContent = `${f('Reinforcement', 2)} ${t('u_t')}`; $('xlK4').textContent = f('Rebar bars', 0);
  xlSheet(Math.max(0, xlAt));
}
export const xlEnter = () => bkLoad().then(() => { xlDraw(); clearInterval(xlTimer); if (!calm) xlTimer = setInterval(xlWalk, 1100); });
export const xlLeave = () => clearInterval(xlTimer);
export function xlProgress(p) {
  if (!BK) return;
  const n = BK.sheets.length - 1; // Notes is opened by a click
  const k = Math.min(n - 1, Math.floor(Math.min(0.999, p / 0.9) * n));
  if (k !== xlScroll) { xlScroll = k; xlSheet(k); }
}

// ---------- operator: predictive maintenance, one stage after another ----------
let mtTl = null;
const VIB = [2.1, 2.2, 2.0, 2.3, 2.2, 2.6, 3.1, 3.9, 4.8, 6.2, 7.4, 9.0];
function mtSpark(n) {
  const w = 180, h = 54, mx = 10, pts = VIB.slice(0, n).map((v, i) => `${(i / (VIB.length - 1)) * w},${h - (v / mx) * h}`);
  return `<svg viewBox="0 0 ${w} ${h}" class="mt-spark" aria-hidden="true"><line x1="0" x2="${w}" y1="${h - 0.45 * h}" y2="${h - 0.45 * h}" class="lim"/><polyline points="${pts.join(' ')}"/></svg>`;
}
function mtDraw() {
  const st = t('mtSt'), tx = t('mtTx');
  $('mtCards').innerHTML = st.map((s, k) => `<article class="mt-card" data-k="${k}"><small><b>${String(k + 1).padStart(2, '0')}</b> ${s}</small><div class="mt-vis" id="mtV${k}"></div><p>${esc(tx[k])}</p></article>`).join('');
  $('mtKpis').innerHTML = t('mtK').map((k, i) => `<div><small>${k}</small><b>${t('mtKv')[i]}</b></div>`).join('') + `<em class="sample">${t('sample')}</em>`;
  mtStage(-1, 0);
}
// the look of each card at a given step (k = the stage now running, f = 0..1 through it)
function mtStage(k, f) {
  document.querySelectorAll('#mtCards .mt-card').forEach((c, i) => { c.classList.toggle('on', i === k); c.classList.toggle('done', i < k); });
  const now = (i) => (i < k ? 1 : i === k ? f : 0);
  const v0 = Math.max(1, Math.round(now(0) * VIB.length));
  $('mtV0').innerHTML = `<b class="mt-big">${VIB[v0 - 1].toFixed(1)}<small> mm/s</small></b><span>${t('mtAsset')} · ${t('mtVib')}</span>${mtSpark(v0)}`;
  const hs = Math.round(92 - 51 * now(1)), r = 22, C = 2 * Math.PI * r;
  $('mtV1').innerHTML = `<div class="mt-ring"><svg viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="${r}" class="bg"/><circle cx="28" cy="28" r="${r}" class="fg ${hs < 60 ? 'bad' : ''}" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - hs / 100)}"/></svg><b>${fmtNum(hs)}%</b></div><span>${t('mtHealth')}</span>${now(1) > 0.5 ? `<em>${esc(t('mtWhy'))}</em>` : ''}`;
  $('mtV2').innerHTML = `<b class="mt-mid">${t('mtPart')}</b><dl><div><dt>${t('mtStock')}</dt><dd>${fmtNum(0)}</dd></div><div><dt>${t('mtPR')}</dt><dd>${now(2) > 0.4 ? 'PR-0117' : '…'}</dd></div></dl>`;
  $('mtV3').innerHTML = `<dl><div><dt>${t('mtAmt')}</dt><dd>EGP ${fmtNum(4850)}</dd></div></dl>${now(3) > 0.5 ? `<span class="mt-stamp">${t('mtOk')}</span><span>${t('mtBy')}</span>` : '<span class="mt-wait"><i></i><i></i><i></i></span>'}`;
  $('mtV4').innerHTML = `<div class="mt-phone ${now(4) > 0.25 ? 'ping' : ''}"><i class="cam"></i>${now(4) > 0.25 ? `<div class="note"><small>WO-1581</small><b>${t('mtWO')}</b><span>${t('mtAsset')} · ${t('mtWhere')}</span><em>${t('mtEta')}</em></div>` : ''}</div>`;
  const line = $('mtPulse'); if (line) line.style.setProperty('--p', Math.max(0, Math.min(1, (k + f) / 5)));
}
function mtPlay() {
  mtTl?.kill();
  if (calm) { mtStage(4, 1); return; }
  const o = { x: -0.4 };
  mtTl = gsap.timeline({ repeat: -1, repeatDelay: 2.4 })
    .to(o, { x: 5, duration: 11, ease: 'none', onUpdate: () => { const k = Math.floor(o.x); mtStage(Math.min(4, k), k > 4 ? 1 : o.x - k); } })
    .to({}, { duration: 1.6 });
}
export const mtEnter = () => { stills('mtStills', ['/aerial/night.jpg']); mtDraw(); mtPlay(); };
export const mtLeave = () => { mtTl?.kill(); mtTl = null; };

// ---------- operator: running the compound, six parts ----------
let opAt = -1, opScroll = -1;
function opShow(k) {
  const O = t('ops')[k]; if (!O) return;
  opAt = k;
  $('opTabs').querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === k));
  $('opSteps').innerHTML = O.s.map((s) => `<li>${esc(s)}</li>`).join('');
  $('opGetT').textContent = O.g;
  $('opHead').textContent = `${String(k + 1).padStart(2, '0')} · ${O.h}`;
  const sheet = $('opSheet'); sheet.classList.toggle('journey', !!O.journey);
  if (O.journey) {
    $('opKpis').innerHTML = '';
    $('opTable').innerHTML = `<tbody>${O.journey.map(([a, b], i) => `<tr class="jr" style="--d:${i * 0.09}s"><td><i class="jr-dot">${fmtNum(i + 1)}</i></td><td><b>${esc(a)}</b><small>${esc(b)}</small></td></tr>`).join('')}</tbody>`;
  } else {
    $('opKpis').innerHTML = O.k.map(([v, l], i) => `<div style="--d:${i * 0.08}s"><b>${esc(v)}</b><small>${esc(l)}</small></div>`).join('');
    $('opTable').innerHTML = `<thead><tr>${O.c.map((c, i) => `<th class="${i && i < 3 && !O.bars ? '' : ''}">${esc(c)}</th>`).join('')}</tr></thead><tbody>${O.r.map((r, i) => `<tr style="--d:${0.12 + i * 0.08}s">${r.map((c, j) => {
      if (Array.isArray(c)) return `<td><span class="pill ${c[1]}">${esc(c[0])}</span></td>`;
      if (O.bars && j === 2) { const a = parseFloat(String(c).replace(/[^\d.]/g, '')) || +toWest(c); return `<td class="op-bar"><span><i style="--w:${Math.min(100, a / 1.2)}%" class="${a > 100 ? 'over' : ''}"></i></span><b>${esc(c)}</b></td>`; }
      return `<td>${esc(c)}</td>`;
    }).join('')}</tr>`).join('')}</tbody>`;
  }
  // replay the entry of the table rows and figures
  sheet.classList.remove('in'); void sheet.offsetWidth; sheet.classList.add('in');
}
const toWest = (s) => String(s).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
function opDraw() {
  $('opTabs').innerHTML = t('ops').map((o, i) => `<button type="button" class="chip" data-i="${i}">${esc(o.n)}</button>`).join('');
  $('opTabs').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => opShow(+b.dataset.i)));
  opShow(Math.max(0, opAt));
}
export const opEnter = () => { stills('opStills', ['/aerial/night.jpg']); opDraw(); };
export function opProgress(p) {
  const n = t('ops').length, k = Math.min(n - 1, Math.floor(Math.min(0.999, p / 0.9) * n));
  if (k !== opScroll) { opScroll = k; opShow(k); }
}

// ---------- why WideVues ----------
function whyDraw() {
  $('whyGrid').innerHTML = t('why').map(([a, b], i) => `<article style="--d:${i * 0.1}s"><i>${String(i + 1).padStart(2, '0')}</i><b>${esc(a)}</b><span>${esc(b)}</span></article>`).join('');
}
export const whyEnter = () => { stills('whyStills', ['/aerial/day.jpg']); whyDraw(); };

export function meetInit() {
  $('dsOpen').addEventListener('click', dsZoom);
  onLang(() => {
    howDraw();
    if (DS) dsDraw();
    if (BK) xlDraw();
    if ($('mtCards').children.length) { mtDraw(); }
    if ($('opTabs').children.length) opDraw();
    if ($('whyGrid').children.length) whyDraw();
  });
}

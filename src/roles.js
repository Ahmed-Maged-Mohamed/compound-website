// The role screens (27 Nov restructure): each part answers the questions that role asks in its own week.
//   Developer  · overview (sales, progress, money, decisions) · decisions waiting
//   Consultant · certify the contractor's claim · site inspections
//   Contractor · builder's work list
// Plus the film box: the six films recorded while the AI worked open from a "Watch the AI do this" button in the
// section each one proves (the separate films screen is gone).
// Data: public/data/roles.json (tools/build_roles_data.py), units.json, ipc.json. REAL vs DEMO is stated on screen.
import { t, getLang, onLang, fmtNum } from './i18n.js';

const $ = (id) => document.getElementById(id);
let D = null, U = null, I = null, loading = null;
const load = () => loading ??= Promise.all(['roles', 'units', 'ipc'].map((f) => fetch(`/data/${f}.json`).then((r) => r.json())))
  .then(([d, u, i]) => { D = d; U = u.units || u; I = i; });
const n = (v, d = 0) => fmtNum(v, d);
const M = (v) => `${fmtNum(v, 1)} ${t('u_M')}`; // v in EGP million
const ar = () => getLang() === 'ar';
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const pair = (p) => esc(p).replace(' x ', ' × ');

// one full-screen picture behind the section, loaded when the section is first entered
function pic(box, src) {
  const b = $(box); if (b.querySelector('img')) return;
  const im = new Image(); im.alt = ''; im.decoding = 'async'; im.className = 'on'; im.src = src; b.appendChild(im);
}
const head = (cols) => `<thead><tr>${cols.map(([k, num]) => `<th class="${num ? 'num' : ''}">${t(k)}</th>`).join('')}</tr></thead>`;

// ---------- developer · overview ----------
function ovDraw() {
  if (!D) return;
  const by = (s) => U.filter((u) => u.status === s), sold = by('sold'), res = by('reserved'), av = by('available');
  const last = I.certificates[I.certificates.length - 1];
  $('ovSold').textContent = n(sold.length); $('ovRes').textContent = n(res.length); $('ovAv').textContent = n(av.length);
  $('ovSales').textContent = M([...sold, ...res].reduce((a, u) => a + (u.price || 0), 0) / 1e6);
  $('ovBuilt').textContent = `${n(last.pct, 1)}%`; $('ovPaid').textContent = M(last.gross_cum / 1e6);
  $('ovDec').textContent = n(D.design_items + D.variations.length);
  const comp = {}; U.forEach((u) => { const c = comp[u.compound || '—'] ||= { all: 0, sold: 0, reserved: 0, available: 0 }; c.all++; c[u.status] = (c[u.status] || 0) + 1; });
  $('ovTable').innerHTML = head([['ovC1'], ['ovC2', 1], ['ovC3', 1], ['ovC4', 1], ['ovC5', 1]]) + '<tbody>'
    + Object.entries(comp).sort((a, b) => b[1].all - a[1].all).map(([k, c]) => `<tr><td>${esc(t('cmp_' + k) !== 'cmp_' + k ? t('cmp_' + k) : k)}</td><td class="num">${n(c.all)}</td><td class="num">${n(c.sold)}</td><td class="num">${n(c.reserved)}</td><td class="num">${n(c.available)}</td></tr>`).join('') + '</tbody>';
}

// ---------- developer · decisions ----------
function decDraw() {
  if (!D) return;
  const all = [...D.decisions, ...D.variations], k = all.reduce((a, x) => a + x.egp_k, 0);
  $('decN').textContent = n(D.design_items); $('decV').textContent = n(D.variations.length);
  $('decCost').textContent = M(k / 1000); $('decDays').textContent = `${n(Math.max(...all.map((x) => x.days)))} ${t('u_days')}`;
  $('decTable').innerHTML = head([['decC1'], ['decC2', 1], ['decC3', 1], ['decC4', 1]]) + '<tbody>'
    + D.decisions.map((x) => `<tr><td><b>${pair(x.pair)}</b><small>${esc(ar() ? x.action_ar : x.action)}</small></td><td class="num">${n(x.n)}</td><td class="num">${n(x.egp_k)}</td><td class="num">${n(x.days)}</td></tr>`).join('')
    + D.variations.map((v) => `<tr class="vo"><td><b>${v.id}</b><small>${esc(ar() ? v.what_ar : v.what)}</small></td><td class="num">1</td><td class="num">${n(v.egp_k)}</td><td class="num">${n(v.days)}</td></tr>`).join('') + '</tbody>';
}

// ---------- consultant · certify the claim ----------
function cerDraw() {
  if (!D) return;
  const c = D.certificate, names = t('stages');
  $('cerClaim').textContent = M(c.gross_m + c.over_m); $('cerMeas').textContent = M(c.gross_m);
  $('cerCut').textContent = M(c.over_m); $('cerDue').textContent = M(c.due_m);
  $('cerTable').innerHTML = head([['cerC1'], ['cerC2', 1], ['cerC3', 1], ['cerC4', 1]]) + '<tbody>'
    + D.certify.map((s, i) => { const d = s.claimed - s.measured; return `<tr class="${d > 0.05 ? 'flag' : ''}"><td>${esc(Array.isArray(names) && names[i] ? names[i] : s.stage)}</td><td class="num">${n(s.claimed, 1)}</td><td class="num">${n(s.measured, 1)}</td><td class="num">${d > 0.05 ? '+' + n(d, 1) : '—'}</td></tr>`; }).join('') + '</tbody>';
}

// ---------- consultant · inspections ----------
function insDraw() {
  if (!D) return;
  const L = D.inspections, ok = L.filter((x) => x.result === 'ok').length, ir = L.filter((x) => x.no.startsWith('IR')).length;
  $('insN').textContent = n(L.length); $('insOk').textContent = `${n((ok / ir) * 100)}%`; $('insOpen').textContent = n(L.filter((x) => x.result === 'open').length);
  $('insTable').innerHTML = head([['insC1'], ['insC2'], ['insC3'], ['insC4']]) + '<tbody>'
    + L.map((x) => `<tr><td class="mono">${x.no}</td><td>${esc(ar() ? x.what_ar : x.what)}</td><td class="mono">${x.batch}</td><td><span class="pill ${x.result}">${t('res_' + x.result)}</span></td></tr>`).join('') + '</tbody>';
}

// ---------- contractor · builder's work ----------
function bwDraw() {
  if (!D) return;
  const B = D.builders_work;
  $('bwN').textContent = n(B.length); $('bwGF').textContent = n(D.builders_by_level.GF); $('bwFF').textContent = n(D.builders_by_level.FF); $('bwWalls').textContent = n(D.builders_in_walls);
  $('bwTable').innerHTML = head([['bwC1', 1], ['bwC2'], ['bwC3'], ['bwC4', 1]]) + '<tbody>'
    + B.map((x, i) => `<tr><td class="num">${n(i + 1)}</td><td>${t('lv' + x.level)}</td><td><b>${pair(x.pair)}</b><small class="mono">${esc(x.a)} · ${esc(x.b)}</small></td><td class="num">${n(x.mm, 1)} ${t('u_mm')}</td></tr>`).join('') + '</tbody>';
}

// ---------- the film box ----------
// the button under each side panel: the full film that proves the section
const WATCH = { overview: 'F6_showreel', engineering: 'F1_dwg_bim', sheets: 'F2_rebar', coord: 'F4_navis', qs: 'F3_qs', ipc: 'F5_4d_ipc', assets: 'FM_iot', fm: 'FM_twin' };
// the card in the corner: the short version (public/work/shorts, film/kit/make_shorts.py) plays muted while the section is on screen
const CARD = {}; // 27 Nov: no corner cards; the films have their own section (#films)
// engineering films open in full (public/work/films); the platform recordings open as their 1080p short
const full = (f) => (f.startsWith('FM_') ? [`/work/shorts/${f}_hd.mp4`, `/work/shorts/${f}.jpg`] : [`/work/films/${f}.mp4`, `/work/films/${f}.jpg`]);
function openFilm(f) {
  const v = $('fbVideo'), box = $('filmBox'), [src, poster] = full(f);
  document.querySelectorAll('.sec video[data-src]').forEach((x) => x.pause());
  if (!v.src.endsWith(src)) { v.poster = poster; v.src = src; }
  box.dataset.film = f; fbText();
  box.classList.add('open'); box.setAttribute('aria-hidden', 'false');
  dispatchEvent(new CustomEvent('masar:modal', { detail: true }));
  v.currentTime = 0; v.play().catch(() => {});
}
function closeFilm() {
  const box = $('filmBox'); if (!box.classList.contains('open')) return;
  $('fbVideo').pause(); box.classList.remove('open'); box.setAttribute('aria-hidden', 'true');
  document.querySelectorAll('.sec.active video[data-src]').forEach((x) => x.play().catch(() => {}));
  dispatchEvent(new CustomEvent('masar:modal', { detail: false }));
}
function fbText() { const f = $('filmBox').dataset.film; if (!f) return; const [a, b] = t('film_' + f); $('fbTitle').textContent = a; $('fbLine').textContent = b; }

export function rolesInit() {
  // the watch buttons go into the side panels before steps.js splits them into blocks (they open with the block above)
  Object.entries(WATCH).forEach(([sec, f]) => {
    const side = document.querySelector(`#${sec} .side`); if (!side || side.querySelector('.watch')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'watch'; b.dataset.film = f;
    b.innerHTML = '<i aria-hidden="true"></i><span data-i18n="watchAI"></span>'; b.querySelector('span').textContent = t('watchAI');
    side.insertBefore(b, side.querySelector('.note') || null);
    b.addEventListener('click', () => openFilm(f));
  });
  // the film cards
  Object.entries(CARD).forEach(([sec, f]) => {
    const host = document.querySelector(`#${sec} .sticky`) || $(sec); if (!host || host.querySelector('.fcard')) return;
    const fig = document.createElement('figure'); fig.className = 'fcard';
    fig.innerHTML = `<button type="button" class="v-open" data-film="${f}"><video muted loop playsinline preload="none" poster="/work/shorts/${f}.jpg" data-src="/work/shorts/${f}.mp4"></video><span class="fc-play" aria-hidden="true"></span></button><figcaption></figcaption>`;
    host.appendChild(fig);
  });
  const caps = () => document.querySelectorAll('.fcard').forEach((fig) => { fig.querySelector('figcaption').textContent = t('film_' + fig.querySelector('[data-film]').dataset.film)[0] + ' · ' + t('fcWatch'); });
  caps(); onLang(caps);
  document.querySelectorAll('.v-open').forEach((b) => b.addEventListener('click', () => openFilm(b.dataset.film)));
  // a section's short videos play while it is on screen (it carries .active), and stop when it leaves
  const sync = (sec) => sec.querySelectorAll('video[data-src]').forEach((v) => {
    if (sec.classList.contains('active') && !$('filmBox').classList.contains('open')) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause();
  });
  const mo = new MutationObserver((ms) => ms.forEach((m) => sync(m.target)));
  document.querySelectorAll('.sec').forEach((sec) => { if (sec.querySelector('video[data-src]')) mo.observe(sec, { attributes: true, attributeFilter: ['class'] }); });
  $('fsVideo').addEventListener('ended', () => fsShow((fsAt + 1) % PLAY.length, true));
  $('fsOpen').addEventListener('click', () => openFilm(PLAY[fsAt]));
  onLang(() => { if ($('fsList').children.length) fsDraw(); });
  $('fbClose').addEventListener('click', closeFilm);
  $('filmBox').addEventListener('click', (e) => { if (e.target.id === 'filmBox') closeFilm(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeFilm(); });
  onLang(() => { ovDraw(); decDraw(); cerDraw(); insDraw(); bwDraw(); fbText(); });
}

// ---------- V · the AI at work: the shorts on one player ----------
// The six engineering films (shortened) and the platform recordings, one after the other. A click on the player,
// or on the name of the film playing, opens it in full with sound.
const PLAY = ['F6_showreel', 'F1_dwg_bim', 'F2_rebar', 'F3_qs', 'F4_navis', 'F5_4d_ipc', 'FM_twin', 'FM_ai', 'FM_lease'];
let fsAt = 0, fsScroll = -1;
function fsShow(k, play) {
  fsAt = k; const f = PLAY[k], v = $('fsVideo');
  if (!v.src.endsWith(`/work/shorts/${f}.mp4`)) { v.poster = `/work/shorts/${f}.jpg`; v.src = `/work/shorts/${f}.mp4`; }
  if (play && $('films').classList.contains('active')) v.play().catch(() => {});
  const [a, b] = t('film_' + f); $('fsCap').textContent = `${a} · ${b}`;
  document.querySelectorAll('#fsList button').forEach((x, i) => x.classList.toggle('on', i === k));
}
function fsDraw() {
  $('fsList').innerHTML = PLAY.map((f, i) => `<li><button type="button" data-i="${i}"><i>${String(i + 1).padStart(2, '0')}</i><b>${esc(t('film_' + f)[0])}</b></button></li>`).join('');
  $('fsList').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { fsShow(+b.dataset.i, true); }));
  fsShow(fsAt, false);
}
export const fsEnter = () => { if (!$('fsList').children.length) fsDraw(); fsShow(fsAt, true); };
export function fsProgress(p) { // scrolling through the section moves through the list; a click wins until the next step
  const k = Math.min(PLAY.length - 1, Math.floor(Math.min(0.999, p / 0.94) * PLAY.length));
  if (k !== fsScroll) { fsScroll = k; fsShow(k, true); }
}

export const ovEnter = () => { pic('ovStill', '/aerial/day.jpg'); return load().then(ovDraw); };
export const decEnter = () => { pic('decStill', '/work/clash/v1_beam.webp'); return load().then(decDraw); };
export const cerEnter = () => { pic('cerStill', '/eng/structure.jpg'); return load().then(cerDraw); };
export const insEnter = () => { pic('insStill', '/work/qs/s2.webp'); return load().then(insDraw); };
export const bwEnter = () => { pic('bwStill', '/work/clash/v3_slab.webp'); return load().then(bwDraw); };

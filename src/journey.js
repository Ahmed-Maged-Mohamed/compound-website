// Journeys: one path through the site per visitor role. A path is an ordered list of section ids; main.js takes the
// other sections out of the page, so scrolling, the rail, the menu and auto-play only see that path.
// This file holds the paths, the "who are you?" chooser, the screen header (step, title, goal) and the step bar.
// All text is in i18n.js: r_<role> (name, line), g_<section> (goal), g_<role>_<section> (goal for one role).
import { t, onLang, fmtNum, getLang } from './i18n.js';

const $ = (id) => document.getElementById(id);

export const ROLES = {
  buyer: ['film1', 'morph', 'units', 'villa', 'gallery', 'film2', 'contact'],
  owner: ['film1', 'units', 'd4', 'd5', 'ipc', 'fm', 'contact'],
  consultant: ['film1', 'engineering', 'coord', 'd4', 'ipc', 'films', 'contact'],
  designer: ['film1', 'morph', 'engineering', 'coord', 'films', 'contact'],
  cost: ['film1', 'qs', 'd5', 'ipc', 'films', 'contact'],
  contractor: ['film1', 'qs', 'coord', 'd4', 'ipc', 'contact'],
  fm: ['film1', 'film2', 'fm', 'engineering', 'contact'],
};
const ROLE_KEY = 'masar-role';

export let role = null;
export let steps = [];
let at = null, allIds = [], estimate = () => 0, onPick = () => {};

const fill = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
export const roleName = (r = role) => (r ? t('r_' + r)[0] : '');
export const isPro = (r = role) => !!r && r !== 'buyer' && r !== 'all';
// the name of a screen on a path: the last one is a visit for buyers, a conversation for everyone else
export const title = (id, r = role) => (id === 'contact' && isPro(r) ? t('ctaPro') : t('nav_' + id));
export const pathOf = (r) => (r === 'all' ? allIds : ROLES[r]);
// the path as one line: "Arrival → Quantities → Cost · 5D → …" (skip: leave out the first and last screens)
const arrow = () => (getLang() === 'ar' ? ' ← ' : ' → ');
export const route = (r = role, skip = false) => (skip ? pathOf(r).slice(1, -1) : pathOf(r)).map((id) => title(id, r)).join(arrow());
export function goal(id) {
  const k = `g_${role}_${id}`, v = t(k);
  return v !== k ? v : t('g_' + id);
}
export function savedRole() {
  const q = new URLSearchParams(location.search).get('for');
  if (q && (q in ROLES || q === 'all')) return q;
  return null;
}
const lastRole = () => { try { return localStorage.getItem(ROLE_KEY); } catch (e) { return null; } };

export function setRole(r) {
  role = r; steps = pathOf(r).slice();
  try { localStorage.setItem(ROLE_KEY, r); } catch (e) { /* storage blocked */ }
  const u = new URL(location.href); u.searchParams.set('for', r); history.replaceState(null, '', u);
  document.body.dataset.role = r; document.body.classList.add('journey');
  $('jbar').innerHTML = steps.map(() => '<i><b></b></i>').join('');
  at = null; barKey = '';
}

// ---------- the screen header: "Step 3 of 7 · Choose your villa" + the goal of that screen ----------
export function setStep(id) {
  if (!role) return;
  at = id;
  const k = steps.indexOf(id);
  $('jhStep').textContent = `${fill(t('jStep'), { k: fmtNum(k + 1), n: fmtNum(steps.length) })} · ${title(id)}`;
  $('jhGoal').textContent = goal(id);
  $('chNum').textContent = `${fmtNum(k + 1)}/${fmtNum(steps.length)}`;
  $('chName').textContent = roleName();
  $('jhPrev').disabled = k <= 0; $('jhNext').disabled = k >= steps.length - 1;
  const jh = $('jh'); jh.classList.remove('in'); void jh.offsetWidth; jh.classList.add('in');
}
let barKey = '';
export function setBar(id, p) {
  const k = steps.indexOf(id), key = `${k}:${p.toFixed(3)}`;
  if (key === barKey) return; // nothing moved since the last frame
  barKey = key;
  const segs = $('jbar').children;
  for (let i = 0; i < segs.length; i++) segs[i].firstChild.style.transform = `scaleX(${i < k ? 1 : i === k ? p : 0})`;
}
export function setAuto(on, paused) {
  const b = $('jhPlay');
  b.classList.toggle('playing', on);
  b.setAttribute('aria-label', t(on ? 'jPause' : 'jAuto'));
  $('jhNote').textContent = on ? t('jAutoOn') : paused ? t('jPaused') : '';
}
onLang(() => { if (at) setStep(at); setAuto($('jhPlay').classList.contains('playing'), false); drawPaths(); });

// ---------- the chooser ----------
const minutes = (r) => Math.max(1, Math.round(pathOf(r).reduce((a, id) => a + estimate(id), 0) / 60));
function drawPaths() {
  const last = role || lastRole();
  $('pathsGrid').innerHTML = Object.keys(ROLES).map((r, i) => {
    const [name, line] = t('r_' + r);
    return `<li style="--k:${i}"><button type="button" data-role="${r}" class="${r === last ? 'last' : ''}">`
      + `<span class="pt-n">${fmtNum(i + 1).padStart(2, fmtNum(0))}</span><b>${name}</b><small>${line}</small><span class="pt-route">${route(r, true)}</span>`
      + `<em>${fill(t('pathsMeta'), { n: fmtNum(ROLES[r].length), m: fmtNum(minutes(r)) })}</em></button></li>`;
  }).join('');
  $('pathsAll').textContent = `${t('pathsAll')} · ${fill(t('pathsMeta'), { n: fmtNum(allIds.length), m: fmtNum(minutes('all')) })}`;
}
export function openPaths() {
  const p = $('paths'); drawPaths();
  p.classList.add('open'); p.setAttribute('aria-hidden', 'false'); document.body.classList.add('paths-open');
  (p.querySelector('button.last') || p.querySelector('button'))?.focus({ preventScroll: true });
}
export function closePaths() {
  const p = $('paths');
  p.classList.remove('open'); p.setAttribute('aria-hidden', 'true'); document.body.classList.remove('paths-open');
}
export const pathsOpen = () => $('paths').classList.contains('open');

export function journeyInit({ ids, estimateOf, pick, close }) {
  allIds = ids; estimate = estimateOf; onPick = pick;
  $('paths').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-role]'); if (b) onPick(b.dataset.role); // (body carries data-role too)
    else if (e.target.closest('#pathsClose')) { closePaths(); close(); }
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && pathsOpen() && role) { closePaths(); close(); } });
}

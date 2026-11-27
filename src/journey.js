// Journeys: one path through the site per visitor role. A path is an ordered list of section ids; main.js takes the
// other sections out of the page, so scrolling, the rail, the menu and auto-play only see that path.
// This file holds the four parts (ROLES), the screen header (step, title, goal) and the step bar.
// There is no chooser and no view switch: the page shows all four parts in order, with a chapter card between parts.
// All text is in i18n.js: r_<role> (name, line), g_<section> (goal), g_<role>_<section> (goal for one role).
import { t, onLang, fmtNum, getLang } from './i18n.js';

const $ = (id) => document.getElementById(id);

// Four parts of the one page. Apart from the opening film and the contact screen, a section belongs to
// exactly ONE part: nothing is shown to two audiences. checkViews() fails loudly in development if that is broken.
export const FRAME = ['film1', 'contact'];
export const ROLES = {
  buyer: ['film1', 'morph', 'units', 'villa', 'track', 'gallery', 'film2', 'contact'],                 // the home, and the build of it
  owner: ['film1', 'overview', 'd5', 'contact'],                                                     // the developer: sales and money
  consultant: ['film1', 'engineering', 'design', 'coord', 'sheets', 'certify', 'inspections', 'contact'], // design, review, sign-off, certify, inspect
  contractor: ['film1', 'd4', 'buildwork', 'qs', 'boq', 'ipc', 'contact'],                            // what to build next, what to set, order, claim
  operator: ['film1', 'fm', 'twin', 'assets', 'maint', 'ops', 'leasing', 'contact'],                  // after handover: assets, maintenance, residents, cost
  ai: ['film1', 'films', 'why', 'contact'],                                                           // everyone: the AI at work, and who stands behind it
};
export function checkViews(all) {
  const seen = {};
  Object.entries(ROLES).forEach(([r, ids]) => ids.forEach((id) => { if (!FRAME.includes(id)) (seen[id] ||= []).push(r); }));
  const twice = Object.entries(seen).filter(([, rs]) => rs.length > 1).map(([id, rs]) => `${id}: ${rs.join(' + ')}`);
  const none = all.filter((id) => !FRAME.includes(id) && !seen[id]);
  if (twice.length || none.length) throw new Error(`views overlap or miss a section. In two views: ${twice.join('; ') || '-'}. In no view: ${none.join(', ') || '-'}`);
}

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
  const sum = t('sum_' + id); if (sum !== 'sum_' + id) return sum; // voice note 27 Nov: every screen says what it is about
  const r = role === 'all' ? PART[id] : role, k = `g_${r}_${id}`, v = t(k);
  return v !== k ? v : t('g_' + id);
}
// One page: every visitor sees all four parts in order (main.js SECTIONS). ROLES only says which part a section
// belongs to (its goal text and the overlap check); there is no view switch and no ?for= filter any more.
export const savedRole = () => 'all';
const PART = {}; Object.entries(ROLES).forEach(([r, ids]) => ids.forEach((id) => { if (!FRAME.includes(id)) PART[id] = r; }));

export function setRole(r) {
  role = r; steps = pathOf(r).slice();
  const u = new URL(location.href); if (u.searchParams.has('for')) { u.searchParams.delete('for'); history.replaceState(null, '', u); }
  document.body.dataset.role = r; document.body.classList.add('journey');
  $('jbar').innerHTML = steps.map(() => '<i><b></b></i>').join('');
  at = null; barKey = '';
}

// ---------- the screen header: "Step 3 of 7 · Choose your villa" + the goal of that screen ----------
const measureJh = () => { const jh = $('jh'); if (jh.offsetHeight) document.documentElement.style.setProperty('--jhb', `${Math.ceil(jh.offsetTop + jh.offsetHeight) + 8}px`); };
addEventListener('resize', () => requestAnimationFrame(measureJh));
// the bottom bar's height: everything anchored to the bottom of the screen sits above it (style.css --exb)
const measureExp = () => { const ex = $('exp'); document.documentElement.style.setProperty('--exb', `${ex && getComputedStyle(ex).display !== 'none' ? Math.ceil(ex.offsetHeight) : 0}px`); };
addEventListener('resize', () => requestAnimationFrame(measureExp));
export function setStep(id) {
  if (!role) return;
  at = id;
  const k = steps.indexOf(id);
  $('jhStep').textContent = `${fill(t('jStep'), { k: fmtNum(k + 1), n: fmtNum(steps.length) })} · ${title(id)}`;
  $('jhGoal').innerHTML = `<b class="jh-sum">${t('jhSum')}</b> `; $('jhGoal').append(goal(id));
  const ex = $('exp'); $('expSum').textContent = goal(id); ex.classList.remove('in'); void ex.offsetWidth; ex.classList.add('in');
  requestAnimationFrame(measureExp);
  if (role !== 'all') { $('chNum').textContent = `${fmtNum(k + 1)}/${fmtNum(steps.length)}`; $('chName').textContent = roleName(); } // the one page shows its part in the top bar (main.js)
  $('jhPrev').disabled = k <= 0; $('jhNext').disabled = k >= steps.length - 1;
  const jh = $('jh'); jh.classList.remove('in'); void jh.offsetWidth; jh.classList.add('in');
  // the summary can wrap to several lines (phones, Arabic): panels below the header start under it, wherever it ends
  requestAnimationFrame(measureJh); setTimeout(measureJh, 800); // again once its entry animation has settled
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
onLang(() => { if (at) setStep(at); setAuto($('jhPlay').classList.contains('playing'), false); });

export function journeyInit({ ids, estimateOf, pick }) {
  checkViews(ids);
  allIds = ids; estimate = estimateOf; onPick = pick;
}

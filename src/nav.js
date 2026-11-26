// Navigation: the section rail (right edge), the full-screen menu, previous / next, keyboard, and the progress line.
// main.js owns scrolling and section switching; this file only draws the controls and reports what was asked for.
// The rail and the menu show the visitor's path (setOrder); the full tour keeps the chapter headings.
import { t, onLang, getLang, applyLang, fmtNum } from './i18n.js';

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
const $ = (id) => document.getElementById(id);
let order = [], chOf = {}, go = () => {}, current = null, hooks = {}, chapters = true, title = (id) => t('nav_' + id);

const arrow = (d) => `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 ${d > 0 ? 6 : 10}l5 ${d > 0 ? 5 : -5} 5 ${d > 0 ? -5 : 5}" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>`;
const num = (k) => fmtNum(k + 1).padStart(2, fmtNum(0));

function draw() {
  // rail
  let ch = 0;
  $('index').innerHTML = `<button class="ix-step" data-step="-1" aria-label="${t('prev')}">${arrow(-1)}</button>`
    + order.map((id, k) => {
      const head = chapters && chOf[id] !== ch ? `<span class="ix-ch">${ROMAN[ch = chOf[id]]}</span>` : '';
      return `${head}<a href="#${id}" data-s="${id}"><b>${chapters ? '' : `${num(k)} · `}${title(id)}</b><i></i></a>`;
    }).join('')
    + `<button class="ix-step" data-step="1" aria-label="${t('next')}">${arrow(1)}</button>`;
  // menu
  ch = 0;
  $('menuList').innerHTML = order.map((id, k) => {
    const head = chapters && chOf[id] !== ch ? `<li class="mn-ch" style="--k:${k}"><span>${ROMAN[ch = chOf[id]]}</span>${t('ch' + ch)}</li>` : '';
    const n = chapters ? '' : `<span class="mn-n">${num(k)}</span>`;
    return `${head}<li style="--k:${k}"><a href="#${id}" data-s="${id}">${n}${title(id)}</a></li>`;
  }).join('');
  $('menuLang').textContent = getLang() === 'ar' ? 'English' : 'العربية';
  mark();
}
function mark() {
  const at = order.indexOf(current);
  document.querySelectorAll('#index a, #menuList a').forEach((a) => {
    const k = order.indexOf(a.dataset.s);
    a.classList.toggle('on', k === at); a.classList.toggle('done', k < at);
    if (k === at) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  });
  document.querySelectorAll('#index .ix-step').forEach((b) => { b.disabled = +b.dataset.step < 0 ? at <= 0 : at >= order.length - 1; });
}

export function setActive(id) { current = id; mark(); }
export function setOrder(list, withChapters) { order = list; chapters = withChapters; draw(); }
export function setProgress(p) { $('prog').style.transform = `scaleX(${Math.min(1, Math.max(0, p))})`; }
export const step = (d) => { const k = order.indexOf(current) + d; if (k >= 0 && k < order.length) go(order[k]); };

export function menu(open) {
  const m = $('menu'), b = $('menuBtn');
  if (open === m.classList.contains('open')) return;
  m.classList.toggle('open', open); document.body.classList.toggle('menu-open', open);
  m.setAttribute('aria-hidden', !open); b.setAttribute('aria-expanded', open);
  b.querySelector('span').textContent = t(open ? 'close' : 'menu');
  hooks.onMenu?.(open);
  if (open) m.querySelector('a.on, a')?.focus({ preventScroll: true }); else b.focus({ preventScroll: true });
}

export function navInit({ sections, goTo, onMenu, onPaths, titleOf }) {
  title = titleOf;
  order = Object.keys(sections); order.forEach((id) => { chOf[id] = sections[id].ch; });
  go = goTo; hooks = { onMenu };
  draw(); onLang(draw);
  $('index').addEventListener('click', (e) => { const b = e.target.closest('.ix-step'); if (b) step(+b.dataset.step); });
  $('menuBtn').addEventListener('click', () => menu(!$('menu').classList.contains('open')));
  $('menu').addEventListener('click', (e) => { if (e.target.closest('a') || e.target === $('menu')) menu(false); });
  $('menuLang').addEventListener('click', () => applyLang(getLang() === 'en' ? 'ar' : 'en'));
  $('menuPaths').addEventListener('click', () => { menu(false); onPaths(); });
  $('roleBtn').addEventListener('click', onPaths);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') return menu(false);
    if (e.target.closest?.('input, textarea, select') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'PageDown') { e.preventDefault(); step(1); }
    if (e.key === 'PageUp') { e.preventDefault(); step(-1); }
  });
}

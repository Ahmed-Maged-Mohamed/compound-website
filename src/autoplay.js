// Auto-play: walks the visitor through the current path by itself, on phones and on computers.
// Each section is scrolled through at a reading pace, held for a moment at its end, then the next one starts.
// Any wheel, touch, key or click on the page pauses it (the visitor takes over); the play button resumes.
// Elements marked data-auto-safe (the play button, the view menu) do not count as taking over.
const PACE = { film: 3.2, still: 6, live: 4 }; // seconds per screen height of scrolling
const HOLD = { film: 0.6, still: 2.2, live: 5 }; // seconds held at the end of a section
const HOLD_ID = { d4: 11, d5: 7, units: 5, fm: 6, films: 26, twin: 8, maint: 9, ops: 4, contact: 0 }; // films: long enough to watch the first film (the showreel, 24 s)
const lin = (x) => x;
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const $ = (id) => document.getElementById(id);

let o = null, on = false, timer = null, token = 0, resume = null;
const heights = {}; // section id -> height in screens, measured while the section is in the page
export const playing = () => on;

// seconds this section takes on auto-play (also used for the "about N min" in the view menu)
export function estimate(id) {
  const el = $(id), L = o.layer(id);
  // sections hidden by the current path have no height: use what was measured while they were in the page
  if (el.offsetHeight) heights[id] = el.offsetHeight / innerHeight;
  const screens = Math.max(0, (heights[id] ?? (parseFloat(el.style.getPropertyValue('--h')) || 170) / 100) - 1);
  return screens * PACE[L] + (HOLD_ID[id] ?? HOLD[L]) + 0.9;
}

function takeOver(e) {
  if (e.target?.closest?.('[data-auto-safe]')) return;
  clearTimeout(resume);
  if (!on) return;
  if (e.type === 'keydown' && (e.key === 'Tab' || e.key === 'Shift')) return;
  pause(true);
}

export function autoInit(opts) {
  o = opts; // { lenis, order(), current(), layer(id), onState(on, byUser) }
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((ev) => addEventListener(ev, takeOver, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
}

export function play() {
  if (on) return;
  clearTimeout(resume);
  const list = o.order(), id = o.current();
  on = true; o.onState(true, false);
  // pressed at the very end of the path: play it again from the start
  if (id === list[list.length - 1]) o.lenis.scrollTo(0, { duration: 1.2, easing: ease, force: true, onComplete: () => { if (on) run(list[0]); } });
  else run(id);
}
export function pause(byUser) {
  clearTimeout(resume);
  if (!on) return;
  on = false; token++; clearTimeout(timer);
  o.lenis.scrollTo(o.lenis.scroll, { immediate: true, force: true }); // stop the scroll where it is
  o.onState(false, byUser);
}
export const toggle = () => (on ? pause(false) : play());
// previous / next from the header: move, and carry on playing if it was playing
export function skip(move) {
  const was = on;
  pause(false); move();
  if (was) resume = setTimeout(play, 2100);
}

function run(id) {
  const my = ++token, el = $(id), list = o.order();
  if (!el || !on) return;
  // the last screen (contact) is where the path ends: stay at its top, with the headline in view
  if (id === list[list.length - 1]) { on = false; o.onState(false, false); return; }
  const L = o.layer(id);
  const end = Math.max(el.offsetTop, el.offsetTop + el.offsetHeight - innerHeight);
  const dist = end - o.lenis.scroll;
  const hold = () => { if (my === token) timer = setTimeout(() => next(id, my), (HOLD_ID[id] ?? HOLD[L]) * 1000); };
  if (dist > 4) o.lenis.scrollTo(end, { duration: (dist / innerHeight) * PACE[L], easing: lin, force: true, onComplete: hold });
  else hold();
}
function next(id, my) {
  if (my !== token || !on) return;
  const list = o.order(), k = list.indexOf(id) + 1;
  if (k <= 0 || k >= list.length) { on = false; o.onState(false, false); return; } // end of the path
  const nid = list[k], y = $(nid).offsetTop + 2;
  o.lenis.scrollTo(y, { duration: 0.9, easing: ease, force: true, onComplete: () => { if (my === token) run(nid); } });
}

// Sections whose panel has a row of options (disciplines, light, filters, finish level…) go through the options
// as you scroll: each stretch of scroll presses the next button. Clicking a button yourself still works; it holds
// until the scroll reaches the next stretch.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// section id -> which buttons, in which order. `at`: where each step starts (scroll progress 0..1); default = equal parts.
// `height`: section height in vh, so every option gets its own stretch of scroll.
const PLAN = {
  units: { chips: '#unitFilters .chip' },
  // street view by day, golden hour, night; then the garden side by day, golden hour, night (the view changes at 0.5)
  villa: { chips: '[data-tod]', order: [0, 1, 2, 0, 1, 2], height: 560 },
  // the villa comes apart first (whole villa), then each discipline on its own
  engineering: { chips: '#discChips .chip', at: [0, 0.56, 0.71, 0.86], height: 600 },
  d4: { chips: '#d4 [data-mode]' },
  d5: { chips: '#finishChips .chip' },
  fm: { chips: '#fmChips .chip' },
};
const state = {}; // section id -> { btns, order, at, ind, now }

export function stepsInit() {
  if (calm) return;
  Object.entries(PLAN).forEach(([id, plan]) => {
    const sec = document.getElementById(id); if (!sec) return;
    const btns = [...document.querySelectorAll(plan.chips)]; if (btns.length < 2) return;
    const order = plan.order || btns.map((_, i) => i), n = order.length;
    const at = plan.at || order.map((_, i) => (i / n) * 0.94);
    const side = sec.querySelector('.side');
    const ind = document.createElement('div'); ind.className = 'side-steps'; ind.setAttribute('aria-hidden', 'true');
    ind.innerHTML = `<b></b><span>${order.map(() => '<i></i>').join('')}</span>`;
    side.classList.add('stepped'); side.appendChild(ind);
    const h = plan.height || 120 + n * 55;
    if (sec.classList.contains('pin')) sec.style.height = `${h}vh`; else sec.style.setProperty('--h', `${h}vh`);
    state[id] = { btns, order, at, ind, now: -1 };
  });
}

// p = scroll progress of the section, 0..1
export function stepsUpdate(id, p) {
  const S = state[id]; if (!S) return;
  let k = 0; while (k + 1 < S.at.length && p >= S.at[k + 1]) k++;
  if (k === S.now) return;
  S.now = k;
  const btn = S.btns[S.order[k]];
  if (!btn.classList.contains('on')) btn.click();
  S.ind.querySelector('b').textContent = `${String(k + 1).padStart(2, '0')} / ${String(S.order.length).padStart(2, '0')}`;
  S.ind.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i <= k));
}
export function stepsReset(id) { const S = state[id]; if (S) S.now = -1; }

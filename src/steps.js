// Side panels with several blocks (headline, filters, figures, notes…) are gone through one block at a time:
// scrolling inside the section opens the next block, keeps the earlier ones dimmed, and hides the ones to come.
const panels = {}; // section id -> { side, steps: [[el, …], …], dots, label, at }
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const isIntro = (el) => el.matches('.kicker, h2, h1');
const sticksToPrev = (el) => el.matches('.note, .film-note');          // small print belongs to the block above it
const sticksToNext = (el) => el.matches('p.muted.small, small');        // a label belongs to the block below it

export function stepsInit() {
  if (calm) return; // everything stays visible
  document.querySelectorAll('.sec').forEach((sec) => {
    const side = sec.querySelector('.side'); if (!side) return;
    const kids = [...side.children];
    const steps = []; let i = 0, carry = [];
    // block 1: kicker + headline + the sentence under it
    const intro = [];
    while (i < kids.length && isIntro(kids[i])) intro.push(kids[i++]);
    if (i < kids.length && kids[i].matches('p.muted:not(.small), p.lead')) intro.push(kids[i++]);
    if (intro.length) steps.push(intro);
    for (; i < kids.length; i++) {
      const el = kids[i];
      if (sticksToPrev(el) && steps.length) { steps[steps.length - 1].push(el); continue; }
      if (sticksToNext(el)) { carry.push(el); continue; }
      steps.push([...carry, el]); carry = [];
    }
    if (carry.length && steps.length) steps[steps.length - 1].push(...carry);
    if (steps.length < 2) return;
    steps.forEach((group, k) => group.forEach((el) => { el.classList.add('st'); el.dataset.st = k; }));
    side.classList.add('stepped');
    const ind = document.createElement('div'); ind.className = 'side-steps'; ind.setAttribute('aria-hidden', 'true');
    ind.innerHTML = `<b></b><span>${steps.map(() => '<i></i>').join('')}</span>`;
    side.appendChild(ind);
    // room to scroll through the blocks: pinned sections get taller with the number of blocks
    if (sec.classList.contains('pin')) sec.style.height = `calc(${110 + steps.length * 42}vh)`;
    // keyboard users: focusing something inside opens every block
    side.addEventListener('focusin', (e) => { if (e.target.closest('.st-next')) side.classList.add('all'); });
    panels[sec.id] = { side, steps, ind, at: -1 };
  });
}

// p = scroll progress of the section, 0..1
export function stepsUpdate(id, p) {
  const P = panels[id]; if (!P) return;
  const n = P.steps.length;
  const at = Math.min(n - 1, Math.floor(Math.min(0.999, p / 0.86) * n)); // the last block is open before the section ends
  if (at === P.at) return;
  P.at = at;
  P.steps.forEach((group, k) => group.forEach((el) => {
    el.classList.toggle('st-now', k === at); el.classList.toggle('st-past', k < at); el.classList.toggle('st-next', k > at);
  }));
  P.ind.querySelector('b').textContent = `${String(at + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
  P.ind.querySelectorAll('i').forEach((d, k) => d.classList.toggle('on', k <= at));
  if (P.side.scrollHeight > P.side.clientHeight + 4) { // phone sheet: keep the open block in view
    const first = P.steps[at][0]; P.side.scrollTo({ top: Math.max(0, first.offsetTop - 14), behavior: 'smooth' });
  }
}
export function stepsReset(id) { const P = panels[id]; if (P) { P.side.classList.remove('all'); } }

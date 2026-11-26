// Gallery: a strip of renders that travels sideways as you scroll. Click a picture to open it large.
import { t, onLang } from './i18n.js';

// [file in public/, caption key]
const PICS = [
  ['/gallery/air.jpg', 'g1'], ['/villa/a_dusk.jpg', 'g2'], ['/gallery/lagoon-side.jpg', 'g3'], ['/gallery/living.jpg', 'g4'],
  ['/villa/d_night.jpg', 'g5'], ['/gallery/lagoon.jpg', 'g6'], ['/gallery/model.jpg', 'g7'],
];
const track = document.getElementById('gTrack'), box = document.getElementById('lightbox');
let loaded = false, open = -1, x = 0;

function build() {
  track.innerHTML = PICS.map(([src, k], i) => `<figure><button type="button" data-i="${i}" aria-label="${t(k)}"><img alt="${t(k)}" decoding="async" ${loaded ? `src="${src}"` : `data-src="${src}"`} /></button><figcaption><span>${String(i + 1).padStart(2, '0')}</span>${t(k)}</figcaption></figure>`).join('');
}
function show(i) {
  open = (i + PICS.length) % PICS.length;
  box.querySelector('img').src = PICS[open][0]; box.querySelector('img').alt = t(PICS[open][1]);
  box.querySelector('figcaption').textContent = t(PICS[open][1]);
  box.classList.add('open'); box.setAttribute('aria-hidden', 'false');
}
function close() { open = -1; box.classList.remove('open'); box.setAttribute('aria-hidden', 'true'); }

export function galleryInit() {
  build(); onLang(build);
  track.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (b) show(+b.dataset.i); });
  box.addEventListener('click', (e) => { const s = e.target.closest('[data-step]'); if (s) show(open + +s.dataset.step); else if (!e.target.closest('img')) close(); });
  addEventListener('keydown', (e) => { if (open < 0) return; if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') show(open + 1); if (e.key === 'ArrowLeft') show(open - 1); });
}
export function galleryEnter() {
  if (loaded) return; loaded = true;
  track.querySelectorAll('img[data-src]').forEach((im) => { im.src = im.dataset.src; });
}
export function galleryProgress(p) {
  const max = Math.max(0, track.scrollWidth - innerWidth);
  const k = Math.min(1, Math.max(0, (p - 0.06) / 0.88));
  x += (k * max - x) * 0.14; // ease toward the scroll position
  track.style.transform = `translate3d(${(document.documentElement.dir === 'rtl' ? 1 : -1) * x}px,0,0)`;
}
export function galleryLeave() { close(); }

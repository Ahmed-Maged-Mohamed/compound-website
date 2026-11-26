// Chapter I: the hero villa as renders. Two views (street, garden) x three lights (day, golden hour, night).
// Scroll moves from the street to the garden; the chips change the light.
const VIEWS = ['a', 'd'], LIGHTS = ['day', 'dusk', 'night'];
const box = document.getElementById('vs');
const layers = [];
let light = 'dusk', loaded = false, shownView = -1;

function load() {
  if (loaded) return; loaded = true;
  VIEWS.forEach((v) => {
    const div = document.createElement('div'); div.className = 'vs-view';
    LIGHTS.forEach((l) => { const im = document.createElement('img'); im.alt = ''; im.decoding = 'async'; im.dataset.l = l; im.src = `/villa/${v}_${l}.jpg`; im.classList.toggle('on', l === light); div.appendChild(im); });
    box.appendChild(div); layers.push(div);
  });
}
function setLight(l) {
  light = l;
  document.querySelectorAll('[data-tod]').forEach((b) => { const on = b.dataset.tod === l; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  box.querySelectorAll('img').forEach((im) => im.classList.toggle('on', im.dataset.l === l));
}
const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

export function villaInit() { document.querySelectorAll('[data-tod]').forEach((b) => b.addEventListener('click', () => setLight(b.dataset.tod))); }
export function villaEnter() { load(); }
export function villaProgress(p) {
  if (!layers.length) return;
  const w = ss(0.4, 0.6, p);
  layers[0].style.transform = `scale(${1.02 + p * 0.1})`;            // slow push in on the street view
  layers[1].style.opacity = w;
  layers[1].style.transform = `scale(${1.12 - Math.max(0, p - 0.4) * 0.16})`; // and a slow pull back over the garden
  const v = w > 0.5 ? 1 : 0;
  if (v !== shownView) { shownView = v; document.querySelectorAll('#vsViews li').forEach((li, i) => li.classList.toggle('on', i === v)); }
}
export function villaLeave() { if (light !== 'dusk') setLight('dusk'); }

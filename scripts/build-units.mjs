// Build public/data/units.json from the Revit export (villas_revit.json) + batch map (villa_batch.json).
// Usage: node scripts/build-units.mjs <villas_revit.json> <villa_batch.json>
// Commercial fields (status, price) are SAMPLE values; existing values in units.json are kept on re-run.
import fs from 'node:fs';

const [, , revitPath, batchPath] = process.argv;
const villas = JSON.parse(fs.readFileSync(revitPath, 'utf8'));
const batches = JSON.parse(fs.readFileSync(batchPath, 'utf8'));
const outPath = new URL('../public/data/units.json', import.meta.url);
let prev = {};
try { for (const u of JSON.parse(fs.readFileSync(outPath, 'utf8')).units) prev[u.id] = u; } catch { /* first run */ }

// convex hull + minimum-area rectangle (rotating calipers)
function hull(pts) {
  pts = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cross(lo.at(-2), lo.at(-1), p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.reverse()) { while (up.length >= 2 && cross(up.at(-2), up.at(-1), p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function minRect(pts) {
  const h = hull(pts); let best = null;
  for (let i = 0; i < h.length; i++) {
    const [x1, y1] = h[i], [x2, y2] = h[(i + 1) % h.length];
    const a = Math.atan2(y2 - y1, x2 - x1), c = Math.cos(a), s = Math.sin(a);
    let mnx = Infinity, mxx = -Infinity, mny = Infinity, mxy = -Infinity;
    for (const [x, y] of h) { const u = x * c + y * s, v = -x * s + y * c; mnx = Math.min(mnx, u); mxx = Math.max(mxx, u); mny = Math.min(mny, v); mxy = Math.max(mxy, v); }
    const area = (mxx - mnx) * (mxy - mny);
    if (!best || area < best.area) {
      const cu = (mnx + mxx) / 2, cv = (mny + mxy) / 2;
      best = { area, cx: cu * c - cv * s, cy: cu * s + cv * c, w: mxx - mnx, d: mxy - mny, rot: a };
    }
  }
  return best;
}
// deterministic sample commercial data
let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const RATE = { 'Villa 150': 52000, 'Villa 150 A': 52000, 'Villa 150 B': 50000, 'Villa 200': 49000, 'Villa 250': 48000 }; // EGP / m2 GFA (SAMPLE)

const units = [];
for (const v of villas) {
  if (!v.Villa_Type || !v.outline?.length) continue;
  const r = minRect(v.outline);
  const gfa = +v.GFA_Estimated || 0;
  const roll = rnd();
  const old = prev[v.id] || {};
  units.push({
    id: v.id, mark: v.Mark || `V-${v.id}`, type: v.Villa_Type, compound: v.Compound, phase: +v.Phase || null,
    gfa, plot: +v.Plot_Area || null, footprint: +v.Footprint_Area || null, ffl: +v.FFL || null,
    source: v.Data_Source, batch: batches[v.id]?.batch || null, top: batches[v.id]?.top ?? null, h: +(v.bb[5] - v.bb[2]).toFixed(2),
    x: +r.cx.toFixed(2), y: +r.cy.toFixed(2), w: +r.w.toFixed(2), d: +r.d.toFixed(2), rot: +r.rot.toFixed(4),
    status: old.status || (roll < 0.52 ? 'available' : roll < 0.72 ? 'reserved' : 'sold'),
    price: old.price ?? Math.round((gfa * (RATE[v.Villa_Type] || 50000)) / 1e5) * 1e5,
  });
}
units.sort((a, b) => a.mark.localeCompare(b.mark, 'en', { numeric: true }));
fs.mkdirSync(new URL('../public/data/', import.meta.url), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify({
  note: 'Geometry + Mark/type/GFA/plot/phase from MASAR1_City.rvt. status and price are SAMPLE values: edit freely, re-running the script keeps them.',
  units,
}, null, 1));
console.log('units', units.length, Object.entries(units.reduce((a, u) => ((a[u.type] = (a[u.type] || 0) + 1), a), {})));

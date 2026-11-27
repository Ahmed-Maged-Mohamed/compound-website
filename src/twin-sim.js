// Digital twin: the data source. Today it is a simulator: every villa gets a household (people, AC setpoint,
// habits) and a few villas get a fault, and its sensors are worked out for any hour of the day. The numbers repeat
// for the same villa and hour, so a screenshot or a demo always shows the same picture.
//
// To connect real sensors, keep the shape of `read()` (one object per villa) and replace its body with the latest
// values from the IoT platform (MQTT / REST / WebSocket). Nothing in twin.js needs to change.
// integer hash: neighbouring villas must not get related households (a plain LCG seeded by the id repeats)
const mix = (n) => { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return (n ^ (n >>> 16)) >>> 0; };
const rng = (seed) => { let s = mix(seed) || 1; return () => ((s = mix(s + 0x9e3779b9)) / 4294967296); };

export const METRICS = ['power', 'water', 'tin', 'occ', 'alerts'];
// the range each metric is coloured over (min -> max of the colour scale)
export const RANGE = { power: [0.5, 9], water: [0, 120], tin: [21, 30], occ: [0, 1] };
export const UNIT = { power: 'kW', water: 'L/h', tin: '°C', occ: '%' };
export const ALERTS = ['leak', 'hvac', 'spike', 'offline'];

let homes = [];

// one household per villa, fixed by its id
export function simInit(units) {
  homes = units.map((u) => {
    const R = rng(u.id || 1);
    const r = R(), size = (u.gfa || 300) / 337;
    return {
      u, size,
      people: 2 + Math.floor(R() * 5),
      set: 22 + Math.round(R() * 3),          // AC setpoint
      away: 0.25 + R() * 0.35,                // share of the working day nobody is home
      early: (R() - 0.5) * 2,                 // shifts the household's day by up to an hour
      pool: /200|250/.test(u.type || '') || R() < 0.2,
      fault: r < 0.025 ? 'leak' : r < 0.05 ? 'hvac' : r < 0.07 ? 'spike' : r < 0.08 ? 'offline' : null,
      wo: 0,                                   // work-order state: 0 none, 1 open, 2 fixed
    };
  });
  return homes;
}
export const home = (i) => homes[i];

// outdoor temperature over the day (coastal Egypt, summer-ish): coolest at 5:00, warmest at 15:00
export const outdoor = (h) => 26 + 7 * Math.sin(((h - 9) / 24) * Math.PI * 2);

// is anyone home? 0..1 for this household at hour h
function occupancy(H, h) {
  const x = (h - H.early + 24) % 24;
  if (x < 6.5) return 1;
  if (x < 8.5) return 1 - (x - 6.5) / 2 * H.away;
  if (x < 15.5) return 1 - H.away;
  if (x < 18) return 1 - H.away + (x - 15.5) / 2.5 * H.away;
  return 1;
}
// water use pattern: a morning and an evening peak, nearly nothing at night
function waterUse(H, h) {
  const x = (h - H.early + 24) % 24;
  const peak = (c, w) => Math.exp(-((x - c) ** 2) / (2 * w * w));
  return H.people * (14 * peak(7.2, 0.8) + 10 * peak(13.5, 1.2) + 16 * peak(20.5, 1.1)) + (H.pool && x > 9 && x < 17 ? 18 : 0);
}

// The reading of villa i at hour h (0..24). j = small live jitter (0 = none).
export function read(i, h, j = 0) {
  const H = homes[i]; if (!H) return null;
  const fixed = H.wo === 2;
  const f = fixed ? null : H.fault;
  const occ = occupancy(H, h);
  const out = outdoor(h);
  const cool = Math.max(0, out - H.set);
  const night = h < 6 || h > 18.5 ? 1 : 0;
  let power = H.size * (0.45 + cool * 0.42 * (0.35 + 0.65 * occ) + 0.35 * occ + 0.55 * night * occ) + (H.pool ? 0.7 : 0);
  let tin = H.set + cool * 0.06 + (1 - occ) * cool * 0.12;
  let water = waterUse(H, h);
  const usual = power; // what this household normally draws at this hour
  if (f === 'hvac') { power *= 1.35; tin += 2.5 + cool * 0.35; }
  if (f === 'spike') power *= 1.9;
  if (f === 'leak') water += 55;
  const n = (k) => (j ? Math.sin(j * 12.9898 + i * 78.233 + k) * 0.5 : 0); // repeatable jitter
  power = Math.max(0.2, power * (1 + n(1) * 0.06));
  water = Math.max(0, water * (1 + n(2) * 0.1));
  tin += n(3) * 0.15;
  const rh = 46 + (out - 26) * -0.6 + occ * 6 + n(4);
  const co2 = 430 + occ * H.people * 95 * (night ? 1.3 : 1) + n(5) * 20;

  const alerts = [];
  if (f === 'offline') alerts.push('offline');
  else {
    if (f === 'leak') alerts.push('leak');             // flow that never stops, even at 3 am
    if (tin > 27.2) alerts.push('hvac');
    if (power > usual * 1.6) alerts.push('spike');
  }
  const health = alerts.length ? (alerts.includes('leak') || alerts.includes('offline') ? 42 : 61) : 92 + ((i * 7) % 8);
  return { power, water, tin, rh, co2, occ, usual, alerts, health, offline: f === 'offline' };
}

// the value a metric is coloured by (null = no data)
export function metric(r, m) {
  if (!r || r.offline) return null;
  return r[m];
}

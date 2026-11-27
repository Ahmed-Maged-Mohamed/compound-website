// Project data for 4D / 5D / FM / engineering.
// Everything marked SAMPLE is a placeholder: replace with the contractor programme, BOQ and FM registry.

export const START = new Date(2027, 0, 1); // programme start (SAMPLE)

// Construction batches B00..B43 + SVC (infrastructure). Proposed sequence (see README: not the contractor programme).
export const BATCHES = (() => {
  const list = [{ id: 'SVC', start: 0, dur: 14 }];
  for (let i = 0; i < 44; i++) list.push({ id: 'B' + String(i).padStart(2, '0'), start: 3 + i, dur: 11 });
  // SAMPLE "actual": a few batches slipped
  const delays = { B05: 2, B06: 2, B13: 3, B14: 3, B22: 4, B23: 2, B31: 3, B37: 2 };
  list.forEach((b) => { b.delay = delays[b.id] || 0; });
  return list;
})();
// the programme date the buyer's tracker and the contractor's look-ahead open on (SAMPLE, month index from START)
export const TODAY = 22;
export const TOTAL_MONTHS = Math.max(...BATCHES.map((b) => b.start + b.dur + b.delay)) + 1;

// 5D (SAMPLE rates, EGP)
export const RATES = {
  villaArea: 300,          // m2 built-up per villa when the model has no value
  buildRate: 16000,        // EGP / m2, standard finish
  infraCost: 1.2e9,        // roads, utilities, landscape (SVC batch)
};

// Villa construction steps S01..S15 (from villa_steps.obj; names inferred from the elements in each step)
export const STEPS = {
  en: ['Footings', 'Column necks', 'Tie beams', 'Ground slab', 'Ground-floor columns', 'Ground-floor beams', 'First-floor slab',
    'Ground-floor walls', 'First-floor columns', 'First-floor beams', 'Roof slab', 'First-floor walls', 'Doors & windows (GF)', 'Windows & cladding (FF)', 'Roof tiles'],
  ar: ['القواعد', 'رقاب الأعمدة', 'الميد', 'البلاطة الأرضية', 'أعمدة الدور الأرضي', 'كمرات الدور الأرضي', 'سقف الدور الأول',
    'حوائط الأرضي', 'أعمدة الدور الأول', 'كمرات الدور الأول', 'سقف السطح', 'حوائط الدور الأول', 'أبواب وشبابيك الأرضي', 'شبابيك وتكسيات الأول', 'القرميد'],
};
export const DISCIPLINE = (step) => {
  const n = +step.slice(1);
  if ([8, 12, 15].includes(n)) return 'architecture';
  if ([13, 14].includes(n)) return 'openings';
  return 'structure';
};

// FirstOption MCP runs on villa 150 B, MEASURED on 26 Nov 2026 (Revit 2026 + Navisworks Manage 2026, recorded on screen).
// `mcp` = measured minutes. `manual` = office estimate in hours for the same job by hand (not measured).
export const MCP = [
  { cmd: 'rc_frame_rebar', label: { en: 'Frame rebar', ar: 'تسليح الهيكل' }, steps: ['S01', 'S03', 'S05'], manual: 40, mcp: 3.5,
    out: ['12 footings, 38 columns, 39 beams …', 'Bars planned clash-free, cranks + tie hooks …', '✔ 4,190 bars in 1,467 sets · 212 s'] },
  { cmd: 'slab_mesh_rebar', label: { en: 'Slab mesh', ar: 'تسليح البلاطات' }, steps: ['S04', 'S07', 'S11'], manual: 12, mcp: 0.7,
    out: ['5 slabs: on grade, first floor, roof, 2 balconies', 'Bottom + top mesh T12@200, laps staggered …', '✔ 1,232 slab bars · 42 s'] },
  { cmd: 'rebar_clash_check', label: { en: 'Rebar clash check', ar: 'فحص تعارض التسليح' }, steps: ['S02', 'S03', 'S05'], manual: 16, mcp: 1.3,
    out: ['5,422 bars sampled every 3 mm …', '⚠ 6 pairs at 3 beam-column joints, worst 9 mm', '✔ Flagged for engineer review · 76 s'] },
  { cmd: 'qs_takeoff', label: { en: 'Quantity takeoff', ar: 'حصر الكميات' }, steps: ['S01', 'S07', 'S11'], manual: 24, mcp: 0.1,
    out: ['Concrete 134.2 m³ gross → 129.2 m³ net', 'Rebar 12.44 t (T8 / T12 / T16)', '✔ BOQ for 1 villa and × 239 · 3 s'] },
  { cmd: 'navisworks_clash_tests', label: { en: 'Navisworks clashes', ar: 'تعارضات Navisworks' }, steps: ['S08', 'S12', 'S13'], manual: 8, mcp: 0.1,
    out: ['8 hard tests at 5 mm …', '149 clashes: 98 builder’s work, 45 design, 6 by design', '✔ Report + clash views · 5 s'] },
  { cmd: 'timeliner_build_4d_by_level', label: { en: 'TimeLiner 4D', ar: 'برنامج 4D' }, steps: ['S01', 'S08', 'S15'], manual: 6, mcp: 1.7,
    out: ['17 build stages → search sets …', '4,120 elements linked, 0 overlaps', '✔ TimeLiner simulation ready · 104 s'] },
];

// Deterministic pseudo-random (same numbers every visit)
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export const fmtMonth = (m, lang) => {
  const d = new Date(START.getFullYear(), START.getMonth() + Math.floor(m), 1);
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { month: 'short', year: 'numeric' });
};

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

// FirstOption Revit MCP demo: real library command names; timings are EXAMPLES until measured.
export const MCP = [
  { cmd: 'cmd_place_columns', label: { en: 'Place columns on grid', ar: 'وضع الأعمدة على المحاور' }, steps: ['S05', 'S09'], manual: 3, mcp: 4,
    out: ['Reading grids A–D / 1–4 …', 'Placing 24 columns (GF + FF) …', '✔ 24 columns placed, 0 warnings'] },
  { cmd: 'cmd_footing_rebar_sheet', label: { en: 'Footing rebar + sheet', ar: 'تسليح القواعد + اللوحة' }, steps: ['S01'], manual: 6, mcp: 6,
    out: ['12 isolated footings found', 'Bottom mesh T16@150 both ways …', 'Section views + bending schedule …', '✔ Sheet S-101 created'] },
  { cmd: 'cmd_frame_rebar_sheets', label: { en: 'Beam rebar sheets', ar: 'لوحات تسليح الكمرات' }, steps: ['S03', 'S06', 'S10'], manual: 10, mcp: 9,
    out: ['39 beams on 3 levels', 'Longitudinal + stirrups per span …', 'Elevations, sections, tags …', '✔ Sheets S-201 … S-206 created'] },
  { cmd: 'cmd_rebar_clash_check', label: { en: 'Rebar clash check', ar: 'فحص تعارض التسليح' }, steps: ['S02', 'S03', 'S05'], manual: 4, mcp: 2,
    out: ['Checking beam–column joints …', '⚠ 3 clashes at C2/B4, C3/B4, C6/B9', '✔ Report + 3D views saved'] },
  { cmd: 'cmd_builders_work_wall_openings', label: { en: "Builder's work openings", ar: 'فتحات الأعمال المدنية' }, steps: ['S08', 'S12', 'S13'], manual: 5, mcp: 3,
    out: ['Walls × doors/windows/ducts …', '86 openings sized with clearances', '✔ Openings placed + tagged'] },
  { cmd: 'cmd_sheet_layout_by_category', label: { en: 'Sheet set layout', ar: 'تجهيز مجموعة اللوحات' }, steps: ['S08', 'S12', 'S15'], manual: 8, mcp: 5,
    out: ['Plans, sections, elevations …', 'Viewports packed on A1 title blocks', '✔ 18 sheets ready to print'] },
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

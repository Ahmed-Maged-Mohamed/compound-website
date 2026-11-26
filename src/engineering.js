// Section 2: exploded villa by discipline + FirstOption Revit MCP demo.
import * as THREE from 'three';
import gsap from 'gsap';
import { world } from './world.js';
import { t, getLang, onLang, fmtNum } from './i18n.js';
import { DISCIPLINE, MCP, STEPS } from './data/project.js';

const parts = []; // {mesh, step, disc, home: Vector3, dir: Vector3, mat}
const disc = { structure: true, architecture: true, openings: true };
let explode = 0, highlight = null, totals = { manual: 0, mcp: 0 };
const HL = new THREE.Color('#e7b46a');

export function engInit() {
  const root = world.stepsRoot;
  const center = new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3());
  const beam = new THREE.MeshStandardMaterial({ color: 0x8d8d88, roughness: 0.85 });
  root.traverse((o) => {
    if (!o.isMesh) return;
    let n = o; while (n && !n.userData.step) n = n.parent;
    const step = n?.userData.step || 'S01';
    if (o.material?.name === 'Rebar') o.material = beam; // the "none" steps are the concrete beams
    o.material = o.material.clone();
    o.material.transparent = true;
    const wp = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
    const dir = new THREE.Vector3(wp.x - center.x, 0, wp.z - center.z);
    if (dir.lengthSq() < 0.01) dir.set(1, 0, 0);
    dir.normalize();
    parts.push({ mesh: o, step, disc: DISCIPLINE(step), home: o.position.clone(), dir, lvl: +step.slice(1) });
  });

  document.querySelectorAll('#discChips .chip').forEach((b) => b.addEventListener('click', () => {
    const d = b.dataset.d;
    const note = document.getElementById('discNote');
    if (d === 'mep' || d === 'infra') {
      const on = !b.classList.contains('on');
      document.querySelectorAll('#discChips [data-d=mep], #discChips [data-d=infra]').forEach((x) => x.classList.remove('on'));
      b.classList.toggle('on', on);
      note.textContent = on ? t(d === 'mep' ? 'mepNote' : 'infNote') : '';
      return;
    }
    disc[d] = !disc[d]; b.classList.toggle('on', disc[d]);
    apply();
  }));

  // MCP command buttons
  const box = document.getElementById('mcpCmds');
  const draw = () => {
    box.innerHTML = MCP.map((m, i) => `<button class="chip" data-i="${i}">${m.label[getLang()]}</button>`).join('');
    box.querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => run(+b.dataset.i, b)));
  };
  draw(); onLang(draw);
  document.getElementById('mcpOut').innerHTML = '<span class="d"># Claude ↔ Revit through the FirstOption MCP. Pick a command.</span>\n<span class="d"># Timings are examples — replace with measured runs.</span>';
}

function apply() {
  parts.forEach((p) => {
    const on = disc[p.disc];
    const isHL = highlight && highlight.includes(p.step);
    const target = !on ? 0 : highlight ? (isHL ? 1 : 0.12) : 1;
    p.mesh.visible = target > 0.001 || p.mesh.material.opacity > 0.01;
    gsap.to(p.mesh.material, { opacity: target, duration: 0.5, onComplete: () => { p.mesh.visible = target > 0.001; p.mesh.material.depthWrite = target > 0.9; } });
    if (p.mesh.material.emissive) gsap.to(p.mesh.material.emissive, { r: isHL ? HL.r * 0.35 : 0, g: isHL ? HL.g * 0.35 : 0, b: isHL ? HL.b * 0.35 : 0, duration: 0.5 });
  });
}

let typing = null;
function run(i, btn) {
  const m = MCP[i];
  document.querySelectorAll('#mcpCmds .chip').forEach((x) => x.classList.toggle('on', x === btn));
  highlight = m.steps; apply();
  const out = document.getElementById('mcpOut');
  const lines = [`<span class="u">› claude: ${m.label[getLang()]}</span>`, `<span class="d">  library_run ${m.cmd}</span>`, ...m.out.map((l) => '  ' + l)];
  typing?.kill(); out.innerHTML = '';
  const tl = gsap.timeline(); typing = tl;
  lines.forEach((l, k) => tl.call(() => { out.innerHTML += l + '\n'; out.scrollTop = 1e6; }, null, k * 0.45));
  tl.call(() => {
    totals.manual += m.manual; totals.mcp += m.mcp;
    const L = getLang();
    document.getElementById('tManual').textContent = `${fmtNum(totals.manual)} ${L === 'ar' ? 'س' : 'h'}`;
    document.getElementById('tMcp').textContent = `${fmtNum(totals.mcp)} ${L === 'ar' ? 'د' : 'min'}`;
    document.getElementById('tSaved').textContent = `${fmtNum(100 - (totals.mcp / (totals.manual * 60)) * 100, 0)}%`;
  }, null, lines.length * 0.45);
  // frame the highlighted elements
  const b = new THREE.Box3();
  parts.filter((p) => m.steps.includes(p.step)).forEach((p) => b.expandByObject(p.mesh));
  if (!b.isEmpty()) gsap.to(world.rig.target, { x: b.getCenter(new THREE.Vector3()).x, y: b.getCenter(new THREE.Vector3()).y, z: b.getCenter(new THREE.Vector3()).z, duration: 1 });
}

export function engEnter() { highlight = null; apply(); }
export function engLeave() { highlight = null; document.querySelectorAll('#mcpCmds .chip').forEach((x) => x.classList.remove('on')); }

// scroll: 0-0.15 assembled, 0.15-0.6 explode, then hold; camera orbits all the way
export function engProgress(p) {
  explode = THREE.MathUtils.smoothstep(p, 0.12, 0.6);
  parts.forEach((q) => {
    const k = q.disc === 'structure' ? 0 : q.disc === 'architecture' ? 1 : 1.8;
    const up = q.lvl === 15 ? 9 : q.disc === 'structure' ? (q.lvl >= 9 ? 3 : q.lvl >= 5 ? 1.5 : 0) : 0;
    q.mesh.position.copy(q.home).addScaledVector(q.dir, explode * k * 7);
    q.mesh.position.y += explode * up;
  });
  if (world.controls.enabled) return;
  const a = -0.9 + p * Math.PI * 0.9;
  const r = 40 - explode * 2;
  const tgt = world.rig.target;
  const goal = new THREE.Vector3(Math.cos(a) * r, 18 + p * 10, Math.sin(a) * r);
  world.rig.pos.lerp(goal, 0.12);
  if (!highlight) tgt.lerp(new THREE.Vector3(0, 3.5 + explode * 2, 0), 0.12);
  const idx = Math.min(14, Math.floor(p * 15));
  world.stepLabel = STEPS[getLang()][idx];
}

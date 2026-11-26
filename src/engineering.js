// Chapter II: the villa coming apart is a scroll film (see film.js, sequence 'eng');
// each discipline has its own render, shown over the film. Plus the FirstOption Revit MCP demo.
import gsap from 'gsap';
import { t, getLang, onLang, fmtNum } from './i18n.js';
import { DISCIPLINE, MCP } from './data/project.js';

const STILLS = ['structure', 'mep', 'infra'];
const box = document.getElementById('es');
const imgs = {};
let loaded = false, current = 'all', totals = { manual: 0, mcp: 0 };

function load() {
  if (loaded) return; loaded = true;
  STILLS.forEach((k) => { const im = document.createElement('img'); im.alt = ''; im.decoding = 'async'; im.src = `/eng/${k}.jpg`; box.appendChild(im); imgs[k] = im; });
}
function show(d) {
  current = d;
  STILLS.forEach((k) => imgs[k]?.classList.toggle('on', k === d));
  document.querySelectorAll('#discChips .chip').forEach((b) => { const on = b.dataset.d === d; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  document.getElementById('discNote').textContent = d === 'all' ? '' : t({ structure: 'strNote', mep: 'mepNote', infra: 'infNote' }[d]);
}

export function engInit() {
  document.querySelectorAll('#discChips .chip').forEach((b) => b.addEventListener('click', () => show(b.dataset.d)));
  // MCP command buttons
  const cmds = document.getElementById('mcpCmds');
  const draw = () => {
    cmds.innerHTML = MCP.map((m, i) => `<button class="chip" data-i="${i}">${m.label[getLang()]}</button>`).join('');
    cmds.querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => run(+b.dataset.i, b)));
  };
  draw(); onLang(() => { draw(); show(current); intro(); });
  intro();
}
function intro() { document.getElementById('mcpOut').innerHTML = `<span class="d"># ${t('mcpIntro')}</span>`; }

let typing = null;
function run(i, btn) {
  const m = MCP[i];
  document.querySelectorAll('#mcpCmds .chip').forEach((x) => x.classList.toggle('on', x === btn));
  show(DISCIPLINE(m.steps[0]) === 'structure' ? 'structure' : 'all'); // show the part of the building the command works on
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
}

export function engEnter() { load(); }
export function engLeave() { show('all'); document.querySelectorAll('#mcpCmds .chip').forEach((x) => x.classList.remove('on')); }

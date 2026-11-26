// The dive: one continuous scroll-zoom through seven scales of the project, x10 at every step,
// from the compound (10^3 m) down to one value in the model (10^-3 m) — which opens back onto the compound.
// Each scale is an image; the next one waits inside a portal at the point you are falling into.
// One fragment shader does the zoom, the spiral portal edge, the funnel twist and the lens (blur + colour fringe).
import { t, getLang, onLang } from './i18n.js';

const LEVELS = [
  { img: 'compound', focus: [0.47, 0.6], href: '#units' },
  { img: 'street', focus: [0.45, 0.5], href: '#units' },
  { img: 'villa', focus: [0.5, 0.58], href: '#villa' },
  { img: 'room', focus: [0.5, 0.42], href: '#villa' },
  { img: 'joint', focus: [0.5, 0.5], href: '#engineering' },
  { img: 'sensor', focus: [0.26, 0.47], href: '#fm' },
  { img: 'data', focus: [0.5, 0.52], href: '#d4' },
];
const N = LEVELS.length; // N transitions: the last one returns to level 0
const POW = ['10³', '10²', '10¹', '10⁰', '10⁻¹', '10⁻²', '10⁻³'];

const canvas = document.getElementById('diveGl');
const hud = { list: document.getElementById('dvList'), pow: document.getElementById('dvPow'), name: document.getElementById('dvName'), line: document.getElementById('dvLine'), go: document.getElementById('dvGo'), needle: document.getElementById('dvNeedle'), dial: document.getElementById('dvDialTxt') };
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let gl, prog, U = {}, tex = [], ready = false, started = false, depth = 0, shown = 0, speed = 0, lastLevel = -1, lastT = performance.now();

const VS = 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
const FS = `precision highp float;
uniform sampler2D A,B;uniform vec2 cov,focus;uniform float t,spd,time,fx;varying vec2 v;
const float S=10.;
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
vec4 scene(vec2 p,float zm){
  float z=pow(S,t)*zm;
  vec2 pf=(focus-.5)*(1.-smoothstep(0.,.65,t));          // where the portal sits on screen
  vec2 d=p-pf; float r0=length(d*vec2(1.,.5625));
  float tw=fx*sin(3.14159*t)*1.1*exp(-r0*2.4);           // funnel twist, strongest at the portal
  vec2 q=rot(d*vec2(1.,.5625),tw)/vec2(1.,.5625);
  vec2 uvA=focus+q/z;
  vec2 pB=q*S/z; vec2 uvB=.5+pB;
  vec2 e=pB*vec2(1.,.5625); float rb=length(e), an=atan(e.y,e.x);
  float m=1.5*smoothstep(0.,.92,t)+.03*smoothstep(0.,.1,t);
  float rr=rb*(1.+fx*.14*sin(an*3.+log(rb+.002)*4.-time*.5)); // spiral-shaped edge
  float mask=smoothstep(m,m*.8,rr);
  float inB=min(min(uvB.x,1.-uvB.x),min(uvB.y,1.-uvB.y)); mask*=smoothstep(0.,.015,inB); // never sample outside the next image
  float glow=smoothstep(m*1.35,m,rr)*(1.-mask)*smoothstep(0.,.05,t)*(1.-smoothstep(.85,1.,t));
  vec3 a=texture2D(A,clamp(uvA,0.,1.)).rgb, b=texture2D(B,clamp(uvB,0.,1.)).rgb;
  return vec4(mix(a,b,mask),glow);
}
void main(){
  vec2 p=(v-.5)*cov;
  p*=1.-fx*spd*.22*dot(p,p);                               // fisheye grows with the fall speed
  vec3 col=vec3(0.); vec3 wsum=vec3(0.); float g=0.;
  for(int i=0;i<5;i++){
    float k=float(i)/4.;                                   // radial blur + colour fringe: 5 taps along the zoom
    float zm=1.+fx*spd*(k-.5)*.22;
    vec3 w=vec3(.4+k*1.2,1.,1.6-k*1.2);
    vec4 s=scene(p,zm); col+=s.rgb*w; wsum+=w; g+=s.a;
  }
  col/=wsum; g/=5.;
  col+=g*vec3(.85,.69,.44)*.85;
  col*=1.-.55*smoothstep(.25,.85,length((v-.5)*vec2(1.,.8))); // vignette
  col=mix(col,col*vec3(.92,.9,.86),.25);
  gl_FragColor=vec4(col,1.);
}`;

function compile(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
function setup() {
  gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return false;
  prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog); gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  ['A', 'B', 'cov', 'focus', 't', 'spd', 'time', 'fx'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
  gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  return true;
}
function upload(i, src) {
  const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  tex[i] = tx;
}
// Drawn plates: the "data" scale is always drawn; any other scale falls back to a plate while its photo is missing.
function plate(kind) {
  const c = document.createElement('canvas'); c.width = 1920; c.height = 1080; const x = c.getContext('2d');
  x.fillStyle = '#0c0a08'; x.fillRect(0, 0, 1920, 1080);
  x.strokeStyle = 'rgba(242,234,219,.06)'; x.lineWidth = 1;
  for (let i = 0; i <= 1920; i += 60) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 1080); x.stroke(); }
  for (let j = 0; j <= 1080; j += 60) { x.beginPath(); x.moveTo(0, j); x.lineTo(1920, j); x.stroke(); }
  const ink = 'rgba(242,234,219,.8)', brass = '#d9b171';
  x.strokeStyle = ink; x.lineWidth = 3;
  if (kind === 'data') {
    const rows = [['MASAR_Mark', 'V-221'], ['MASAR_Type', 'Villa 200'], ['MASAR_Compound', 'East'], ['MASAR_Batch', 'B30'], ['MASAR_GFA', '436 m²'], ['MASAR_Plot', '648 m²'], ['Levels', 'G + 1'], ['Handover', '2030-09'], ['Status', 'Reserved']];
    x.font = '34px "Geist Mono", monospace'; x.textBaseline = 'middle';
    rows.forEach((r, i) => {
      const y = 190 + i * 92, hot = i === 4;
      if (hot) { x.fillStyle = 'rgba(217,177,113,.16)'; x.fillRect(420, y - 40, 1080, 80); }
      x.fillStyle = hot ? brass : 'rgba(242,234,219,.5)'; x.fillText(r[0], 460, y);
      x.fillStyle = hot ? '#f2eadb' : 'rgba(242,234,219,.75)'; x.textAlign = 'right'; x.fillText(r[1], 1460, y); x.textAlign = 'left';
      x.strokeStyle = 'rgba(242,234,219,.14)'; x.lineWidth = 1; x.beginPath(); x.moveTo(420, y + 46); x.lineTo(1500, y + 46); x.stroke();
    });
  } else if (kind === 'joint') {
    for (let i = 0; i < 4; i++) { x.strokeRect(760 + i * 120, 60, 22, 960); }
    for (let j = 0; j < 3; j++) { x.strokeRect(120, 380 + j * 110, 1680, 22); }
    x.strokeStyle = brass; x.lineWidth = 2;
    for (let k = 0; k < 9; k++) { x.strokeRect(160 + k * 190, 360, 14, 290); }
    for (let k = 0; k < 7; k++) { x.strokeRect(740, 90 + k * 140, 420, 14); }
  } else if (kind === 'sensor') {
    x.beginPath(); x.roundRect(660, 330, 600, 420, 40); x.stroke();
    x.strokeStyle = 'rgba(242,234,219,.35)'; x.strokeRect(100, 500, 1720, 80);
    x.fillStyle = '#6fcf8e'; x.shadowColor = '#6fcf8e'; x.shadowBlur = 60; x.beginPath(); x.arc(960, 540, 26, 0, 7); x.fill(); x.shadowBlur = 0;
  } else { // room: a furnished plan
    x.strokeRect(360, 180, 1200, 720);
    x.strokeStyle = brass; x.lineWidth = 2;
    x.strokeRect(520, 560, 420, 150); x.strokeRect(560, 400, 340, 110); x.strokeRect(420, 420, 110, 110); x.strokeRect(930, 420, 110, 110);
    x.strokeRect(1160, 300, 300, 150); x.strokeRect(940, 520, 40, 40);
  }
  return c;
}
function loadTex(i) {
  return new Promise((res) => {
    if (LEVELS[i].img === 'data') { upload(i, plate('data')); return res(); }
    const im = new Image();
    im.onload = () => { upload(i, im); res(); };
    im.onerror = () => { upload(i, plate(LEVELS[i].img)); res(); };
    im.src = `/dive/${LEVELS[i].img}.jpg`;
  });
}
// call early (idle time): compiles the shader and loads the seven images
export async function diveLoad() {
  if (started) return; started = true;
  try { if (!setup()) return; } catch (e) { console.error(e); return; }
  await loadTex(0); await loadTex(1); ready = true;
  for (let i = 2; i < N; i++) await loadTex(i);
}
function size() {
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl?.viewport(0, 0, w, h); }
}

// ---------- HUD ----------
const L = () => t('dive');
function drawList() {
  hud.list.innerHTML = L().map((l, i) => `<a href="#dive" data-i="${i}"><span>${POW[i]} m</span><b>${l[0]}</b></a>`).join('');
  hud.list.querySelectorAll('a').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); jump(+a.dataset.i); }));
  lastLevel = -1;
}
let jumper = null;
export function diveBind(scrollTo) { jumper = scrollTo; }
function jump(i) {
  const el = document.getElementById('dive');
  jumper?.(el.offsetTop + (el.offsetHeight - innerHeight) * ((i + 0.02) / N));
}
function setLevel(i) {
  if (i === lastLevel) return; lastLevel = i;
  const k = i % N, l = L()[k];
  hud.pow.textContent = `${t('diveScale')} ${POW[k]} m`; hud.name.innerHTML = l[1]; hud.line.textContent = l[2];
  hud.go.textContent = l[3] + ' →'; hud.go.setAttribute('href', LEVELS[k].href);
  hud.dial.textContent = POW[k];
  hud.list.querySelectorAll('a').forEach((a, j) => a.classList.toggle('on', j === k));
  const box = hud.name.parentElement; box.classList.remove('in'); void box.offsetWidth; box.classList.add('in');
}

// p: scroll progress of the section, 0..1
export function diveProgress(p) { depth = Math.min(N, Math.max(0, p * N)); }
export function diveDraw() {
  if (!ready) return;
  const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  const prev = shown;
  shown += (depth - shown) * Math.min(1, dt * 7);
  speed += (Math.min(1, Math.abs(shown - prev) / Math.max(dt, 0.001) / 0.9) - speed) * Math.min(1, dt * 6);
  let lv = Math.min(N - 1, Math.floor(shown));
  const f = shown - lv;
  const tt = Math.min(1, Math.max(0, (f - 0.14) / 0.72)); const te = tt * tt * (3 - 2 * tt);
  const a = tex[lv], b = tex[(lv + 1) % N];
  setLevel(te < 0.55 ? lv : lv + 1);
  hud.needle.style.transform = `rotate(${(-150 + ((lv + te) / N) * 300).toFixed(2)}deg)`;
  if (!a) return;
  size();
  const ca = canvas.width / canvas.height, ia = 16 / 9;
  gl.uniform2f(U.cov, ca > ia ? 1 : ca / ia, ca > ia ? ia / ca : 1);
  gl.uniform2f(U.focus, LEVELS[lv].focus[0], 1 - LEVELS[lv].focus[1]);
  gl.uniform1f(U.t, b ? te : 0); gl.uniform1f(U.spd, speed); gl.uniform1f(U.time, now / 1000); gl.uniform1f(U.fx, reduce ? 0 : 1);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b || a);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

let on = false;
addEventListener('keydown', (e) => { if (on && e.key >= '1' && e.key <= String(N)) jump(+e.key - 1); });
export function diveInit() { drawList(); onLang(() => { drawList(); }); }
export function diveEnter() { on = true; diveLoad(); }
export function diveLeave() { on = false; }

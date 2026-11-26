// Scroll film: AI-video clips stored as frame sequences and drawn on a canvas, scrubbed by scroll.
// Frames load coarse-to-fine, so the film is usable after the first few frames arrive.
const mobile = matchMedia('(max-width: 820px)').matches;
const canvas = document.getElementById('film');
const ctx = canvas.getContext('2d', { alpha: false });

class Clip {
  constructor(id, n) { this.id = id; this.n = n; this.imgs = new Array(n).fill(null); this.started = false; }
  url(i) { return `/film/${this.id}${mobile ? '-m' : ''}/${String(i + 1).padStart(3, '0')}.webp`; }
  one(i) {
    return new Promise((res) => {
      if (this.imgs[i]) return res();
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => { this.imgs[i] = im; dirty = true; res(); };
      im.onerror = () => res();
      im.src = this.url(i);
    });
  }
  // every `step`-th frame, a few at a time
  async pass(step, onProgress) {
    const idx = [];
    for (let i = 0; i < this.n; i += step) if (!this.imgs[i]) idx.push(i);
    if (!idx.includes(this.n - 1) && !this.imgs[this.n - 1]) idx.push(this.n - 1);
    let done = 0;
    const next = async () => { while (idx.length) { await this.one(idx.shift()); onProgress?.(++done / (done + idx.length)); } };
    await Promise.all(Array.from({ length: 6 }, next));
  }
  prime(onProgress) { return this.pass(8, onProgress); }
  async rest() {
    if (this.started) return; this.started = true;
    await this.pass(8); await this.pass(4); await this.pass(2); await this.pass(1);
  }
  // nearest loaded frame to i
  get(i) {
    for (let d = 0; d < this.n; d++) {
      if (this.imgs[i - d]) return this.imgs[i - d];
      if (this.imgs[i + d]) return this.imgs[i + d];
    }
    return null;
  }
}

export const clips = { s: new Clip('s', 61), a: new Clip('a', 80), b: new Clip('b', 61), c: new Clip('c', 80), m1: new Clip('m1', 61), m2: new Clip('m2', 61), e: new Clip('e', 61) };

// A sequence maps a section's scroll progress to a frame. Between two segments the first one's last frame
// dissolves into the next one's first frame.
export const SEQ = {
  film1: [{ clip: 's', from: 0.02, to: 0.2 }, { clip: 'a', from: 0.25, to: 0.64 }, { clip: 'b', from: 0.73, to: 0.95 }],
  film2: [{ clip: 'c', from: 0.04, to: 0.92 }],
  // one room: drawing -> concrete shell (m1), shell -> finished home (m2). m1 ends on the frame m2 starts on.
  morph: [{ clip: 'm1', from: 0.08, to: 0.44 }, { clip: 'm2', from: 0.52, to: 0.9 }],
  // the villa coming apart
  eng: [{ clip: 'e', from: 0.06, to: 0.5 }],
};

let dirty = true, cur = { seq: 'film1', p: 0 }, shown = 0, lastKey = '';
export const filmMobile = mobile;
export const film = { frame: 0, total: 0, scene: 1 };
export const seqClips = (seq) => SEQ[seq].map((s) => clips[s.clip]);

function size() {
  const dpr = Math.min(devicePixelRatio || 1, mobile ? 1.25 : 1.5);
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  dirty = true; lastKey = '';
}
addEventListener('resize', size); size();

// Phones: a 16:9 picture that must be seen whole (the villa coming apart) is not cropped to fill the tall screen.
// show = share of the picture's width that fits across the screen, cx = which part is centred, cy = where its
// centre sits on the screen (0 top .. 1 bottom); the panel covers the bottom of the screen.
const PHONE = { eng: { show: 0.74, cx: 0.55, cy: 0.33 } };
function framed(img, alpha, f) {
  const cw = canvas.width, ch = canvas.height;
  const w = cw / f.show, h = w * img.naturalHeight / img.naturalWidth;
  const x = cw / 2 - f.cx * w, y = ch * f.cy - h / 2;
  ctx.globalAlpha = alpha; ctx.drawImage(img, x, y, w, h); ctx.globalAlpha = 1;
  return { y, h };
}
function soften({ y, h }) { // fade the picture's top and bottom edges into the page
  const cw = canvas.width, band = h * 0.2;
  let g = ctx.createLinearGradient(0, y, 0, y + band); g.addColorStop(0, '#0c0a08'); g.addColorStop(1, 'rgba(12,10,8,0)');
  ctx.fillStyle = g; ctx.fillRect(0, y - 1, cw, band + 1);
  g = ctx.createLinearGradient(0, y + h - band, 0, y + h); g.addColorStop(0, 'rgba(12,10,8,0)'); g.addColorStop(1, '#0c0a08');
  ctx.fillStyle = g; ctx.fillRect(0, y + h - band, cw, band + 1);
}
function cover(img, alpha = 1, zoom = 1) {
  const cw = canvas.width, ch = canvas.height;
  const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight) * zoom;
  const w = img.naturalWidth * s, h = img.naturalHeight * s;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
  ctx.globalAlpha = 1;
}

export function setFilm(seq, p) { if (seq !== cur.seq) shown = p; cur.seq = seq; cur.p = p; } // a new film starts where it is, it does not glide in from the last one

// called every animation frame while the film layer is visible
export function drawFilm() {
  shown += (cur.p - shown) * 0.18; // ease toward the scroll position
  if (Math.abs(cur.p - shown) < 0.0002) shown = cur.p;
  const segs = SEQ[cur.seq];
  const p = shown;
  let a = null, b = null, mix = 0, idx = 0, si = 0;
  for (let k = 0; k < segs.length; k++) {
    const s = segs[k], c = clips[s.clip];
    if (p <= s.to || k === segs.length - 1) {
      const f = Math.min(1, Math.max(0, (p - s.from) / (s.to - s.from)));
      // between two frames: blend them, so slow scrolling does not step from frame to frame
      const x = f * (c.n - 1); idx = Math.floor(x); a = c.get(idx); si = k;
      if (c.imgs[idx] && c.imgs[idx + 1]) { b = c.imgs[idx + 1]; mix = x - idx; }
      break;
    }
    const nx = segs[k + 1];
    if (p < nx.from) { // hold: dissolve into the next clip's first frame
      idx = c.n - 1; a = c.get(idx); b = clips[nx.clip].get(0); si = k;
      mix = Math.min(1, Math.max(0, (p - s.to) / (nx.from - s.to)));
      mix = mix * mix * (3 - 2 * mix);
      break;
    }
  }
  film.scene = si + 1; film.frame = idx + 1; film.total = clips[segs[si].clip].n;
  const key = `${cur.seq}:${si}:${idx}:${mix.toFixed(3)}:${a ? 1 : 0}`;
  if (key === lastKey && !dirty) return;
  lastKey = key; dirty = false;
  if (!a) { ctx.fillStyle = '#0c0a08'; ctx.fillRect(0, 0, canvas.width, canvas.height); return; }
  const f = mobile && PHONE[cur.seq];
  if (f) {
    ctx.fillStyle = '#0c0a08'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const box = framed(a, 1, f); if (b && mix > 0.001) framed(b, mix, f);
    soften(box); return;
  }
  cover(a);
  if (b && mix > 0.001) cover(b, mix);
}

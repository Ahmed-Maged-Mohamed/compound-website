// Scroll film: AI-video clips stored as frame sequences and drawn on a canvas, scrubbed by scroll.
// Frames load coarse-to-fine, so the film is usable after the first few frames arrive.
// Phones, and any visitor on a slow or data-saving connection, get the half-size frames (960 px instead of 1600).
const net = navigator.connection || {};
const mobile = matchMedia('(max-width: 820px)').matches;
const small = mobile || !!net.saveData || /(^|-)(2g|3g)$/.test(net.effectiveType || '');
export const filmSmall = small;
// On a slow link (Chrome reports < 6 Mbit/s) or with data saving, only every second frame loads; the film blends the
// two loaded neighbours, so it still moves smoothly with half the download.
const half = !!net.saveData || (net.downlink > 0 && net.downlink < 6);
const canvas = document.getElementById('film');
const ctx = canvas.getContext('2d', { alpha: false });

class Clip {
  constructor(id, n) { this.id = id; this.n = n; this.imgs = new Array(n).fill(null); this.started = false; }
  url(i) { return `/film/${this.id}${small ? '-m' : ''}/${String(i + 1).padStart(3, '0')}.webp`; }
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
    await this.pass(8); await this.pass(4); await this.pass(2);
    if (!half) await this.pass(1);
  }
  // the two loaded frames around position x (at most 2 apart) and how far x is between them
  pair(x) {
    const i = Math.floor(x);
    for (let lo = i; lo >= Math.max(0, i - 1); lo--) {
      if (!this.imgs[lo]) continue;
      for (let hi = lo + 1; hi <= Math.min(this.n - 1, lo + 2); hi++) {
        if (this.imgs[hi] && hi >= x) return [this.imgs[lo], this.imgs[hi], (x - lo) / (hi - lo)];
      }
    }
    return [this.get(Math.round(x)), null, 0];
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

export const clips = { s: new Clip('s', 61), a: new Clip('a', 80), b: new Clip('b', 61), c: new Clip('c', 80), m1: new Clip('m1', 61), m2: new Clip('m2', 61), e: new Clip('e', 61),
  sa: new Clip('sa', 12), ab: new Clip('ab', 18) };

// A sequence maps a section's scroll progress to a frame. Between two segments the first one's last frame
// dissolves into the next one's first frame.
export const SEQ = {
  // The three AI clips do not end where the next one starts (the camera is ~10 % off), so a dissolve would show a
  // double exposure. sa / ab are bridge frames that move the camera from one framing to the next
  // (tools/film_bridges.py): the film runs on as one shot.
  film1: [{ clip: 's', from: 0.02, to: 0.2 }, { clip: 'sa', from: 0.2, to: 0.25, bridge: true }, { clip: 'a', from: 0.25, to: 0.64 },
    { clip: 'ab', from: 0.64, to: 0.73, bridge: true }, { clip: 'b', from: 0.73, to: 0.95 }],
  film2: [{ clip: 'c', from: 0.04, to: 0.92 }],
  // one room: drawing -> concrete shell (m1), shell -> finished home (m2). m1 ends on the frame m2 starts on.
  morph: [{ clip: 'm1', from: 0.08, to: 0.44 }, { clip: 'm2', from: 0.52, to: 0.9 }],
  // the villa coming apart
  eng: [{ clip: 'e', from: 0.1, to: 0.72 }],
};

let dirty = true, cur = { seq: 'film1', p: 0 }, shown = 0, lastKey = '';
export const filmMobile = mobile;
export const film = { frame: 0, total: 0, scene: 1 };
export const seqClips = (seq) => SEQ[seq].map((s) => clips[s.clip]);

function size() {
  // the frames are 1600 px (960 on phones): a canvas bigger than that only costs fill rate, it adds no detail
  const dpr = Math.min(devicePixelRatio || 1, small ? 1 : 1.25, (small ? 1440 : 2400) / innerWidth);
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  dirty = true; lastKey = '';
}
addEventListener('resize', size); size();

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
      const x = f * (c.n - 1); idx = Math.floor(x); si = k;
      [a, b, mix] = c.pair(x);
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
  // the slate counts the clips, not the bridges: a bridge shows the last frame of the clip before it
  const bi = segs[si].bridge ? si - 1 : si, bn = clips[segs[bi].clip].n;
  film.scene = segs.slice(0, bi + 1).filter((s) => !s.bridge).length; film.frame = bi === si ? idx + 1 : bn; film.total = bn;
  const key = `${cur.seq}:${si}:${idx}:${mix.toFixed(3)}:${a ? 1 : 0}`;
  if (key === lastKey && !dirty) return;
  lastKey = key; dirty = false;
  if (!a) { ctx.fillStyle = '#0c0a08'; ctx.fillRect(0, 0, canvas.width, canvas.height); return; }
  cover(a);
  if (b && mix > 0.001) cover(b, mix);
}

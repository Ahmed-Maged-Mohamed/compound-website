// Scroll film: AI-video clips stored as frame sequences and drawn on a canvas, scrubbed by scroll.
// Frames load coarse-to-fine, so the film is usable after the first few frames arrive.
// Every frame of the source clips is kept (24 a second), so the film moves smoothly at any scroll speed.
// Phones, and any visitor on a slow or data-saving connection, get the half-size frames (960 px instead of 1920).
const net = navigator.connection || {};
const mobile = matchMedia('(max-width: 820px)').matches;
const small = mobile || !!net.saveData || /(^|-)(2g|3g)$/.test(net.effectiveType || '');
export const filmSmall = small;
// On a slow link (Chrome reports < 6 Mbit/s), with data saving, or on a phone whose browser does not report its
// connection (iPhone), only every second frame loads; the film blends the two loaded neighbours, so it still moves
// smoothly with half the download.
const half = !!net.saveData || (net.downlink > 0 ? net.downlink < 6 : small);
const BITMAPS = typeof createImageBitmap === 'function' && !/[?&]nobmp/.test(location.search); // ?nobmp: A/B switch for measuring
const canvas = document.getElementById('film');
const ctx = canvas.getContext('2d', { alpha: false });

class Clip {
  constructor(id, n) { this.id = id; this.n = n; this.imgs = new Array(n).fill(null); this.started = false; this.bmp = new Map(); this.pending = new Set(); }
  // Decoded frames. Drawing an <img> that was only downloaded makes the browser decode it right then, on the main
  // thread (20-40 ms for a 1920 px frame): that is a stall on every new frame while scrubbing. So the frames around
  // the one on screen are decoded ahead, off the main thread, into ImageBitmaps; the ones left behind are freed
  // (a decoded 1920 px frame is 8 MB, so only a window of them is kept).
  keep(center, radius = 9) {
    if (!BITMAPS) return;
    for (let i = Math.max(0, center - radius); i <= Math.min(this.n - 1, center + radius); i++) {
      if (!this.imgs[i] || this.bmp.has(i) || this.pending.has(i)) continue;
      this.pending.add(i);
      // from the downloaded file (the browser cache answers), decoded off the main thread
      fetch(this.url(i), { cache: 'force-cache' }).then((r) => r.blob()).then((bl) => createImageBitmap(bl)).then((b) => { this.pending.delete(i); if (Math.abs(i - this.center) <= radius + 3) this.bmp.set(i, b); else b.close(); }, () => this.pending.delete(i));
    }
    this.center = center;
    for (const [i, b] of this.bmp) if (Math.abs(i - center) > radius + 3) { b.close(); this.bmp.delete(i); }
  }
  release() { this.center = -99; for (const b of this.bmp.values()) b.close(); this.bmp.clear(); }
  f(i) { return this.bmp.get(i) || this.imgs[i] || null; }
  // The folder is named after the cut (24fps = every source frame). A frame number means a different picture in
  // a different cut, and browsers and the service worker keep frames by address: a new cut gets a new folder.
  url(i) { return `/film/24fps/${this.id}${small ? '-m' : ''}/${String(i + 1).padStart(3, '0')}.webp`; }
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
    // background loading (rest(gate)) takes three at a time and waits at the gate (a film is playing, the tab is
    // hidden); once the clip's own section is on screen (urgent) it loads six at a time and never waits
    const next = async () => { while (idx.length) { if (this.gate && !this.urgent) await this.gate(); await this.one(idx.shift()); onProgress?.(++done / (done + idx.length)); } };
    await Promise.all(Array.from({ length: this.gate && !this.urgent ? 3 : 6 }, next));
  }
  prime(onProgress) { return this.pass(16, onProgress); }
  rest(gate) {
    if (!gate) this.urgent = true; // asked for by the section on screen
    if (this.started) return this.done;
    this.started = true; this.gate = gate;
    return this.done = (async () => { await this.pass(16); await this.pass(8); await this.pass(4); await this.pass(2); if (!half) await this.pass(1); })();
  }
  // the two frames around position x and how far x is between them. Decoded frames at most 2 apart come first:
  // drawing one that only just arrived would decode it on the spot and stall the frame. While the clip is still
  // loading coarse to fine, downloaded frames up to 4 apart are blended (a sixth of a second of the source).
  pair(x) {
    const dec = this.pairOf(x, (i) => this.bmp.get(i), 2); if (dec) return dec;
    // one decoded frame next to x: hold it for the few milliseconds until its neighbour is decoded
    const r = Math.round(x), one = this.bmp.get(r) || this.bmp.get(r === Math.floor(x) ? r + 1 : r - 1); if (one) return [one, null, 0];
    return this.pairOf(x, (i) => this.imgs[i], 4) || [this.get(r), null, 0];
  }
  pairOf(x, at, gap) {
    const i = Math.floor(x);
    for (let lo = i; lo >= Math.max(0, i - gap + 1); lo--) {
      const a = at(lo); if (!a) continue;
      if (lo === x) return [a, null, 0];
      for (let hi = lo + 1; hi <= Math.min(this.n - 1, lo + gap); hi++) { const b = at(hi); if (b && hi >= x) return [a, b, (x - lo) / (hi - lo)]; }
    }
    return null;
  }
  // nearest frame to i: a decoded one within 3 frames, else the nearest downloaded one
  get(i) {
    for (let d = 0; d <= 3; d++) { const b = this.bmp.get(i - d) || this.bmp.get(i + d); if (b) return b; }
    for (let d = 0; d < this.n; d++) {
      if (this.imgs[i - d]) return this.imgs[i - d];
      if (this.imgs[i + d]) return this.imgs[i + d];
    }
    return null;
  }
}

// frame counts: every frame of each source clip (5 s = 121, 8 s = 192); sa / ab are the generated bridges
export const clips = { s: new Clip('s', 121), a: new Clip('a', 192), b: new Clip('b', 121), c: new Clip('c', 192), m1: new Clip('m1', 121), m2: new Clip('m2', 121), e: new Clip('e', 121),
  sa: new Clip('sa', 24), ab: new Clip('ab', 36) };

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

let dirty = true, cur = { seq: 'film1', p: 0 }, shown = 0, lastKey = '', lastNear = 0, lastClip = null;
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
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height; // <img> or ImageBitmap
  const s = Math.max(cw / iw, ch / ih) * zoom;
  const w = iw * s, h = ih * s;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
  ctx.globalAlpha = 1;
}

export function setFilm(seq, p) { if (seq !== cur.seq) shown = p; cur.seq = seq; cur.p = p; } // a new film starts where it is, it does not glide in from the last one

// another layer is on screen: give the decoded frames back
export function filmRest() { Object.values(clips).forEach((c) => c.release()); lastClip = null; }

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
  // decode ahead around the frame on screen (and across a join); free every other clip's decoded frames
  const cc = clips[segs[si].clip], near = new Set([cc]);
  cc.keep(idx);
  if (idx > cc.n - 10 && segs[si + 1]) { const nc = clips[segs[si + 1].clip]; nc.keep(0); near.add(nc); }
  if (idx < 9 && segs[si - 1]) { const pc = clips[segs[si - 1].clip]; pc.keep(pc.n - 1); near.add(pc); }
  if (near.size !== lastNear || cc !== lastClip) { Object.values(clips).forEach((c) => { if (!near.has(c) && c.bmp.size) c.release(); }); lastNear = near.size; lastClip = cc; }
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

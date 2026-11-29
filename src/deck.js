// The presentation of the site (deck/index.html, served at /deck/): the whole journey from the opening film to the
// next step, one slide per screen, in the site's order and parts. Every slide carries the screen's own media (the
// films, the renders, the drawings, the recordings, and a capture of the live screen), its summary and how it works,
// and a link to open that screen live. All text comes from the site (i18n.js, i18n_meet.js), so EN and AR follow it.
// Keys: ← → / space / PageUp PageDown, Home End, G contents, F full screen, L language. Deep link: /deck/#12
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/geist';
import '@fontsource/geist-mono/400.css';
import '@fontsource/amiri/400.css';
import '@fontsource/amiri/700.css';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import './deck.css';
import { STR, t, getLang, applyLang, onLang } from './i18n.js';
import './i18n_meet.js';
// the site's parts and their screens, as in journey.js ROLES (that module drives the site's header, so it is not
// imported here). Keep the two in step.
const ROLES = {
  buyer: ['film1', 'morph', 'units', 'villa', 'track', 'gallery', 'film2', 'contact'],
  owner: ['film1', 'overview', 'd5', 'contact'],
  consultant: ['film1', 'engineering', 'design', 'coord', 'sheets', 'certify', 'inspections', 'contact'],
  contractor: ['film1', 'd4', 'buildwork', 'qs', 'boq', 'ipc', 'contact'],
  operator: ['film1', 'fm', 'twin', 'assets', 'maint', 'ops', 'leasing', 'contact'],
  ai: ['film1', 'films', 'why', 'contact'],
};

Object.assign(STR.en, {
  dkIndex: 'Contents', dkFull: 'Full screen', dkSite: 'Open the site', dkLive: 'Open this screen live', dkHow: 'How it works',
  dkCoverK: 'MASAR 1 · the whole journey', dkCoverT: 'From the first view<br/><em>to the key in the door.</em>',
  dkCoverL: 'Every screen of the MASAR 1 site, in order: what each audience sees, what it is for, how it works, and the films, drawings and records behind it.',
  dkMapK: 'The journey', dkMapT: 'Seven parts,<br/><em>one model.</em>', dkMapL: 'One page for everyone who touches the project, from the buyer to the operator. Each part answers the questions of one audience.',
  dkEndK: 'The next step', dkEndT: 'Come and<br/><em>walk it.</em>', dkEndL: 'Book a visit to the villa you liked, or bring your own project: we walk you through the model behind these screens.',
  dkFilmNote: 'A real screen recording of Revit and Navisworks while WideVues AI did the work, sped up. Press play for the full film with sound.',
  dkScreens: 'screens', dkFilm: 'Film', dkKeys: '← → to move · G contents · F full screen',
  dkMedia: { video: 'Film', shot: 'Live screen', img: 'Picture', draw: 'Drawing' },
  close: 'Close',
});
Object.assign(STR.ar, {
  dkIndex: 'المحتويات', dkFull: 'ملء الشاشة', dkSite: 'افتح الموقع', dkLive: 'افتح هذه الشاشة مباشرة', dkHow: 'كيف يعمل',
  dkCoverK: 'MASAR 1 · الرحلة كاملة', dkCoverT: 'من أول نظرة<br/><em>إلى المفتاح في الباب.</em>',
  dkCoverL: 'كل شاشات موقع MASAR 1 بالترتيب: ماذا يرى كل جمهور، ولماذا، وكيف تعمل، والأفلام واللوحات والسجلات التي خلفها.',
  dkMapK: 'الرحلة', dkMapT: 'سبعة أجزاء،<br/><em>نموذج واحد.</em>', dkMapL: 'صفحة واحدة لكل من يلمس المشروع، من المشتري إلى المشغّل. كل جزء يجيب عن أسئلة جمهور واحد.',
  dkEndK: 'الخطوة التالية', dkEndT: 'تعالَ<br/><em>وامشِ فيها.</em>', dkEndL: 'احجز زيارة للفيلا التي أعجبتك، أو أحضر مشروعك: نعرض لك النموذج الذي خلف هذه الشاشات.',
  dkFilmNote: 'تسجيل شاشة حقيقي لـ Revit و Navisworks والذكاء الاصطناعي من WideVues ينفّذ العمل، مسرّع. اضغط تشغيل للفيلم كاملاً بالصوت.',
  dkScreens: 'شاشات', dkFilm: 'فيلم', dkKeys: '← → للتنقل · G المحتويات · F ملء الشاشة',
  dkMedia: { video: 'فيلم', shot: 'الشاشة الحية', img: 'صورة', draw: 'لوحة' },
  close: 'إغلاق',
});

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
// the parts in the site's order (main.js SECTIONS) and their screens (journey.js ROLES)
const PARTS = [['buyer', 1], ['owner', 2], ['consultant', 3], ['contractor', 4], ['operator', 5], ['ai', 6]];
const BG = { 1: '/villa/a_dusk.jpg', 2: '/aerial/day.jpg', 3: '/eng/structure.jpg', 4: '/work/site_pour.jpg', 5: '/aerial/night.jpg', 6: '/gallery/air.jpg' };

// media per screen. shot = the live screen captured from the site (public/work/deck/shots/<id>_<lang>.jpg)
const V = (src, poster) => ({ k: 'video', src, poster });
const I = (src) => ({ k: 'img', src });
const D = (no) => ({ k: 'draw', src: `/work/design/${no}.webp`, full: `/work/design/${no}_full.webp`, no });
const SHOT = { k: 'shot' };
const DRAW = ['A-101', 'A-102', 'A-103', 'A-201', 'A-202', 'A-203', 'A-204', 'A-301', 'A-302', 'S-101', 'S-102', 'P-101', 'E-101', 'E-102'];
const MEDIA = {
  film1: [V('/work/deck/arrival.mp4', '/work/deck/arrival.jpg'), SHOT],
  morph: [V('/work/deck/room.mp4', '/work/deck/room.jpg'), SHOT],
  units: [SHOT],
  villa: [...['a_day', 'a_dusk', 'a_night', 'd_day', 'd_dusk', 'd_night'].map((f) => I(`/villa/${f}.jpg`)), SHOT],
  track: [SHOT],
  gallery: [...['air', 'lagoon', 'lagoon-side', 'living', 'model'].map((f) => I(`/gallery/${f}.jpg`)), SHOT],
  film2: [V('/work/deck/evening.mp4', '/work/deck/evening.jpg'), SHOT],
  // the approved masterplan sheets (Insight Land Designs), West and East
  overview: [SHOT, { k: 'draw', src: '/work/masterplan/west.jpg', full: '/work/masterplan/west.jpg', no: 'West · 25-27' }, { k: 'draw', src: '/work/masterplan/east.jpg', full: '/work/masterplan/east.jpg', no: 'East · 26-28' }], d5: [SHOT],
  engineering: [V('/work/deck/villa_apart.mp4', '/work/deck/villa_apart.jpg'), ...['structure', 'mep', 'infra'].map((f) => I(`/eng/${f}.jpg`)), SHOT],
  design: [...DRAW.map(D), SHOT],
  coord: [SHOT, ...['v0_all', 'v1_beam', 'v3_slab'].map((f) => I(`/work/clash/${f}.webp`)), V('/work/shorts/F4_navis.mp4', '/work/shorts/F4_navis.jpg')],
  sheets: [{ k: 'draw', src: '/work/sheets/S-101.webp', full: '/work/sheets/S-101_full.webp', no: 'S-101' }, { k: 'draw', src: '/work/sheets/S-102.webp', full: '/work/sheets/S-102_full.webp', no: 'S-102' }, SHOT],
  certify: [SHOT], inspections: [SHOT], d4: [SHOT], buildwork: [SHOT, I('/work/clash/v3_slab.webp')],
  qs: [SHOT, ...[0, 1, 2].map((i) => I(`/work/qs/s${i}.webp`)), V('/work/shorts/F3_qs.mp4', '/work/shorts/F3_qs.jpg')],
  boq: [SHOT], ipc: [SHOT, V('/work/site_pour.mp4', '/work/site_pour.jpg')],
  fm: [SHOT], twin: [SHOT, V('/work/shorts/FM_twin_hd.mp4', '/work/shorts/FM_twin.jpg')],
  assets: [V('/work/shorts/FM_ai_hd.mp4', '/work/shorts/FM_ai.jpg'), SHOT, V('/work/shorts/FM_iot_hd.mp4', '/work/shorts/FM_iot.jpg')],
  maint: [SHOT], ops: [SHOT], leasing: [V('/work/shorts/FM_lease_hd.mp4', '/work/shorts/FM_lease.jpg'), SHOT],
  why: [SHOT],
};
const FILMS = ['F6_showreel', 'F1_dwg_bim', 'F2_rebar', 'F3_qs', 'F4_navis', 'F5_4d_ipc'];

// ---------- the slides ----------
function build() {
  const S = [{ k: 'cover' }, { k: 'map' }];
  PARTS.forEach(([role, ch]) => {
    const ids = ROLES[role].filter((id) => id !== 'contact' && !(id === 'film1' && role !== 'buyer'));
    S.push({ k: 'part', ch, role, ids });
    ids.forEach((id) => {
      if (id === 'films') FILMS.forEach((f) => S.push({ k: 'film', ch, id: f }));
      else S.push({ k: 'screen', ch, id });
    });
  });
  S.push({ k: 'end', ch: 7 });
  return S;
}
let SLIDES = build(), at = 0, media = {};

const shotSrc = (id) => `/work/deck/shots/${id}_${getLang()}.jpg`;
function mediaHTML(m, id, big) {
  if (m.k === 'video') return `<video ${big ? 'controls' : ''} muted loop playsinline preload="none" poster="${m.poster}" data-src="${m.src}"></video>`;
  const src = m.k === 'shot' ? shotSrc(id) : m.src;
  return `<img alt="" decoding="async" loading="lazy" src="${src}" ${m.full ? `data-full="${m.full}"` : ''}>`;
}
function thumbLabel(m) { return m.k === 'draw' ? m.no : t('dkMedia')[m.k] || ''; }

function screenHTML(s) {
  const id = s.id, list = MEDIA[id] || [SHOT], k = media[id] ?? 0, m = list[k];
  const how = t('how_' + id), L = t('howL');
  return `<div class="dk-media ${m.k}">${mediaHTML(m, id, true)}${m.k === 'draw' || m.k === 'shot' || m.k === 'img' ? '<button type="button" class="dk-zoom" aria-label="Zoom">⤢</button>' : ''}</div>
    ${list.length > 1 ? `<div class="dk-thumbs">${list.map((x, i) => `<button type="button" data-i="${i}" class="${i === k ? 'on' : ''}"><span>${x.k === 'shot' ? `<img alt="" loading="lazy" src="${shotSrc(id)}">` : x.k === 'video' ? `<img alt="" loading="lazy" src="${x.poster}">` : `<img alt="" loading="lazy" src="${x.src}">`}</span><small>${esc(thumbLabel(x))}</small></button>`).join('')}</div>` : ''}
    <aside class="dk-text">
      <p class="dk-k">${ROMAN[s.ch]} · ${esc(t('aud' + s.ch))}</p>
      <h2>${esc(t('nav_' + id))}</h2>
      <p class="dk-sum">${esc(t('sum_' + id))}</p>
      ${Array.isArray(how) ? `<div class="dk-how"><p>${t('dkHow')}</p><ol>${how.map((x, i) => `<li><i>${L[i]}</i><span>${esc(x)}</span></li>`).join('')}</ol></div>` : ''}
      <a class="dk-live" href="/#${id}" target="_blank" rel="noopener">${t('dkLive')} ↗</a>
    </aside>`;
}
function slideHTML(s, i) {
  if (s.k === 'cover') return `<video class="dk-bg" muted loop playsinline preload="auto" poster="/work/deck/arrival.jpg" data-src="/work/deck/arrival.mp4"></video>
    <div class="dk-hero"><p class="dk-k">${t('dkCoverK')}</p><h1>${t('dkCoverT')}</h1><p class="dk-lead">${t('dkCoverL')}</p><p class="dk-keys">${t('dkKeys')}</p></div>`;
  if (s.k === 'map') {
    const parts = PARTS.map(([role, ch]) => {
      const ids = ROLES[role].filter((id) => id !== 'contact' && !(id === 'film1' && role !== 'buyer'));
      const first = SLIDES.findIndex((x) => x.k === 'part' && x.ch === ch);
      return `<li><button type="button" data-go="${first}"><b>${ROMAN[ch]}</b><span>${esc(t('ch' + ch))}</span><small>${ids.map((id) => esc(t('nav_' + id))).join(' · ')}</small></button></li>`;
    }).join('') + `<li><button type="button" data-go="${SLIDES.length - 1}"><b>VII</b><span>${esc(t('ch7'))}</span><small>${esc(t('sub7'))}</small></button></li>`;
    return `<div class="dk-map"><div><p class="dk-k">${t('dkMapK')}</p><h2>${t('dkMapT')}</h2><p class="dk-lead">${t('dkMapL')}</p></div><ol>${parts}</ol></div>`;
  }
  if (s.k === 'part') return `<div class="dk-bgimg" style="background-image:url('${BG[s.ch]}')"></div>
    <div class="dk-part"><b>${ROMAN[s.ch]}</b><h2>${esc(t('ch' + s.ch))}</h2><p class="dk-lead">${esc(t('sub' + s.ch))}</p>
    <ol>${s.ids.map((id) => `<li><button type="button" data-go="${SLIDES.findIndex((x) => (x.id === id || (id === 'films' && x.k === 'film')) && x.ch === s.ch)}">${esc(t('nav_' + id))}</button></li>`).join('')}</ol></div>`;
  if (s.k === 'film') {
    const [a, b] = t('film_' + s.id);
    return `<div class="dk-media video film"><video controls playsinline preload="none" poster="/work/films/${s.id}.jpg" data-src="/work/films/${s.id}.mp4"></video></div>
      <aside class="dk-text"><p class="dk-k">${ROMAN[s.ch]} · ${esc(t('aud' + s.ch))} · ${t('dkFilm')} ${FILMS.indexOf(s.id) + 1}/${FILMS.length}</p><h2>${esc(a)}</h2><p class="dk-sum">${esc(b)}</p><p class="dk-note">${esc(t('dkFilmNote'))}</p></aside>`;
  }
  if (s.k === 'end') return `<video class="dk-bg" muted loop playsinline preload="none" poster="/work/deck/evening.jpg" data-src="/work/deck/evening.mp4"></video>
    <div class="dk-hero"><p class="dk-k">${t('dkEndK')}</p><h1>${t('dkEndT')}</h1><p class="dk-lead">${t('dkEndL')}</p><a class="dk-live big" href="/#contact" target="_blank" rel="noopener">${t('cta')} ↗</a></div>`;
  return screenHTML(s);
}

function render() {
  $('deck').innerHTML = SLIDES.map((s, i) => `<section class="dk-slide dk-s-${s.k}" data-i="${i}" aria-hidden="true"></section>`).join('');
  $('dkIndexList').innerHTML = SLIDES.map((s, i) => {
    const name = s.k === 'cover' ? t('dkCoverK') : s.k === 'map' ? t('dkMapK') : s.k === 'part' ? `${ROMAN[s.ch]} · ${t('ch' + s.ch)}` : s.k === 'film' ? t('film_' + s.id)[0] : s.k === 'end' ? t('dkEndK') : t('nav_' + s.id);
    return `<li class="${s.k}"><button type="button" data-go="${i}"><i>${i + 1}</i>${esc(name)}</button></li>`;
  }).join('');
  show(at, true);
}
function fill(i) {
  const el = $('deck').children[i]; if (!el || el.dataset.lang === getLang() && el.dataset.v === String(media[SLIDES[i].id] ?? 0)) return el;
  el.innerHTML = slideHTML(SLIDES[i], i); el.dataset.lang = getLang(); el.dataset.v = String(media[SLIDES[i].id] ?? 0);
  return el;
}
function play(el, on) {
  el.querySelectorAll('video').forEach((v) => {
    if (on) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else if (!v.paused) v.pause();
  });
}
function show(i, force) {
  i = Math.max(0, Math.min(SLIDES.length - 1, i));
  const prev = at; at = i;
  [i - 1, i, i + 1].forEach((k) => { if (k >= 0 && k < SLIDES.length) fill(k); });
  [...$('deck').children].forEach((el, k) => {
    const on = k === i; el.classList.toggle('on', on); el.classList.toggle('past', k < i); el.setAttribute('aria-hidden', String(!on));
    if (!on && (k === prev || force)) play(el, false);
  });
  play($('deck').children[i], true);
  const s = SLIDES[i];
  $('dkPart').textContent = s.ch ? `${ROMAN[s.ch]} · ${t('ch' + s.ch)}` : '';
  $('dkNum').textContent = `${i + 1} / ${SLIDES.length}`;
  $('dkBar').firstElementChild.style.width = `${((i + 1) / SLIDES.length) * 100}%`;
  if (location.hash !== `#${i + 1}`) history.replaceState(null, '', `#${i + 1}`);
  document.querySelectorAll('#dkIndexList button').forEach((b) => b.classList.toggle('on', +b.dataset.go === i));
}
const go = (d) => show(at + d);

function zoom(src) {
  const z = $('dkZoom'); z.querySelector('img').src = src; z.classList.add('open'); z.classList.remove('big'); z.setAttribute('aria-hidden', 'false');
}
function unzoom() { const z = $('dkZoom'); z.classList.remove('open'); z.setAttribute('aria-hidden', 'true'); }
function index(open) { $('dkIndex').classList.toggle('open', open); $('dkIndex').setAttribute('aria-hidden', String(!open)); if (open) $('dkIndexList').querySelector('.on')?.scrollIntoView({ block: 'center' }); }

document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-go]'); if (g) { index(false); show(+g.dataset.go); return; }
  const th = e.target.closest('.dk-thumbs button');
  if (th) { const s = SLIDES[at]; media[s.id] = +th.dataset.i; const el = $('deck').children[at]; play(el, false); fill(at); play(el, true); return; }
  if (e.target.closest('.dk-zoom')) { const img = $('deck').children[at].querySelector('.dk-media img'); if (img) zoom(img.dataset.full || img.src); return; }
  if (e.target.closest('.dk-media.draw img, .dk-media.img img, .dk-media.shot img')) { const img = e.target; zoom(img.dataset.full || img.src); }
});
$('dkPrev').addEventListener('click', () => go(getLang() === 'ar' ? 1 : -1));
$('dkNext').addEventListener('click', () => go(getLang() === 'ar' ? -1 : 1));
$('dkIndexBtn').addEventListener('click', () => index(!$('dkIndex').classList.contains('open')));
$('dkIndexClose').addEventListener('click', () => index(false));
$('dkZoomClose').addEventListener('click', unzoom);
$('dkZoom').querySelector('img').addEventListener('click', () => $('dkZoom').classList.toggle('big'));
$('dkFull').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}));
$('langBtn').addEventListener('click', () => applyLang(getLang() === 'en' ? 'ar' : 'en'));
addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea')) return;
  const rtl = getLang() === 'ar';
  if ($('dkZoom').classList.contains('open')) { if (e.key === 'Escape') unzoom(); return; }
  if ($('dkIndex').classList.contains('open') && e.key === 'Escape') { index(false); return; }
  if (['ArrowRight', 'PageDown', ' '].includes(e.key) && !(e.key === ' ' && e.target.closest('video'))) { e.preventDefault(); go(e.key === 'ArrowRight' && rtl ? -1 : 1); }
  else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(e.key === 'ArrowLeft' && rtl ? 1 : -1); }
  else if (e.key === 'Home') show(0); else if (e.key === 'End') show(SLIDES.length - 1);
  else if (e.key === 'g' || e.key === 'G') index(!$('dkIndex').classList.contains('open'));
  else if (e.key === 'f' || e.key === 'F') $('dkFull').click();
  else if (e.key === 'l' || e.key === 'L') $('langBtn').click();
});
// swipe on touch screens
let tx = null;
addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
addEventListener('touchend', (e) => { if (tx == null) return; const d = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(d) > 60) go((d < 0) !== (getLang() === 'ar') ? 1 : -1); });
addEventListener('hashchange', () => { const n = parseInt(location.hash.slice(1), 10); if (n && n - 1 !== at) show(n - 1); });

onLang(() => render());
at = Math.max(0, (parseInt(location.hash.slice(1), 10) || 1) - 1);
applyLang(getLang());

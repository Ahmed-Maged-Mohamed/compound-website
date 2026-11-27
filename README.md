# MASAR 1 — a film you can step into

Version 2 of the site. Two layers work together:

- **Film** — AI video (made from renders of the BIM model) stored as image frames and played by scrolling.
- **Live 3D** — the real model in Three.js for everything you can click: unit picker, villa, exploded structure, 4D, 5D, FM.

The previous version (Three.js only) is kept in `../website-v1`.

## Run

This folder is on a network drive, so the dev server watches files by polling (see `vite.config.js`).

```bash
node node_modules/vite/bin/vite.js
```

```bash
node node_modules/vite/bin/vite.js build
```

The built site is in `dist/`. Host it on any static host.

## Chapters

| # | Section id | Layer | What it shows |
|---|---|---|---|
| I | `film1` | Film | Opens on a window over space; click or scroll to dive from orbit to the compound, then street → garden (clips `s`, `a`, `b`) |
| I | `morph` | Film | One living room: drawing → concrete shell → finished home (clips `m1`, `m2`) |
| I | `units` | Aerial render + model | Unit picker: 396 villas, status colours on the roofs, click to zoom and open the card |
| I | `gallery` | Renders | Seven renders on a strip that travels sideways with the scroll; click to enlarge (`public/gallery/`) |
| I | `villa` | Renders | Villa 150 B, two views × day / golden hour / night (`public/villa/`) |
| II | `engineering` | Film + renders | The villa coming apart (clip `e`), one render per discipline (`public/eng/`), FirstOption Revit MCP terminal |
| III | `d4` | Aerial render + model | Construction timeline: built plots show the finished picture over the empty site |
| IV | `d5` | Aerial render + model | Cost on the timeline, S-curve |
| V | `film2`, `fm` | Film, then aerial render + model | Day to dusk (clip `c`), then FM asset pins and KPIs over the dusk aerial |

The scale dive and the render/BIM lens of the earlier version were removed.

## Files

- `index.html` — all sections. `src/style.css` — the whole design. `src/i18n.js` — all text, English and Arabic.
- `src/main.js` — section registry, layer switching, chapter cards, boot order (film first, the map loads behind it).
- `src/film.js` — frame loader (coarse to fine) and the scroll-to-frame mapping (`SEQ`).
- `src/world.js` — the city layer (see below). `src/sale.js`, `timeline.js`, `fm.js` — what is drawn on it.
- `src/villa.js`, `src/engineering.js` — the render sections.
- `public/film/24fps/<id>/` — film frames, 1920×1080 WebP, every frame of the source clip. `public/film/24fps/<id>-m/` — 960×540 for phones.
- `film-src/` — the source videos (not part of the built site). `tools/film_frames.sh` — turns a video into frames.
- `tools/hf.sh` — runs one Higgsfield job and downloads the result to `gen/`. `gen/` and `captures/` are working folders.

## The city layer (aerial render + model)

The picture is an AI render (`public/aerial/day.jpg`, `empty.jpg`, `night.jpg`) made from one capture of the model.
The model itself (`site.glb`, `batches.glb`) is loaded but never drawn: it is rendered invisibly from the same camera,
so hover, click, status colours, construction progress and asset pins land exactly on the picture.

- The camera is `SHOT` in `src/world.js`. **If you change it, make the three pictures again.**
- To re-capture: run the dev server, load the page, and in the browser console render the city at 1920×1080 from `SHOT`
  with every villa shown as a roof-coloured box, then `POST` the PNG to `/__save?name=aerial_c.png` (dev-only endpoint in
  `vite.config.js`; files land in `captures/`). The capture used is `captures/aerial_c.png`.
- Pictures were made with Nano Banana Pro (image-to-image, "retexture only, keep every building in place"); the empty
  site and dusk versions are edits of the day picture, so all three line up.
- Villa buildings are not in `batches.glb` for most batches, so the timeline draws one box per plot from `units.json`.

## Journeys and auto-play

There is no chooser and no view switch. Every visitor gets one page with all sections, grouped in four parts, one per audience. A full-screen part card ("III · For the consultant") marks the split each time the scroll crosses into the next part; with reduced motion the card still shows, without the curtain. The top bar, the rail and the menu name the part you are in.

| Part | Sections (in page order) | The question it answers |
|---|---|---|
| I · For the home buyer | film1 → morph → units → villa → **track** → gallery → film2 | What will I live in, what will I pay, and how far has my villa got? |
| II · For the developer | **overview** → d5 → **decisions** → fm | Sales, progress and money on one screen; what is waiting for my decision; how the compound runs after handover. |
| III · For the consultant | engineering → coord → sheets → **certify** → **inspections** | Is the design coordinated and drawn, is the contractor's claim right, does the work pass inspection? |
| IV · For the contractor | d4 → **buildwork** → qs → ipc | What do I build in the next two weeks, which sleeves go in before the pour, what do I order, what do I claim? |
| V · The next step | contact | |

- New role screens (bold) are in `src/roles.js` (overview, decisions, certify, inspections, buildwork; the film box) and `src/timeline.js` (track, the 4D look-ahead). Their data is `public/data/roles.json`, built by `python tools/build_roles_data.py` from the Navisworks clash list and the payment certificates; what is DEMO is said on each screen.
- The six AI films open from a \"Watch the AI do this\" button in the section each one proves (no separate films screen).
- The order and the part of each section are `SECTIONS` in `src/main.js` (`ch` = part). `ROLES` in `src/journey.js` says which audience a section serves (its goal text), and `checkViews()` throws at start-up if a section is in two parts or in none.
- Part names and lines: `ch1`..`ch5`, `sub1`..`sub5` in `src/i18n.js`.
- Old links with `?for=<role>` still work; they open the whole page.

- `src/journey.js` — the parts (`ROLES`), the screen header (step, title, goal) and the step bar at the top.
- `src/autoplay.js` — the path plays by itself on phone and desktop. Any wheel, touch, key or click pauses it; the round button in the header resumes. Pace and hold times are `PACE`, `HOLD`, `HOLD_ID`.
- Text: `r_<role>` (name, line), `g_<section>` (goal of a screen), `g_<role>_<section>` (goal for one role), in `src/i18n.js`.
- The header also has previous / next. Pressing play on the last screen plays the path again from the start.

### What loads when

- The page is revealed once enough of the opening film is in (`primed` in `src/main.js`), then the default view starts; the rest of the film loads behind.
- The map layer (three.js, the model, unit picker, timeline, FM) is a separate chunk, `src/live.js`. It is fetched only when the path has a map screen (`loadLive`), so the first script is about 80 kB gzipped instead of 233 kB.
- Film clips other than the opening load when their screen is next (`warm`), not all up front. Contact loads one frame of the dusk clip, not the clip.
- A section change under a wipe or card is a cut (`body.cut`), so the cover opens on the new section already in place.
- Contact speaks to buyers about a visit and to everyone else about their own project (`cTitlePro`, `cLeadPro`).

## Navigation and transitions

- `src/nav.js` draws the section rail on the right (one dot per section, previous / next arrows), the full-screen menu and the progress line. PageDown / PageUp move one section; Esc closes the menu.
- `goTo()` in `src/main.js`: the next-door section scrolls; anything further is covered by the chapter card, jumped to, and uncovered.
- Section changes inside a chapter use a wipe (`#wipe`); a new chapter shows the card, which then lifts like a curtain (`#veil`). Panels and headlines animate in with CSS (see "transitions between sections" in `src/style.css`). All of it is switched off for visitors who ask for reduced motion.

## Making new renders and clips for free

Higgsfield is no longer used (`tools/hf.sh` is kept only as a record of how the current media was made). This PC's graphics card (GTX 750 Ti, 2 GB) cannot run the open models locally, so the free routes are hosted:

| Job | First choice | Fallback |
|---|---|---|
| Stills from a model capture, relighting | Nano Banana in Google Flow or the Gemini app, by hand (free plan, limits not published) | Qwen-Image-Edit on a Hugging Face ZeroGPU Space (5 GPU-minutes a day signed in; scriptable with `gradio_client`) |
| Clips with a first and a last frame | Wan 2.2 first-last-frame on the Hugging Face Space `multimodalart/wan-2-2-first-last-frame` (same daily quota, 720p, no watermark, Apache 2.0) | Google Flow free plan: 50 credits a day, Veo 3.1 Lite 720p at 10 credits a clip |

Check watermark and commercial-use terms in each app before publishing; they were not confirmed on the providers' own pages (checked 26 Nov 2026). On a PC with a 12 GB or larger NVIDIA card, ComfyUI with Qwen-Image-Edit and Wan 2.2 does both jobs locally with no limits.

## Replace or add a film clip

1. Generate the clip from renders of the model (first frame, or first + last frame).
2. Save it as `film-src/<id>.mp4`.
3. Run `sh tools/film_frames.sh film-src/<id>.mp4 <id> 24` (24 = frames per second kept: every frame of the clip).
   Clips `s` and `b` take the crop `"crop=1164:654:0:0"` and the sharpen flag, `e` the sharpen flag only
   (`sh tools/film_frames.sh film-src/s.mp4 s 24 "crop=1164:654:0:0" 1`). The room film is paced by visual change:
   `python tools/film_retime.py <clip.mp4> m1 121`. After changing `s`, `a` or `b`, make the bridges again:
   `python tools/film_bridges.py public/film/24fps s:121 a:001 sa 24` and `python tools/film_bridges.py public/film/24fps a:192 b:001 ab 36`.
4. Set the frame count in `clips` in `src/film.js`, and where it plays in `SEQ`.

Current clips:

| Clip | Made with | Source frames | Note |
|---|---|---|---|
| `s` | Kling 4.0, 720p, 5 s | text → `city_lagoon` render as last frame | Orbit to compound. Cropped 9% to remove the watermark |
| `a` | Gemini Omni 1.2 Flash, 1080p, 8 s | `city_lagoon` render → `villa_a` render | |
| `b` | Kling 4.0, 720p, 5 s | last frame of `a` → `villa_d` render | Cropped 9% to remove the Kling watermark |
| `c` | Gemini Omni 1.2 Flash, 1080p, 8 s | `city_lagoon` render | Day to dusk |
| `m1` | Seedance 2.5, 720p, 5 s | room drawing → concrete shell (first + last frame) | Paced by visual change (`tools/film_retime.py`) |
| `m2` | Seedance 2.5, 720p, 5 s | concrete shell → finished room (first + last frame) | Starts on the frame `m1` ends on |
| `e` | Kling 3.0, 5 s | assembled villa render → exploded render (first + last frame) | Both renders made from captures of the step model |

`film-src/a_empty.mp4` is an unused first take of clip `a` without people or cars.

## Real data and sample data

- **Real:** villa list, areas, plots, batches and positions (from the Revit model), and the geometry behind the map.
- **Artist's impression:** every render and film. They start from the model, but planting, finishes, furniture, MEP and buried services are drawn by AI.
- **Sample:** prices, sold / reserved status, the construction programme, cost rates, FM asset states, MCP timings.
- **Artist's impression:** the film and the photoreal renders. People, cars, cafés and shops are invented by the AI and are not in the model.

Set the sales WhatsApp number in `src/main.js` (`WHATSAPP`). Data tools from version 1 (`scripts/`, `tools/*.py`, `data-src/`) work as before.

## Engineering work from the real model (branch `omar/masar-engineering`)

Five sections and one update, from the Revit / Navisworks model of villa 150 B through the FirstOption MCP. They follow the same pattern as the villa and engineering sections: a full-screen picture or video, one side panel, one terminal-style sheet.

| Section | Chapter | Picture | What it shows | Data |
|---|---|---|---|---|
| `sheets` · Drawing sheets | II | The sheet itself, lying on the dark background like a print; click to read it full size, or open the PDF | Reinforcement sheets (views, bar tags, bar bending schedule) exported from the Revit model by the FirstOption MCP | `public/data/sheets.json`, `public/work/sheets/` · **real** |
| `qs` · Quantities | II | Three drawings of the real model that build with the scroll: concrete, frame bars, every bar (`public/work/qs/s0..s2.webp`) | Bill of quantities for 1 villa or × 239 (concrete 129.2 m³ net, rebar 12.44 t from 5,422 bars, formwork 816 m²), rebar by diameter | `public/data/qs.json` · **real** |
| `coord` · Coordination | II | Three Navisworks views that change with the scroll: whole villa, pipe × beam, pipe × slab (`public/work/clash/`) | 8 hard clash tests at 5 mm: 149 clashes (98 builder’s work, 45 design decision, 6 by design) | `public/data/clash.json` · **real** |
| `films` · Watch it work | II | The film itself, lit from behind by its poster | Six films: screen recordings of Revit and Navisworks while the MCP works, with AI site shots (tagged) | `public/work/films/` (720p) |
| `ipc` · Invoicing | IV | A looping AI site shot of a slab pour (`public/work/site_pour.mp4`, labelled on screen) | Payment certificates IPC-01..09 = % complete × model quantities × rates − retention − advance recovery | `public/data/ipc.json` · calculation real, **rates and programme demo** |
| Engineering terminal | II | | The sample commands are replaced by real runs measured on 26 Nov 2026 (frame rebar 212 s, slab mesh 42 s, clash check 76 s, takeoff, Navisworks, TimeLiner). Manual hours are office estimates. | `src/data/project.js` (`MCP`) |

- Code: `src/works.js` (all four sections), markup in `index.html`, text in `src/i18n.js` (English + Arabic), styles at the end of `src/style.css` ("engineering work").
- The drawings in `public/work/qs/` are Revit captures of the view "REC - Rebar Film" recoloured to the site palette (rebar → brass, concrete → paper lines on ink). The clash views are Navisworks renders on a plain ink background with the grid lines removed.
- Source of the numbers: `MASAR1-presentation/qs/` (BOQ, phasing, IPC builders) and `MASAR1-presentation/navis/` (clash report, NWD).
- The rebar clash check is not zero: 6 bar-to-bar pairs at 3 beam-column joints (worst 9 mm) are flagged for engineer review, and the page says so.

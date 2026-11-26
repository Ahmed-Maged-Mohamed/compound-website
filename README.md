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

The built site is in `dist/` (about 36 MB with all film frames and models). Host it on any static host.

## Chapters

| # | Section id | Layer | What it shows |
|---|---|---|---|
| I | `film1` | Film | Opens on a window over space; click or scroll to dive from orbit to the compound, then street → garden (clips `s`, `a`, `b`) |
| I | `morph` | Still images | One living room wiped by scroll: drawing → concrete shell → finished home (`public/morph/plan.jpg`, `raw.jpg`, `home.jpg`) |
| I | `xray` | Still images | Lens that shows the BIM frame under the photoreal render |
| I | `units`, `villa` | Live 3D | Unit picker (396 villas), hero villa with day / dusk / night |
| II | `dive` | Shader | Scroll-zoom through 7 scales, ×10 each: compound → street → villa → room → steel → sensor → data → back to the compound |
| II | `engineering` | Live 3D | Exploded villa by discipline, FirstOption Revit MCP terminal |
| III | `d4` | Live 3D | Construction timeline |
| IV | `d5` | Live 3D | Cost on the timeline, S-curve |
| V | `film2`, `fm` | Film, then Live 3D | Day to dusk (clip `c`), then FM asset pins and KPIs |

## Files

- `index.html` — all sections. `src/style.css` — the whole design. `src/i18n.js` — all text, English and Arabic.
- `src/main.js` — section registry, layer switching, chapter cards, boot order (film first, 3D loads behind it).
- `src/film.js` — frame loader (coarse to fine) and the scroll-to-frame mapping (`SEQ`).
- `src/xray.js` — the lens. `src/world.js` — Three.js world. `src/sale.js`, `engineering.js`, `timeline.js`, `fm.js` — the live sections.
- `public/film/<id>/` — film frames, 1280×720 WebP. `public/film/<id>-m/` — 768×432 for phones.
- `film-src/` — the source videos (not part of the built site). `tools/film_frames.sh` — turns a video into frames.

## The dive

`src/dive.js` draws it in one WebGL fragment shader. Each scale is one 1920×1080 image in `public/dive/`:
`compound.jpg`, `street.jpg`, `villa.jpg`, `room.jpg`, `joint.jpg`, `sensor.jpg`. The last scale (data) is drawn in code.
A scale whose image is missing shows a line-drawing plate instead. Full-size originals are in `dive-src/`.
`focus` in `LEVELS` is the point of each image that the next scale opens from (0–1 from the top left). Restart the dev server after adding images.

## Furniture

`src/furniture.js` adds simple furniture and exterior detail (parked cars, door lanterns, pergola, shrubs and flowers, path lights, AC units, bench, bins) to the four villas of the villa stage (living room, dining, bedrooms, balcony, pool loungers, garden dining).
It is hand-placed dressing, not from the Revit model. Edit `LAYOUT` to move pieces.

## Replace or add a film clip

1. Generate the clip from renders of the model (first frame, or first + last frame).
2. Save it as `film-src/<id>.mp4`.
3. Run `sh tools/film_frames.sh film-src/<id>.mp4 <id> 10` (10 = frames per second kept).
4. Set the frame count in `clips` in `src/film.js`, and where it plays in `SEQ`.

Current clips:

| Clip | Made with | Source frames | Note |
|---|---|---|---|
| `s` | Kling 4.0, 720p, 5 s | text → `city_lagoon` render as last frame | Orbit to compound. Cropped 9% to remove the watermark |
| `a` | Gemini Omni 1.2 Flash, 1080p, 8 s | `city_lagoon` render → `villa_a` render | |
| `b` | Kling 4.0, 720p, 5 s | last frame of `a` → `villa_d` render | Cropped 9% to remove the Kling watermark |
| `c` | Gemini Omni 1.2 Flash, 1080p, 8 s | `city_lagoon` render | Day to dusk |

`film-src/a_empty.mp4` is an unused first take of clip `a` without people or cars.

## Real data and sample data

- **Real:** villa list, areas, plots, batches and positions (from the Revit model), all 3D geometry.
- **Sample:** prices, sold / reserved status, the construction programme, cost rates, FM asset states, MCP timings.
- **Artist's impression:** the film and the photoreal renders. People, cars, cafés and shops are invented by the AI and are not in the model.

Set the sales WhatsApp number in `src/main.js` (`WHATSAPP`). Data tools from version 1 (`scripts/`, `tools/*.py`, `data-src/`) work as before.

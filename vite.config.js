import { defineConfig } from 'vite';
import fs from 'node:fs';

// Dev only: POST /__save?name=x.png writes the body to captures/ (used to capture model views for AI rendering).
const save = { name: 'save-capture', configureServer(s) {
  s.middlewares.use('/__save', (req, res) => {
    const name = (new URL(req.url, 'http://x').searchParams.get('name') || 'x.png').replace(/[^\w.-]/g, '');
    const dir = new URL('./captures/', import.meta.url); const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(new URL(name, dir), Buffer.concat(chunks)); res.end('ok'); });
  });
} };

// `virtual:preload`: every picture and data file under public/, by folder, so the site can download them all
// in the background after the opening screen (main.js). Videos and PDFs are listed apart (videos are fetched last).
const DIRS = ['villa', 'gallery', 'aerial', 'data', 'eng', 'work'];
function walk(dir, out) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
const preload = { name: 'preload-list',
  resolveId: (id) => (id === 'virtual:preload' ? '\0preload' : null),
  load(id) {
    if (id !== '\0preload') return null;
    const files = {};
    for (const d of DIRS) files[d] = walk(`public/${d}`, []).map((p) => p.slice('public'.length)).filter((p) => /\.(jpe?g|webp|png|json|mp4)$/i.test(p)).sort();
    return `export default ${JSON.stringify(files)};`;
  } };

// The project lives on a network drive, where native file watching fails: poll instead.
export default defineConfig({
  plugins: [save, preload],
  define: { __BUILD__: JSON.stringify(Date.now().toString(36)) }, // names the service worker's cache: a new deploy starts a fresh cache
  server: {
    watch: { usePolling: true, interval: 800, ignored: ['**/node_modules/**', '**/public/**', '**/film-src/**', '**/renders-*/**', '**/dist/**', '**/tools/**', '**/captures/**', '**/gen/**'] },
  },
  // two pages: the site, and its presentation (/deck/)
  build: { chunkSizeWarningLimit: 900, rollupOptions: { input: { main: 'index.html', deck: 'deck/index.html' } } },
});

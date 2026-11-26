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

// The project lives on a network drive, where native file watching fails: poll instead.
export default defineConfig({
  plugins: [save],
  server: {
    watch: { usePolling: true, interval: 800, ignored: ['**/node_modules/**', '**/public/**', '**/film-src/**', '**/renders-*/**', '**/dist/**', '**/tools/**', '**/captures/**', '**/gen/**'] },
  },
  build: { chunkSizeWarningLimit: 900 },
});

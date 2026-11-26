import { defineConfig } from 'vite';

// The project lives on a network drive, where native file watching fails: poll instead.
export default defineConfig({
  server: {
    watch: { usePolling: true, interval: 800, ignored: ['**/node_modules/**', '**/public/**', '**/film-src/**', '**/renders-*/**', '**/dist/**', '**/tools/**'] },
  },
  build: { chunkSizeWarningLimit: 900 },
});

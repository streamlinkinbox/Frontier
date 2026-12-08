import { defineConfig } from 'vite';

declare const process: { env: Record<string, string | undefined> };

export default defineConfig({
  plugins: [
    {
      name: 'standalone-vines-entry',
      configureServer(server) {
        if (process.env.VINES_STANDALONE === '1') {
          server.middlewares.use((req, _res, next) => {
            if (req.url === '/' || req.url === '/index.html' || req.url?.startsWith('/?')) {
              req.url = '/vines.html';
            }
            next();
          });
        }
      },
    },
    {
      // The Drowned Sky level is a self-contained entry: `?level=abyss` (or DROWNED_SKY=1 in dev)
      // serves it from the root path, so it can be opened like a standalone build.
      name: 'drowned-sky-entry',
      configureServer(server) {
        if (process.env.DROWNED_SKY === '1') {
          server.middlewares.use((req, _res, next) => {
            if (req.url === '/' || req.url === '/index.html' || req.url?.startsWith('/?')) {
              req.url = '/drowned-sky.html';
            }
            next();
          });
        }
      },
    },
  ],
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        vines: 'vines.html',
        abyss: 'drowned-sky.html',
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
  },
});

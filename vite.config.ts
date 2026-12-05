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
  ],
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        vines: 'vines.html',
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

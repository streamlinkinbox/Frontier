import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    // The Arena preview proxies the app under *.e2b.app; accept any host so
    // the live preview (and local dev) both work.
    allowedHosts: true,
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});

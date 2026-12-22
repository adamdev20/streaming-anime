import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // Hanya VITE_*: variabel publik lain tidak ikut terbundel ke frontend.
  envPrefix: ['VITE_'],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('/react/') || id.includes('react-dom') || id.includes('scheduler')) {
            return 'vendor-react';
          }
          if (id.includes('@tanstack')) return 'vendor-tanstack';
          return 'vendor';
        },
      },
    },
  },
  server: {
    port: 5173,
    // Dev lokal: /api diteruskan ke Worker `wrangler dev` (npm run dev:worker).
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: false,
      },
    },
  },
});

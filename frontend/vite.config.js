import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Built assets are served by Django from /static/.
// During development, API and media requests are proxied to Django.
export default defineConfig({
  plugins: [react()],
  base: '/static/',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8010',
      '/media': 'http://127.0.0.1:8010',
      '/static': 'http://127.0.0.1:8010',
      '/admin': 'http://127.0.0.1:8010',
    },
  },
});

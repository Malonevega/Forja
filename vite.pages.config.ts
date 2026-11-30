import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

// Build para GitHub Pages (https://<usuario>.github.io/Forja/)
const BASE = '/Forja/';
export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
      manifest: {
        id: BASE,
        name: 'FORJA — Recomposición Corporal',
        short_name: 'FORJA',
        lang: 'es-MX',
        theme_color: '#0A0B0E',
        background_color: '#0A0B0E',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: BASE,
        scope: BASE,
        icons: [
          {src: BASE + 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any'},
          {src: BASE + 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any'},
          {src: BASE + 'pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'},
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
        navigateFallback: BASE + 'index.html',
        runtimeCaching: [
          {urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i, handler: 'CacheFirst', options: {cacheName: 'google-fonts-cache', cacheableResponse: {statuses: [0, 200]}}},
          {urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i, handler: 'CacheFirst', options: {cacheName: 'gstatic-fonts-cache', cacheableResponse: {statuses: [0, 200]}}},
        ],
      },
    }),
  ],
  resolve: {alias: {'@': path.resolve(__dirname, '.')}},
  build: {outDir: 'dist-pages', emptyOutDir: true},
});

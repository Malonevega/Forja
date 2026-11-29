import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {viteSingleFile} from 'vite-plugin-singlefile';
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: {alias: {'virtual:pwa-register': path.resolve(__dirname, 'stubs/pwa-register.ts')}},
  build: {outDir: 'dist-single', emptyOutDir: true},
});

import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  root: 'app',
  base: './',
  publicDir: false,
  build: {
    outDir: '..',
    emptyOutDir: false,
    assetsDir: 'assets',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'app/index.html'),
        teachers: resolve(__dirname, 'app/teachers.html'),
        sources: resolve(__dirname, 'app/sources.html'),
      },
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
  server: {
    fs: {
      allow: ['..'],
    },
  },
});

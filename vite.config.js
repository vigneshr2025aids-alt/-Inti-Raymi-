
import { defineConfig } from 'vite';

export default defineConfig(({ command }) => ({
  base: process.env.VITE_BASE_PATH ??
    (command === 'build' ? '/inti-raymi/' : '/'),

  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false
  },

  server: {
    port: 5173,
    open: false
  }
}));

import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

// Relative base: the build works from any sub-path (GitHub Pages /<repo>/ included).
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    // The dev server of the app asks mc.sinair.net for the data of the БАК import through a proxy (the site allows the
    // published page, not localhost): /sinair/<path> → https://mc.sinair.net/<path>. Not in the build.
    proxy: {
      '/sinair': {
        target: 'https://mc.sinair.net',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/sinair/, ''),
      },
    },
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    // Translated error messages (schematic parsing) need i18n initialised, names — the client's files.
    setupFiles: ['src/lib/i18n.ts', 'scripts/game-data.ts'],
  },
});

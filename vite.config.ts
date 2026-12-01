import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' — сборка работает и в GitHub Pages project-site, и из любой подпапки.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
    // Ассеты Kenney отдаём отдельными файлами: так JS остаётся компактным,
    // а браузер кеширует WebP независимо от кода.
    assetsInlineLimit: 0,
    sourcemap: false,
  },
});

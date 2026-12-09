import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base './' para que el juego funcione desde cualquier carpeta (GitHub Pages, link de prueba, archivo local).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', sourcemap: false, chunkSizeWarningLimit: 1500 },
  test: {
    include: ['pruebas/**/*.test.ts'],
    exclude: ['pruebas/bots/**', 'node_modules/**'],
    testTimeout: 60000,
  },
});

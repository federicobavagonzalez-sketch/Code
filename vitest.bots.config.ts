import { defineConfig } from 'vitest/config';

// Partidas largas de bots (30+ años en muchas semillas). Tarda varios minutos.
export default defineConfig({
  test: {
    include: ['pruebas/bots/**/*.test.ts'],
    testTimeout: 1200000,
    hookTimeout: 1200000,
  },
});

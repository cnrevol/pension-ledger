import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'node',
    setupFiles: ['./src/test/setup.ts'],
    passWithNoTests: true,
    coverage: {
      include: ['src/core/**/*.ts'],
      thresholds: { lines: 90, functions: 90, branches: 85 },
    },
  },
});

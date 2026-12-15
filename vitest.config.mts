import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const src = (path: string) => fileURLToPath(new URL(`./src/${path}`, import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Mirrors the "paths" in tsconfig.json.
    alias: [
      { find: /^@\//, replacement: src('') },
      { find: /^@components$/, replacement: src('components') },
      { find: /^@common$/, replacement: src('components/common') },
      { find: /^@layout$/, replacement: src('components/layout') },
      { find: /^@dashboard$/, replacement: src('components/dashboard') },
      { find: /^@home$/, replacement: src('components/home') },
      { find: /^@constants$/, replacement: src('constants') },
      { find: /^@hooks$/, replacement: src('hooks') },
      { find: /^@providers$/, replacement: src('lib/providers') },
      { find: /^@data$/, replacement: src('data') },
      { find: /^@styles$/, replacement: src('styles') },
    ],
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});

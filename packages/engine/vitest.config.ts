import { defineConfig } from 'vitest/config';

// The engine's tests need nothing but the engine: no build, no bundled poses, no disk.
export default defineConfig({
  test: {
    name: 'engine',
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});

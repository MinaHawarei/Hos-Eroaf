import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

/** Runs the load measurements only; the normal suite never picks these files up. */
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) } },
  test: { include: ['tools/perf/**/*.measure.ts'], environment: 'node', testTimeout: 120000 },
});

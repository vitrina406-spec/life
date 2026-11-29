import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { globals: true, include: ['test/**/*.test.ts'], globalSetup: ['test/global-setup.ts'], pool: 'forks', poolOptions: { forks: { singleFork: true } }, testTimeout: 20000, hookTimeout: 30000 },
  plugins: [swc.vite({ module: { type: 'es6' } })],
});

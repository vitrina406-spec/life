import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Строка (а не объект) отключает поиск tsconfig у esbuild: сборка не зависит от корневого tsconfig.base.json
  esbuild: { tsconfigRaw: '{"compilerOptions":{"jsx":"react-jsx","target":"es2022","useDefineForClassFields":true}}' },
  resolve: {
    alias: {
      '@life/types': path.resolve(__dirname, '../shared/types/src/index.ts'),
      '@life/i18n': path.resolve(__dirname, '../shared/i18n/src/index.ts'),
    },
  },
  server: { port: 5173, host: true, allowedHosts: true, proxy: { '/api': process.env.VITE_API_PROXY ?? 'http://localhost:3001' } },
  build: {
    sourcemap: false, target: 'es2022',
    rollupOptions: { output: { manualChunks: (id: string) => (id.includes('recharts') || id.includes('d3-') ? 'charts' : id.includes('framer-motion') || id.includes('motion-dom') ? 'motion' : undefined) } },
  },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});

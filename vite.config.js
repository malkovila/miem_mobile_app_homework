import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  server: {
    watch: {
      ignored: [
        '**/android/**',
        '**/ios/**',
        '**/deliverables/**',
        '**/artifacts/**',
        '**/test-results/**',
        '**/playwright-report/**',
      ],
    },
  },
  build: { target: 'es2022', sourcemap: true },
});

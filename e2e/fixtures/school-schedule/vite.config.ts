import path from 'node:path';
import { defineConfig } from 'vite';

const root = process.cwd();
const fixture = path.join(root, 'e2e/fixtures/school-schedule');

export default defineConfig({
  root,
  logLevel: 'error',
  publicDir: false,
  base: './',
  cacheDir: path.join(root, 'node_modules/.cache/vite-school-schedule'),
  build: {
    outDir: path.join(root, 'node_modules/.cache/school-schedule-browser'),
    emptyOutDir: false,
    rollupOptions: { input: path.join(fixture, 'index.html') },
  },
  resolve: {
    alias: [
      {
        find: 'src/components/custom-breadcrumbs',
        replacement: path.join(fixture, 'breadcrumbs.tsx'),
      },
      { find: 'next-auth/react', replacement: path.join(fixture, 'session.ts') },
      { find: 'src', replacement: path.join(root, 'src') },
    ],
  },
  define: { 'process.env.NEXT_PUBLIC_API_URL': JSON.stringify('') },
});

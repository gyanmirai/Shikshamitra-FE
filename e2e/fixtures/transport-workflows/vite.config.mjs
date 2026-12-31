import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(root, '../../..');
export default defineConfig({
  root,
  publicDir: path.join(repo, 'public'),
  cacheDir: process.env.TRANSPORT_E2E_CACHE_DIR ?? path.join(repo, '.artifacts/transport-workflows/vite'),
  resolve: { alias: [
    { find: 'next/navigation', replacement: path.join(root, 'navigation.tsx') },
    { find: 'next/dynamic', replacement: path.join(repo, 'e2e/fixtures/hr-setup/dynamic.tsx') },
    { find: 'next/link', replacement: path.join(root, 'navigation.tsx') },
    { find: 'next-auth/react', replacement: path.join(repo, 'e2e/fixtures/student-setup-guide/mock-auth.tsx') },
    { find: 'src/redux/service', replacement: path.join(root, 'mock-service.ts') },
    { find: /^(?:\.\.\/)+service$/, replacement: path.join(root, 'mock-service.ts') },
    { find: 'src/layouts/components/global-academic-search', replacement: path.join(root, 'academic-context.tsx') },
    { find: 'src', replacement: path.join(repo, 'src') },
  ] },
  define: { 'process.env': JSON.stringify({ NEXT_PUBLIC_API_URL: '', BUILD_STATIC_EXPORT: 'false' }) },
  esbuild: { jsx: 'automatic' },
  server: { host: '127.0.0.1', port: 4194, strictPort: true, fs: { allow: [repo] } },
});

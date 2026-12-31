import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

import {
  classOverviewResponse, scopedInsightsResponse, attentionResponse, teachingWeekResponse,
} from '../academic-module-setup/class-overview.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const repo = fileURLToPath(new URL('../../../', import.meta.url));
const navigation = fileURLToPath(new URL('./navigation.tsx', import.meta.url));
const options = { role: 'admin', populated: true };

export default defineConfig({
  root: here,
  publicDir: `${repo}/public`,
  cacheDir: `${repo}/.artifacts/academic-dashboard-balanced/vite`,
  resolve: {
    dedupe: ['react', 'react-dom', '@emotion/react', '@mui/material'],
    alias: [
      { find: 'next/navigation', replacement: navigation },
      { find: 'next/link', replacement: navigation },
      {
        find: 'next-auth/react',
        replacement: fileURLToPath(new URL('../staff-policy-access/auth.ts', import.meta.url)),
      },
      {
        find: 'next/dynamic',
        replacement: fileURLToPath(new URL('./dynamic.tsx', import.meta.url)),
      },
      { find: 'src', replacement: `${repo}/src` },
    ],
  },
  define: {
    'process.env': JSON.stringify({ NEXT_PUBLIC_API_URL: '', BUILD_STATIC_EXPORT: 'false' }),
  },
  oxc: { jsx: { runtime: 'automatic' } },
  server: { host: '127.0.0.1', port: 4641, strictPort: true, fs: { strict: false } },
  plugins: [{
    name: 'synthetic-academic-balanced-api',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const url = new URL(request.url ?? '/', 'http://127.0.0.1');
        if (!url.pathname.startsWith('/api/')) return next();
        const base = '/api/academic/dashboard/insights';
        const reads: Record<string, () => unknown> = {
          [base]: () => scopedInsightsResponse(options, url.searchParams),
          [`${base}/class-overview`]: () => classOverviewResponse(options),
          [`${base}/attention`]: () => attentionResponse(options, url.searchParams),
          [`${base}/teaching-week`]: () => teachingWeekResponse(options, url.searchParams),
        };
        const read = reads[url.pathname];
        response.setHeader('Content-Type', 'application/json');
        if (request.method !== 'GET' || !read) {
          response.statusCode = 404;
          return response.end(JSON.stringify({ title: 'Synthetic endpoint unavailable.' }));
        }
        return response.end(JSON.stringify(read()));
      });
    },
  }],
});

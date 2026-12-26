import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

import { payroll, overview, teamLeave, attendance, type Scenario } from './data';

const here = fileURLToPath(new URL('.', import.meta.url));
const repo = fileURLToPath(new URL('../../../', import.meta.url));
const navigation = fileURLToPath(new URL('../payroll-overview/navigation.tsx', import.meta.url));

export default defineConfig({
  root: here,
  publicDir: `${repo}/public`,
  cacheDir: `${repo}/.artifacts/hr-dashboards/vite`,
  resolve: {
    // Dependencies can be a junction in a worktree, so keep a single React copy.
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
        replacement: fileURLToPath(new URL('../hr-setup/dynamic.tsx', import.meta.url)),
      },
      { find: 'src', replacement: `${repo}/src` },
    ],
  },
  define: {
    'process.env': JSON.stringify({ NEXT_PUBLIC_API_URL: '', BUILD_STATIC_EXPORT: 'false' }),
  },
  oxc: { jsx: { runtime: 'automatic' } },
  server: { host: '127.0.0.1', port: 4617, strictPort: true, fs: { strict: false } },
  plugins: [
    {
      name: 'synthetic-hr-dashboards-api',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const url = new URL(req.url ?? '/', 'http://127.0.0.1');
          if (!url.pathname.startsWith('/api/')) return next();
          const scenario = (/(?:^|; )hrDashboardScenario=([^;]+)/.exec(
            req.headers.cookie ?? ''
          )?.[1] ?? 'school') as Scenario;
          const reads: Record<string, () => unknown> = {
            '/api/hr/dashboard/overview': () => overview(scenario),
            '/api/hr/dashboard/attendance': () =>
              attendance(scenario, url.searchParams.get('date') ?? undefined),
            '/api/payroll/run/overview': () =>
              payroll(scenario, url.searchParams.get('month') ?? '2026-12'),
            '/api/leave-management/team-overview': () => teamLeave(scenario),
          };
          res.setHeader('Content-Type', 'application/json');
          return res.end(JSON.stringify(reads[url.pathname]?.() ?? { items: [], totalCount: 0 }));
        });
      },
    },
  ],
});

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(root, '../../..');

export default defineConfig(({ mode }) => ({
  root,
  resolve: { alias: { src: path.join(repo, 'src') } },
  define: { 'process.env': JSON.stringify({ NEXT_PUBLIC_API_URL: '' }) },
  esbuild: { jsx: 'automatic' },
  server: { host: '127.0.0.1', port: 3957, strictPort: true, fs: { allow: [repo] } },
  plugins:
    mode === 'smoke'
      ? [
          {
            name: 'staff-service-book-smoke',
            configureServer(server) {
              server.middlewares.use((request, response, next) => {
                const url = new URL(request.url, 'http://localhost');
                const rootPath = '/api/employees/synthetic-staff/service-book';
                let body;
                if (url.pathname === '/api/auth/session') body = { accessToken: 'synthetic' };
                else if (url.pathname === rootPath) {
                  body = {
                    employeeName: 'Synthetic Staff',
                    staffCode: 'SB-104',
                    staffStatus: 'Active',
                    lastWorkingDay: '2026-12-02',
                    today: '2026-12-02',
                    hasMore: false,
                    entries: [
                      {
                        id: 'example-exit',
                        type: 8,
                        effectiveDate: '2026-12-02',
                        authority: 'School administrator',
                        summary: 'Synthetic exit decision',
                        recordedAt: '2026-12-02T09:10:00Z',
                        paperReference: 'Paper book p. 10',
                      },
                    ],
                  };
                } else if (url.pathname === `${rootPath}/clearance`) {
                  body = { loanStatus: 'Pending', outstandingLoans: 1, outstandingCustody: null };
                } else if (url.pathname === `${rootPath}/documents`) body = [];
                else return next();
                response.setHeader('Content-Type', 'application/json');
                return response.end(JSON.stringify(body));
              });
            },
          },
        ]
      : [],
}));

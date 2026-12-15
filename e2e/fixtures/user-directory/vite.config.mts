import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const repo = fileURLToPath(new URL('../../../', import.meta.url));
const users = Array.from({ length: 12 }, (_, index) => ({
  id: `qa-${index + 1}`,
  userName: `QA User ${String(index + 1).padStart(2, '0')}`,
  email: `qa-${index + 1}@example.invalid`,
  roleNames:
    index === 11 ? ['Teacher', 'HR Manager', 'Support'] : index === 0 ? [] : ['Admin', 'Support'],
}));
users.push(
  {
    id: 'qa-student',
    userName: 'QA Student',
    email: 'student@example.invalid',
    roleNames: ['sTuDeNt'],
  },
  {
    id: 'qa-parent',
    userName: 'QA Parent',
    email: 'parent@example.invalid',
    roleNames: ['Parent', 'Teacher'],
  }
);
const roles = [
  { id: 'role-teacher', name: 'Teacher', extraProperties: { Color: '#00B8D9' } },
  { id: 'role-parent', name: 'Parent' },
  { id: 'role-support', name: 'Support' },
  { id: 'role-hr', name: 'HR Manager', extraProperties: { color: '#22C55E' } },
  { id: 'role-student', name: 'sTuDeNt' },
  { id: 'role-admin', name: 'Admin', extraProperties: { color: '#FF5630' } },
];
const academicYear = { id: 'fixture-year', name: '2026-2027' };
const boards = ['CBSE', 'State Board'].map((name, index) => ({
  id: `board-${index + 1}`,
  name,
  academicYearId: academicYear.id,
  educationMediums: [],
}));
const manualScopes = new Map<string, { revision: number; scopes: unknown[] }>();

let fail = false;
let empty = false;
export default defineConfig({
  root: here,
  publicDir: `${repo}/public`,
  cacheDir: `${repo}/node_modules/.vite/user-directory`,
  resolve: { alias: { src: `${repo}/src` } },
  optimizeDeps: {
    include: [
      '@mui/icons-material/InfoOutlined',
      '@mui/material/ListSubheader',
      '@mui/material/TextField',
      '@mui/material/utils',
    ],
  },
  define: {
    'process.env': JSON.stringify({
      NEXT_PUBLIC_API_URL: 'http://127.0.0.1:4488',
      BUILD_STATIC_EXPORT: 'false',
    }),
  },
  esbuild: { jsx: 'automatic' },
  server: {
    hmr: false,
    watch: { ignored: ['**/*'] },
    host: '127.0.0.1',
    port: 4488,
    strictPort: true,
    fs: { allow: [repo] },
  },
  plugins: [
    {
      name: 'synthetic-user-directory',
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          const url = new URL(request.url!, 'http://127.0.0.1:4488');
          const send = (data: unknown, status = 200) => {
            response.statusCode = status;
            response.setHeader('Content-Type', 'application/json');
            response.end(JSON.stringify(data));
          };
          if (url.pathname === '/api/auth/session') return send(null);
          if (url.pathname === '/api/identity/users/assignable-roles')
            return send({ items: roles });
          if (url.pathname === '/api/app/academic-year') return send({ items: [academicYear] });
          if (url.pathname === '/api/app/education-board/hierarchy') return send({ items: boards });
          if (url.pathname === '/api/app/user-scope/manual-academic-scope') {
            if (request.method === 'GET') {
              const userId = url.searchParams.get('userId') ?? '';
              const current = manualScopes.get(userId) ?? { revision: 0, scopes: [] };
              return send({
                scopes: current.scopes,
                revision: String(current.revision).padStart(64, '0'),
              });
            }
            if (request.method === 'PUT') {
              let body = '';
              request.on('data', (data) => {
                body += data;
              });
              request.on('end', () => {
                const {
                  userIds: [userId],
                  expectedRevision,
                  scopes,
                } = JSON.parse(body);
                const current = manualScopes.get(userId) ?? { revision: 0, scopes: [] };
                if (expectedRevision !== String(current.revision).padStart(64, '0')) {
                  return send({ error: { code: 'UserScope:ManualAcademicScopeChanged' } }, 409);
                }
                manualScopes.set(userId, { revision: current.revision + 1, scopes });
                return send({});
              });
              return;
            }
          }
          if (url.pathname === '/fixture/reset') {
            manualScopes.clear();
            fail = false;
            empty = false;
            return send({ ok: true });
          }
          if (url.pathname === '/fixture/control') {
            fail = url.searchParams.get('fail') === 'true';
            empty = url.searchParams.get('empty') === 'true';
            return send({ ok: true });
          }
          if (url.pathname === '/api/security/user-directory') {
            if (fail) return send({ error: { message: 'Synthetic user list unavailable' } }, 500);
            const skip = Number(url.searchParams.get('skipCount'));
            const size = Number(url.searchParams.get('maxResultCount'));
            const filter = (url.searchParams.get('filter') || '').toLowerCase();
            const roleId = url.searchParams.get('roleId');
            const selectedRole = roles.find((role) => role.id === roleId)?.name;
            const matches = empty
              ? []
              : users.filter(
                  (user) =>
                    !user.roleNames.some((role) =>
                      ['student', 'parent'].includes(role.toLowerCase())
                    ) &&
                    (!roleId ||
                      (selectedRole !== undefined && user.roleNames.includes(selectedRole))) &&
                    `${user.userName} ${user.email}`.toLowerCase().includes(filter)
                );
            if (url.searchParams.get('sorting')?.includes('desc')) matches.reverse();
            return send({
              items: matches.slice(skip, skip + size),
              totalCount: matches.length,
            });
          }
          return next();
        });
      },
    },
  ],
});

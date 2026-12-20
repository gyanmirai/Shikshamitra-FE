import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
const repo = path.resolve(root, '../../..');
const mocked = [
  'next/navigation',
  'next/link',
  'src/components/toast',
  'src/redux/customQueryAndMutation',
  'src/redux/hr/attendanceApi',
  'src/redux/hr/employeeApi',
  'src/redux/hr/hrOperationalTableApi',
  'src/screens/hr/hooks/useAcademicOrganizationOptions',
  'src/screens/hr/hooks/use-hr-table-export',
];

export default defineConfig({
  root,
  publicDir: path.join(repo, 'public'),
  cacheDir: path.join(repo, 'node_modules/.vite/attendance-register'),
  resolve: {
    alias: [
      ...mocked.map((find) => ({ find, replacement: path.join(root, 'mock.tsx') })),
      { find: 'next-auth/react', replacement: path.join(root, '../staff-policy-access/auth.ts') },
      { find: 'src', replacement: path.join(repo, 'src') },
    ],
  },
  define: {
    'process.env': JSON.stringify({ NEXT_PUBLIC_API_URL: '', BUILD_STATIC_EXPORT: 'false' }),
  },
  esbuild: { jsx: 'automatic' },
  server: { host: '127.0.0.1', port: 5189, strictPort: true, fs: { allow: [repo] } },
});

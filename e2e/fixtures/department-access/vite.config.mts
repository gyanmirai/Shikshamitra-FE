import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const repo = fileURLToPath(new URL('../../../', import.meta.url));
const navigation = fileURLToPath(
  new URL('../academic-permission-navigation/navigation.tsx', import.meta.url)
);

export default defineConfig({
  root: here,
  publicDir: `${repo}/public`,
  cacheDir: `${repo}/node_modules/.vite/department-access`,
  resolve: {
    alias: [
      { find: 'next/navigation', replacement: navigation },
      { find: 'next/link', replacement: navigation },
      { find: 'src', replacement: `${repo}/src` },
    ],
  },
  define: {
    'process.env': JSON.stringify({
      NEXT_PUBLIC_API_URL: 'http://127.0.0.1:4329',
      BUILD_STATIC_EXPORT: 'false',
    }),
  },
  esbuild: { jsx: 'automatic' },
  server: { hmr: false, host: '127.0.0.1', port: 4329, strictPort: true, fs: { allow: [repo] } },
  plugins: [
    {
      name: 'department-denial-preview',
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          if (request.url === '/api/auth/session') {
            response.setHeader('Content-Type', 'application/json');
            return response.end('null');
          }
          if (request.url === '/api/organization-units/tree') {
            response.statusCode = 403;
            response.setHeader('Content-Type', 'application/json');
            return response.end('{}');
          }
          return next();
        });
      },
    },
  ],
});

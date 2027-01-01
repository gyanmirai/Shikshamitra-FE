import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const load = createRequire(import.meta.url);
const { default: config } = load('../../next.config.mjs');

const { unstable_getResponseFromNextConfig: evaluateRoute } =
  load('next/experimental/testing/server');

['', '/school'].forEach((basePath) => {
  ['/', '/login/', '/hr/reports/', '/api/auth/session/', '/api/academic-reports/example/download/'].forEach((path) => {
    test(`browser protections on ${basePath}${path}`, async () => {
      const response = await evaluateRoute({
        url: `https://example.invalid${basePath}${path}`,
        nextConfig: { ...config, basePath },
      });
      const { headers } = response;
      assert.match(headers.get('content-security-policy') ?? '', /(?:^|;\s*)frame-ancestors 'self'(?:;|$)/);
      assert.equal(headers.get('x-frame-options'), 'SAMEORIGIN');
      assert.equal(headers.get('x-content-type-options'), 'nosniff');
      assert.equal(headers.get('referrer-policy'), 'same-origin');
    });
  });
});

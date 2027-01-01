// @vitest-environment node
import { it, vi, expect } from 'vitest';
import { NextRequest } from 'next/server';

import { handlers } from '../../../auth';
import { GET, POST } from './[...nextauth]/route';

vi.mock('../../../auth', () => ({ handlers: { GET: vi.fn(), POST: vi.fn() } }));

it('times only the Auth.js session GET without recreating its response or cookies', async () => {
  const response = Response.json(null, {
    headers: { 'Cache-Control': 'no-store', 'Set-Cookie': 'test=value', 'Server-Timing': 'other;dur=1' },
  });
  vi.mocked(handlers.GET).mockResolvedValueOnce(response);
  const request = new NextRequest('https://example.test/api/auth/session');
  expect(await GET(request)).toBe(response);
  expect(handlers.GET).toHaveBeenCalledWith(request);
  expect(response.headers.get('Server-Timing')).toMatch(/^other;dur=1, authjs;dur=\d+\.\d$/);
  expect(response.headers.get('Set-Cookie')).toBe('test=value');
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect(await response.json()).toBeNull();

  vi.mocked(handlers.GET).mockResolvedValueOnce(Response.json({}));
  const providers = await GET(new NextRequest('https://example.test/api/auth/providers'));
  expect(providers.headers.has('Server-Timing')).toBe(false);
  expect(POST).toBe(handlers.POST);
});

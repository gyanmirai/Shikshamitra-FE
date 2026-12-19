import { it, vi, expect, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

import PublicEmployeeApplicationScreen from './index';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it.each([
  ['outage', () => Promise.resolve(new Response('Unavailable', { status: 503 }))],
  ['network failure', () => Promise.reject(new Error('Sensitive URL'))],
  ['invalid response', () => Promise.resolve(Response.json({}))],
] as const)('allows retry after %s without exposing technical details', async (_, fail) => {
  const request = vi
    .fn()
    .mockImplementationOnce(fail)
    .mockResolvedValueOnce(Response.json({ canSubmit: false, isSubmitted: true }));
  vi.stubGlobal('fetch', request);
  render(<PublicEmployeeApplicationScreen token="synthetic" />);
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Could not load your application'
  );
  expect(screen.queryByText(/Sensitive URL/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('Application submitted')).toBeTruthy();
  expect(request).toHaveBeenCalledTimes(2);
  expect(request.mock.calls[1]).toEqual(request.mock.calls[0]);
});

it.each([
  [400, { errorCode: 'HR:Employee:010402' }],
  [403, { error: { code: 'HR:Employee:010402' } }],
] as const)(
  'shows a terminal message for an invalid application token (HTTP %i)',
  async (status, body) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body, { status })));
    render(<PublicEmployeeApplicationScreen token="invalid" />);
    expect((await screen.findByRole('alert')).textContent).toContain('link is invalid');
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  }
);

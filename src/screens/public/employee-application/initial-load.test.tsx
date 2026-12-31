import { it, vi, expect, afterEach } from 'vitest';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react';

import PublicEmployeeApplicationScreen, { EmployeeInvitation } from './index';

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

it('rejects malformed or duplicate fragments without a request', async () => {
  window.history.replaceState(null, '', '/employee-application#token=bad&token=other');
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  render(<EmployeeInvitation />);
  expect(await screen.findByRole('alert')).toHaveTextContent(/invalid/i);
  expect(request).not.toHaveBeenCalled();
});

it('focuses the first invalid field and offers keyboard step navigation', async () => {
  const token = 'a'.repeat(43);
  window.history.replaceState(null, '', `/employee-application#token=${token}`);
  const request = vi.fn().mockResolvedValue(Response.json({ canSubmit: true }));
  vi.stubGlobal('fetch', request);
  render(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <EmployeeInvitation />
    </LocalizationProvider>
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
  expect(await screen.findByText('First name is required.')).toBeTruthy();
  await waitFor(() =>
    expect(document.activeElement).toHaveAttribute('name', 'personalInfo.firstName')
  );
  expect(screen.getByRole('button', { name: /Personal Information/i })).toHaveAttribute(
    'aria-current',
    'step'
  );
  expect(request.mock.calls[0][1].headers['X-Employee-Application-Token']).toBe(token);
});

it('keeps the invitation out of request URLs, cookies and referrers', async () => {
  const request = vi.fn().mockResolvedValue(Response.json({ canSubmit: false, isSubmitted: true }));
  vi.stubGlobal('fetch', request);
  render(<PublicEmployeeApplicationScreen token="synthetic-secret" />);
  expect(await screen.findByText('Application submitted')).toBeTruthy();
  const [url, init] = request.mock.calls[0];
  expect(url).toMatch(/\/api\/public\/employee-applications$/);
  expect(init).toMatchObject({
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    headers: { 'X-Employee-Application-Token': 'synthetic-secret' },
  });
});

it('explains a temporary limit without displaying the server response or retrying automatically', async () => {
  const request = vi
    .fn()
    .mockResolvedValue(Response.json({ detail: 'synthetic-secret' }, { status: 429 }));
  vi.stubGlobal('fetch', request);
  render(<PublicEmployeeApplicationScreen token="synthetic-secret" />);
  expect(await screen.findByRole('alert')).toHaveTextContent(/wait a minute/i);
  expect(screen.queryByText(/synthetic-secret/)).toBeNull();
  expect(request).toHaveBeenCalledTimes(1);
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

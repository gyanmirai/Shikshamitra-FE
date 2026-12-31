import { it, vi, expect, describe, afterEach, beforeEach } from 'vitest';

import './auth';

const { config } = vi.hoisted(() => ({ config: { current: undefined as any } }));
vi.mock('next-auth', () => ({
  CredentialsSignin: class extends Error {
    code = 'credentials';
  },
  default: (value: unknown) => {
    config.current = value;
    return {};
  },
}));
vi.mock('next-auth/providers/credentials', () => ({ default: (value: unknown) => value }));
vi.mock('./auth-token', () => ({ refreshAccessToken: vi.fn() }));

describe('credential response classification', () => {
  beforeEach(() => {
    vi.stubEnv('CLIENT_SECRET', 'synthetic-server-secret');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it.each([
    [400, { error: 'invalid_grant', errorCode: 'TENANT_NOT_FOUND' }, 'invalid_school_code'],
    [400, { error: 'invalid_grant', errorCode: 'TENANT_INACTIVE' }, 'tenant-inactive'],
    [400, { error: 'invalid_grant' }, 'invalid_credentials'],
    [400, { error: 'invalid_grant', error_description: 'PASSWORD_CHANGE_REQUIRED' }, 'password_change_required'],
    [503, { error: 'invalid_grant' }, 'authentication_unavailable'],
  ])('maps status %s and response %j to %s', async (status, payload, code) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify(payload), { status }))
    );
    await expect(
      config.current.providers[0].authorize({
        email: 'teacher',
        password: 'test',
        organizationName: 'SCHOOL',
      })
    ).rejects.toMatchObject({ code });
  });

  it('classifies transport failure without blaming the credentials', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await expect(
      config.current.providers[0].authorize({
        email: 'teacher',
        password: 'test',
        organizationName: 'SCHOOL',
      })
    ).rejects.toMatchObject({ code: 'authentication_unavailable' });
  });

  it('uses the server-only configured secret for the token exchange', async () => {
    const fetchToken = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchToken);
    await config.current.providers[0].authorize({
      email: 'teacher',
      password: 'test',
      organizationName: 'SCHOOL',
    });
    expect(fetchToken.mock.calls[0][1].body.get('client_secret')).toBe('synthetic-server-secret');
  });

  it('does not attempt authentication without a server-only client secret', async () => {
    vi.stubEnv('CLIENT_SECRET', '');
    const fetchToken = vi.fn();
    vi.stubGlobal('fetch', fetchToken);
    await expect(config.current.providers[0].authorize({
      email: 'teacher', password: 'test', organizationName: 'SCHOOL',
    })).rejects.toMatchObject({ code: 'authentication_unavailable' });
    expect(fetchToken).not.toHaveBeenCalled();
  });
});

describe('client session', () => {
  it('excludes the refresh token while preserving access-token and session state', async () => {
    const session = await config.current.callbacks.session({
      session: {},
      token: { user: { id: 'synthetic-user' }, accessToken: 'access', refreshToken: 'refresh', tokenType: 'Bearer' },
    });
    expect(session).toMatchObject({ user: { id: 'synthetic-user' }, accessToken: 'access', tokenType: 'Bearer' });
    expect(session).not.toHaveProperty('refreshToken');
  });
});

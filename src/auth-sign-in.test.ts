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
    vi.stubEnv('OPENIDDICT_CLIENT_SECRET', undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('keeps renewal credentials out of the session returned to the browser', async () => {
    const { jwt, session } = config.current.callbacks;
    const user = {
      id: 'staff',
      organizationName: 'school',
      accessToken: 'access',
      refreshToken: 'private-renewal',
      idToken: 'private-identity',
    };
    const token = await jwt({ token: {}, user });
    expect(token.refreshToken).toBe(user.refreshToken);
    const result = await session({ session: {}, token });
    expect(result.accessToken).toBe(user.accessToken);
    expect(result.user.organizationName).toBe(user.organizationName);
    expect(JSON.stringify(result)).not.toContain('private-');
  });

  it('does not forward credentials when the server secret is missing', async () => {
    vi.stubEnv('OPENIDDICT_CLIENT_SECRET', '');
    const request = vi.fn();
    vi.stubGlobal('fetch', request);
    await expect(
      config.current.providers[0].authorize({
        email: 'teacher',
        password: 'test',
        organizationName: 'SCHOOL',
      })
    ).rejects.toMatchObject({ code: 'authentication_unavailable' });
    expect(request).not.toHaveBeenCalled();
  });

  it.each([
    [400, { error: 'invalid_grant', errorCode: 'TENANT_NOT_FOUND' }, 'invalid_school_code'],
    [400, { error: 'invalid_grant', errorCode: 'TENANT_INACTIVE' }, 'tenant-inactive'],
    [400, { error: 'invalid_grant', error_description: 'RequiresTwoFactor' }, 'verification_required'],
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

  it.each([
    ['authenticator', '000012', 'Invalid authenticator code!'],
    ['recovery', 'recovery-test', 'Invalid recovery code!'],
  ])('sends only the selected %s factor and reports rejected codes', async (method, code, description) => {
    const request = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: 'invalid_grant', error_description: description }), { status: 400 })
    );
    vi.stubGlobal('fetch', request);
    await expect(
      config.current.providers[0].authorize({
        email: 'teacher',
        password: 'test',
        organizationName: 'SCHOOL',
        verificationMethod: method,
        verificationCode: code,
      })
    ).rejects.toMatchObject({ code: 'invalid_verification' });
    const { body, headers } = request.mock.calls[0][1];
    expect(headers.__tenant).toBe('SCHOOL');
    expect(body.get('TwoFactorProvider')).toBe(method === 'authenticator' ? 'Authenticator' : null);
    expect(body.get('TwoFactorCode')).toBe(method === 'authenticator' ? code : null);
    expect(body.get('RecoveryCode')).toBe(method === 'recovery' ? code : null);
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

  it.each([undefined, 'preferred-fixture'])('selects the server secret for sign-in with OpenIddict set to %s', async (configured) => {
    vi.stubEnv('OPENIDDICT_CLIENT_SECRET', configured);
    const fetchToken = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchToken);
    await config.current.providers[0].authorize({
      email: 'teacher',
      password: 'test',
      organizationName: 'SCHOOL',
    });
    expect(fetchToken.mock.calls[0][1].body.get('client_secret')).toBe(configured ?? 'synthetic-server-secret');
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

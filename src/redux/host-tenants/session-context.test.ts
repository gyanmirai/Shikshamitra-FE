import { it, expect, describe } from 'vitest';

import { isHostSessionContext } from './session-context';

const caps = {
  canViewTenants: true,
  canCreateTenants: true,
  canUpdateTenants: true,
  canManageTenantStatus: true,
};
describe('verified account context', () => {
  it('accepts a host context only without a tenant ID', () => {
    expect(isHostSessionContext({ accountMode: 'host', tenantId: null, ...caps })).toBe(true);
    expect(isHostSessionContext({ accountMode: 'host', tenantId: 'school-id', ...caps })).toBe(
      false
    );
  });
  it('does not infer host access from role names or malformed capabilities', () => {
    const host = { accountMode: 'host', tenantId: null, ...caps };
    expect(isHostSessionContext({ ...host, canRecoverHostAccounts: true })).toBe(true);
    expect(isHostSessionContext({ ...host, canRecoverHostAccounts: 'true' })).toBe(false);
    const school = { ...caps, accountMode: 'tenant', tenantId: 'school', setupCompleted: true };
    expect(isHostSessionContext({ ...school, canManageSchoolDiagnostics: true })).toBe(true);
    expect(isHostSessionContext({ ...host, canRequestSchoolDiagnostics: true })).toBe(true);
    expect(isHostSessionContext({ ...host, canManageSchoolDiagnostics: true })).toBe(false);
    expect(isHostSessionContext({ ...school, canRequestSchoolDiagnostics: true })).toBe(false);
    expect(isHostSessionContext({ ...school, canManageSchoolDiagnostics: 'true' })).toBe(false);
    expect(isHostSessionContext({ ...school, canRecoverHostAccounts: true })).toBe(false);
    expect(isHostSessionContext({ ...school, canRecoverHostAccounts: false })).toBe(true);
    expect(isHostSessionContext({ role: 'super-admin', tenantId: null })).toBe(false);
    expect(
      isHostSessionContext({ accountMode: 'host', tenantId: null, ...caps, canViewTenants: 'true' })
    ).toBe(false);
    expect(isHostSessionContext({ accountMode: 'tenant', tenantId: null, ...caps })).toBe(false);
  });
});

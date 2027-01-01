import type { HostSessionContext } from './types';

export function isHostSessionContext(value: unknown): value is HostSessionContext {
  if (!value || typeof value !== 'object') return false;
  const context = value as Record<string, unknown>;
  return (
    (context.accountMode === 'host' || typeof context.setupCompleted === 'boolean') &&
    (context.canManageSetup === undefined || typeof context.canManageSetup === 'boolean') &&
    (context.canRequestSchoolDiagnostics === undefined ||
      context.canRequestSchoolDiagnostics === false ||
      (context.accountMode === 'host' && context.canRequestSchoolDiagnostics === true)) &&
    (context.canManageSchoolDiagnostics === undefined ||
      context.canManageSchoolDiagnostics === false ||
      (context.accountMode === 'tenant' && context.canManageSchoolDiagnostics === true)) &&
    (context.canRecoverHostAccounts === undefined ||
      context.canRecoverHostAccounts === false ||
      (context.accountMode === 'host' && context.canRecoverHostAccounts === true)) &&
    ((context.accountMode === 'host' && context.tenantId === null) ||
      (context.accountMode === 'tenant' && typeof context.tenantId === 'string')) &&
    ['canViewTenants', 'canCreateTenants', 'canUpdateTenants', 'canManageTenantStatus'].every(
      (key) => typeof context[key] === 'boolean'
    )
  );
}

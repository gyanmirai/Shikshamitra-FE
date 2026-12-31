import type { RootState } from 'src/redux/store';

import { useCallback } from 'react';
import { useSelector } from 'react-redux';
import { employeeApi } from 'src/redux/hr/employeeApi';
import { hrPermissions } from 'src/constants/hr-menus';
import { esiPolicyApi } from 'src/redux/hr/esi-policy-api';
import { hasGrantedPermission } from 'src/utils/permissions';
import { salaryTemplateApi } from 'src/redux/hr/salary-template-api';
import { compensationRevisionApi } from 'src/redux/hr/compensation-revision-api';

const prefetchOptions = { ifOlderThan: 30 };

export function useSalaryEditorPrefetch(employeeId: string) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canManage = hasGrantedPermission(
    permissions,
    hrPermissions.payroll.compensationRevisionActions.manage
  );
  const canActivate = hasGrantedPermission(permissions, `${hrPermissions.employee.list}.Edit`);
  const prefetchEmployee = employeeApi.usePrefetch('getEmployeeById', prefetchOptions);
  const prefetchTemplates = salaryTemplateApi.usePrefetch(
    'getActiveSalaryTemplates',
    prefetchOptions
  );
  const prefetchEsiOptions = esiPolicyApi.usePrefetch('getEsiPolicyOptions', prefetchOptions);
  const prefetchRevisions = compensationRevisionApi.usePrefetch(
    'getCompensationRevisions',
    prefetchOptions
  );
  const prefetchReadiness = compensationRevisionApi.usePrefetch(
    'getEmployeeActivationReadiness',
    prefetchOptions
  );

  return useCallback(() => {
    if (!employeeId || !canManage) return;
    prefetchEmployee(employeeId);
    prefetchTemplates(undefined);
    prefetchEsiOptions(undefined);
    prefetchRevisions(employeeId);
    if (canActivate) prefetchReadiness(employeeId);
  }, [
    employeeId,
    canManage,
    canActivate,
    prefetchEmployee,
    prefetchTemplates,
    prefetchEsiOptions,
    prefetchRevisions,
    prefetchReadiness,
  ]);
}

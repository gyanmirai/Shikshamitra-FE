import type {
  HrPolicyType,
  PayrollPolicy,
  AttendancePolicy,
  WorkCalendarPolicy,
} from 'src/redux/hr/hr-policy-api';

import { useState, useCallback } from 'react';
import {
  useGetPolicyAuditSummaryQuery,
  useGetHrEntityAuditEventsQuery,
} from 'src/redux/hr/hr-policy-api';

import type { AuditTarget } from '../types/hr-policy-workspace.types';

export function usePolicyAudit() {
  const [auditTarget, setAuditTarget] = useState<AuditTarget>(null);
  const policyAuditTarget =
    auditTarget?.policyType && auditTarget.policyId
      ? { policyType: auditTarget.policyType, id: auditTarget.policyId }
      : null;
  const { currentData: auditSummary, isFetching: auditLoading } = useGetPolicyAuditSummaryQuery(
    policyAuditTarget || { policyType: 'work_calendar', id: '' },
    { skip: !policyAuditTarget }
  );
  const { currentData: auditEvents, isFetching: auditEventsLoading } =
    useGetHrEntityAuditEventsQuery(
      auditTarget
        ? { entityType: auditTarget.entityType, entityId: auditTarget.entityId, maxResultCount: 50 }
        : { entityType: 'work_calendar_policy', entityId: '' },
      { skip: !auditTarget }
    );
  const openPolicyAudit = useCallback(
    (policyType: HrPolicyType, item: WorkCalendarPolicy | PayrollPolicy | AttendancePolicy) => {
      const entityType =
        policyType === 'work_calendar'
          ? 'work_calendar_policy'
          : policyType === 'payroll'
            ? 'payroll_policy'
            : 'attendance_policy';
      setAuditTarget({
        entityType,
        entityId: item.id,
        title: item.name,
        policyType,
        policyId: item.id,
      });
    },
    []
  );

  const openEntityAudit = useCallback((entityType: string, entityId: string, title: string) => {
    setAuditTarget({ entityType, entityId, title });
  }, []);
  return {
    auditTarget,
    setAuditTarget,
    auditSummary,
    auditEvents,
    auditLoading: auditLoading || auditEventsLoading,
    openPolicyAudit,
    openEntityAudit,
  };
}

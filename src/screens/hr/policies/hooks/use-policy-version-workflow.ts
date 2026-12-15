import type { RootState } from 'src/redux/store';
import type {
  HrPolicyType,
  PayrollPolicy,
  HrPolicyVersion,
  AttendancePolicy,
  WorkCalendarPolicy,
} from 'src/redux/hr/hr-policy-api';

import { useDispatch } from 'react-redux';
import { leaveApi } from 'src/redux/hr/leaveApi';
import { employeeType } from 'src/redux/tagTypes';
import { hrPermissions } from 'src/constants/hr-menus';
import { useState, useEffect, useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { hrLeavePolicyPermissions } from 'src/constants/hr-policy-permissions';
import {
  useGetPolicyVersionsQuery,
  useComparePolicyVersionsQuery,
  useGetPolicyRestorePreviewQuery,
  useRestorePolicyVersionDraftMutation,
} from 'src/redux/hr/hr-policy-api';

import { getErrorMessage } from '../hr-policy-workspace-utils';

import type {
  VersionTarget,
  RunPolicyOperation,
  RestoreVersionState,
} from '../types/hr-policy-workspace.types';

type Props = {
  academicYearId?: string;
  permissions: RootState['auth']['permissions'];
  openCalendarDrawer: (policy: WorkCalendarPolicy) => void;
  openPayrollDrawer: (policy: PayrollPolicy) => void;
  openAttendanceDrawer: (policy: AttendancePolicy) => void;
  runPolicyOperation: RunPolicyOperation;
};

export function usePolicyVersionWorkflow({
  academicYearId,
  permissions,
  openCalendarDrawer,
  openPayrollDrawer,
  openAttendanceDrawer,
  runPolicyOperation,
}: Props) {
  const dispatch = useDispatch();
  const [versionTarget, setVersionTarget] = useState<VersionTarget>(null);
  const [compareVersionIds, setCompareVersionIds] = useState({ from: '', to: '' });
  const [versionFilters, setVersionFilters] = useState({ search: '', action: 'all' });
  const [versionPage, setVersionPage] = useState({ number: 1, size: 10 });
  useEffect(() => {
    setVersionPage((current) => ({ ...current, number: 1 }));
  }, [versionTarget?.policyId, versionFilters.search, versionFilters.action]);
  const [restoreVersion, setRestoreVersion] = useState<RestoreVersionState>(null);
  useEffect(() => {
    setVersionTarget(null);
    setRestoreVersion(null);
    setCompareVersionIds({ from: '', to: '' });
  }, [academicYearId]);
  const [restorePolicyVersionDraft, restoreVersionState] = useRestorePolicyVersionDraftMutation();

  const canViewVersions = hasGrantedPermission(
    permissions,
    versionTarget?.policyType === 'leave'
      ? hrLeavePolicyPermissions.view
      : hrPermissions.policyActions.view
  );
  const leafVersionQuery = useGetPolicyVersionsQuery(
    versionTarget
      ? {
          policyType: versionTarget.policyType,
          policyId: versionTarget.policyId,
          maxResultCount: versionPage.size,
          skipCount: (versionPage.number - 1) * versionPage.size,
          search: versionFilters.search,
          action: versionFilters.action,
        }
      : { policyType: 'work_calendar', policyId: '' },
    { skip: !versionTarget || !canViewVersions }
  );
  const {
    currentData: tableVersionHistory,
    isFetching: tableVersionLoading,
    tableProps: tableVersionProps,
    error: tableVersionError,
  } = useHrTableQuery(
    {
      table: 'hr-policy-versions',
      query: {
        policyType: versionTarget?.policyType,
        policyId: versionTarget?.policyId,
        search: versionFilters.search,
        action: versionFilters.action,
      },
      page: versionPage.number - 1,
      size: versionPage.size,
      resetPage: () => setVersionPage((current) => ({ ...current, number: 1 })),
      skip: !versionTarget || !canViewVersions || versionTarget.policyType === 'leave',
    },
    leafVersionQuery
  );
  const versionHistoryError =
    leafVersionQuery.error ||
    (versionTarget?.policyType === 'leave' ? undefined : tableVersionError);
  const versionAccessUnavailable = !canViewVersions || Boolean(versionHistoryError);
  const versionHistory = versionAccessUnavailable
    ? undefined
    : versionTarget?.policyType === 'leave'
      ? leafVersionQuery.currentData
      : tableVersionHistory;
  const versionHistoryLoading =
    versionTarget?.policyType === 'leave' ? leafVersionQuery.isFetching : tableVersionLoading;
  const versionTableProps = versionTarget?.policyType === 'leave' ? {} : tableVersionProps;
  const {
    currentData: cachedVersionCompare,
    isFetching: versionCompareLoading,
    error: versionCompareError,
  } = useComparePolicyVersionsQuery(
    versionTarget && compareVersionIds.from && compareVersionIds.to
      ? {
          policyType: versionTarget.policyType,
          policyId: versionTarget.policyId,
          fromVersionId: compareVersionIds.from,
          toVersionId: compareVersionIds.to,
        }
      : { policyType: 'work_calendar', policyId: '', fromVersionId: '', toVersionId: '' },
    { skip: !versionTarget || !canViewVersions || !compareVersionIds.from || !compareVersionIds.to }
  );
  const versionCompare =
    versionAccessUnavailable || versionCompareError ? undefined : cachedVersionCompare;
  const {
    currentData: cachedRestorePreview,
    isFetching: restorePreviewLoading,
    error: restorePreviewError,
  } = useGetPolicyRestorePreviewQuery(
    versionTarget && restoreVersion
      ? {
          policyType: versionTarget.policyType,
          policyId: versionTarget.policyId,
          versionId: restoreVersion.version.id,
        }
      : { policyType: 'work_calendar', policyId: '', versionId: '' },
    { skip: !versionTarget || !canViewVersions || !restoreVersion }
  );
  const restorePreview =
    versionAccessUnavailable || versionCompareError || restorePreviewError
      ? undefined
      : cachedRestorePreview;
  useEffect(() => {
    if (versionAccessUnavailable || versionCompareError || restorePreviewError) {
      setRestoreVersion(null);
      setCompareVersionIds({ from: '', to: '' });
    }
  }, [versionAccessUnavailable, versionCompareError, restorePreviewError]);

  const canRestoreVersion =
    !versionAccessUnavailable &&
    !versionCompareError &&
    !restorePreviewError &&
    (versionTarget?.policyType === 'leave'
      ? hasGrantedPermission(permissions, hrLeavePolicyPermissions.create)
      : hasGrantedPermission(permissions, hrPermissions.policyActions.clone));
  // --- Auto-seed version compare on first load ------------------------------
  useEffect(() => {
    const versions = versionHistory?.items || [];
    if (!versionTarget || compareVersionIds.from || compareVersionIds.to || versions.length < 2) {
      return;
    }
    const latest = versions[0];
    const previous = versions[1];
    if (latest?.id && previous?.id) {
      setCompareVersionIds({ from: previous.id, to: latest.id });
    }
  }, [compareVersionIds.from, compareVersionIds.to, versionHistory?.items, versionTarget]);

  const openVersionHistory = useCallback(
    (policyType: HrPolicyType, item: { id: string; name: string }) => {
      setVersionTarget({ policyType, policyId: item.id, policyName: item.name });
      setCompareVersionIds({ from: '', to: '' });
    },
    []
  );

  const restoreVersionAsDraft = useCallback(
    async (version: HrPolicyVersion) => {
      if (!versionTarget || !canRestoreVersion) return;
      if (!restoreVersion?.reason.trim()) {
        shikshaMitraToast.error({ message: 'Enter a restore reason before creating the draft.' });
        return;
      }
      await runPolicyOperation(
        {
          key: 'restore-version',
          title: 'Restoring version',
          message: 'Creating a new draft from the selected policy version...',
        },
        async () => {
          try {
            const restored = await restorePolicyVersionDraft({
              policyType: versionTarget.policyType,
              policyId: versionTarget.policyId,
              versionId: version.id,
              name: restoreVersion.name.trim(),
              changeReason: restoreVersion.reason.trim(),
            }).unwrap();
            shikshaMitraToast.success({ message: 'Version restored as a new draft' });
            setVersionTarget(null);
            setRestoreVersion(null);
            if (versionTarget.policyType === 'leave') {
              dispatch(leaveApi.util.invalidateTags([employeeType.employeeLeavePolicy]));
            } else if (versionTarget.policyType === 'work_calendar') {
              openCalendarDrawer(restored as WorkCalendarPolicy);
            } else if (versionTarget.policyType === 'payroll') {
              openPayrollDrawer(restored as PayrollPolicy);
            } else {
              openAttendanceDrawer(restored as AttendancePolicy);
            }
          } catch (error) {
            shikshaMitraToast.error({
              message: getErrorMessage(error, 'Could not restore policy version.'),
            });
          }
        }
      );
    },
    [
      canRestoreVersion,
      dispatch,
      runPolicyOperation,
      openAttendanceDrawer,
      openCalendarDrawer,
      openPayrollDrawer,
      restoreVersion,
      restorePolicyVersionDraft,
      versionTarget,
    ]
  );
  return {
    versionTarget,
    setVersionTarget,
    versionHistory,
    versionPage,
    setVersionPage,
    versionCompare,
    compareVersionIds,
    setCompareVersionIds,
    versionFilters,
    setVersionFilters,
    restoreVersion,
    setRestoreVersion,
    restorePreview,
    restorePreviewLoading,
    restoreVersionState,
    versionHistoryLoading,
    versionHistoryError,
    versionAccessUnavailable,
    restorePreviewError,
    versionCompareError,
    versionCompareLoading,
    versionTableProps,
    canRestoreVersion,
    openVersionHistory,
    restoreVersionAsDraft,
  };
}

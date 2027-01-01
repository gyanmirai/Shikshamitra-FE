'use client';

import type { RootState } from 'src/redux/store';

import { Add } from '@mui/icons-material';
import { useSelector, useDispatch } from 'react-redux';
import { hrPermissions } from 'src/constants/hr-menus';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { useRef, useMemo, useState, useCallback } from 'react';
import { formatHrAuditDateTime } from 'src/utils/hr-audit-format';
import CustomizableTable from 'src/screens/hr/components/hr-table';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Card, Stack, Button, Drawer, Divider } from '@mui/material';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { hrLeavePolicyPermissions } from 'src/constants/hr-policy-permissions';
import {
  useGetLeavePoliciesQuery,
  useDeleteLeavePolicyMutation,
  useUnarchiveLeavePolicyMutation,
  useSetDefaultLeavePolicyMutation,
} from 'src/redux/hr/leaveApi';

import { DrawerHeader } from './HRPolicySharedUI';
import { LeavePolicyForm } from './LeavePolicyForm';
import { policyImpactRequest } from '../leave-impact.types';
import { getErrorMessage } from '../hr-policy-workspace-utils';
import { buildLeavePolicyColumns } from './leave-policy-columns';
import { POLICY_PAGE_SIZE } from '../hr-policy-workspace.constants';
import { LeavePolicyDetailsDrawer } from './LeavePolicyDetailsDrawer';
import { getLeavePolicyTitle } from '../leave-policy-workspace-utils';
import { LeaveYearEndSettlementsPanel } from './LeaveYearEndSettlementsPanel';
import { useLeavePolicyImpactReview } from '../hooks/useLeavePolicyImpactReview';

import type { ILeavePolicy } from '../leave-policy-types';

export function LeavePoliciesPanel({ onHistory }: { onHistory?: (policy: ILeavePolicy) => void }) {
  const dispatch = useDispatch();
  const formCloseState = useRef({ dirty: false, busy: false });
  const [discardOpen, setDiscardOpen] = useState(false);
  const [formBusy, setFormBusy] = useState(false);
  const updateCloseState = useCallback((state: { dirty: boolean; busy: boolean }) => {
    formCloseState.current = state;
    setFormBusy(state.busy);
  }, []);
  const { currentYear, academicYearReady } = useSelector((state: RootState) => state.globalState);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canCreate = hasGrantedPermission(permissions, hrLeavePolicyPermissions.create);
  const canEdit = hasGrantedPermission(permissions, hrLeavePolicyPermissions.edit);
  const canArchive = hasGrantedPermission(permissions, hrLeavePolicyPermissions.archive);
  const canSetDefault = hasGrantedPermission(permissions, hrLeavePolicyPermissions.setDefault);
  const [viewPolicy, setViewPolicy] = useState<ILeavePolicy | null>(null);
  const [editData, setEditData] = useState<ILeavePolicy | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const impactReview = useLeavePolicyImpactReview(currentYear?.id);
  const [archiveView, setArchiveView] = useState<'current' | 'archived'>('current');
  const [tableQuery, setTableQuery] = useState({ page: 1, pageSize: POLICY_PAGE_SIZE, search: '' });

  const exportTable = useHrTableExport('hr-policy-leave', {
    academicYearId: currentYear?.id,
    search: tableQuery.search,
    archivedOnly: archiveView === 'archived',
  });
  const {
    currentData: leavePolicyData,
    isFetching: isLoading,
    refetch,
    error,
    tableProps: operationalTableProps,
  } = useHrTableQuery(
    {
      table: 'hr-policy-leave',
      query: {
        academicYearId: currentYear?.id,
        search: tableQuery.search,
        archivedOnly: archiveView === 'archived',
      },
      page: tableQuery.page - 1,
      size: tableQuery.pageSize,
      resetPage: () => setTableQuery((current) => ({ ...current, page: 1 })),
      skip: !currentYear?.id,
    },
    useGetLeavePoliciesQuery(
      {
        academicYearId: currentYear?.id,
        page: tableQuery.page,
        pageSize: tableQuery.pageSize,
        search: tableQuery.search || undefined,
        archivedOnly: archiveView === 'archived',
      },
      { skip: !currentYear?.id }
    )
  );
  const [archiveLeavePolicy] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteLeavePolicyMutation,
  });

  const [setDefaultLeavePolicy, defaultState] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSetDefaultLeavePolicyMutation,
  });

  const [unarchiveLeavePolicy, unarchiveState] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUnarchiveLeavePolicyMutation,
  });

  const tableData = (leavePolicyData?.items || []) as ILeavePolicy[];

  const openCreateDrawer = () => {
    if (!canCreate) return;
    setEditData(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = useCallback(
    (policy: ILeavePolicy) => {
      if (!canEdit) return;
      setEditData(policy);
      setDrawerOpen(true);
    },
    [canEdit]
  );

  const openDuplicateDrawer = useCallback(
    (policy: ILeavePolicy) => {
      if (!canCreate) return;
      setEditData({
        ...policy,
        id: undefined,
        policyTitle: `Copy of ${policy.policyTitle || policy.title || ''}`.trim(),
        title: `Copy of ${policy.policyTitle || policy.title || ''}`.trim(),
        isDefault: false,
      });
      setDrawerOpen(true);
    },
    [canCreate]
  );

  const closeDrawer = (_e?: unknown, isSubmit?: boolean) => {
    if (!isSubmit && formCloseState.current.busy) return;
    if (!isSubmit && formCloseState.current.dirty) {
      setDiscardOpen(true);
      return;
    }
    formCloseState.current = { dirty: false, busy: false };
    dispatch(setIsChanges(false));
    setDrawerOpen(false);
    setEditData(null);
    if (isSubmit) {
      refetch();
    }
  };

  const previewArchive = useCallback(
    async (policy: ILeavePolicy) => {
      if (!canArchive || !currentYear?.id) return;
      if (policy.isDefault) {
        shikshaMitraToast.error({
          message: 'Choose another default before archiving',
        });
        return;
      }
      const approval = await impactReview.requestReview(
        policyImpactRequest(policy, 'archive', currentYear)
      );
      if (!approval) return;
      try {
        await archiveLeavePolicy({ id: policy.id, ...approval }).unwrap();
        shikshaMitraToast.success({
          message: `${getLeavePolicyTitle(policy)} archived successfully`,
        });
        refetch();
      } catch (failure) {
        shikshaMitraToast.error({
          message: getErrorMessage(failure, 'Could not archive leave policy.'),
        });
      }
    },
    [canArchive, currentYear, impactReview, archiveLeavePolicy, refetch]
  );

  const confirmSetDefault = useCallback(
    async (policy: ILeavePolicy) => {
      if (!canSetDefault || !policy.id || policy.isDefault || !currentYear?.id) {
        return;
      }

      try {
        const approval = await impactReview.requestReview(
          policyImpactRequest(policy, 'set-default', currentYear)
        );
        if (!approval) return;
        await setDefaultLeavePolicy({ id: policy.id, ...approval }).unwrap();
        shikshaMitraToast.success({
          message: `${getLeavePolicyTitle(policy)} is now the default leave policy`,
        });
        refetch();
      } catch (defaultError) {
        console.error('Failed to set default leave policy:', defaultError);
        shikshaMitraToast.error({
          message: getErrorMessage(defaultError, 'Failed to set default leave policy'),
        });
      }
    },
    [canSetDefault, refetch, setDefaultLeavePolicy, currentYear, impactReview]
  );

  const confirmUnarchive = useCallback(
    async (policy: ILeavePolicy) => {
      if (!canArchive || !policy.id) {
        return;
      }

      try {
        await unarchiveLeavePolicy(policy.id).unwrap();
        shikshaMitraToast.success({
          message: `${getLeavePolicyTitle(policy)} restored as draft`,
        });
        refetch();
      } catch (restoreError) {
        console.error('Failed to restore leave policy:', restoreError);
        shikshaMitraToast.error({
          message: getErrorMessage(restoreError, 'Failed to restore leave policy'),
        });
      }
    },
    [canArchive, refetch, unarchiveLeavePolicy]
  );

  const columns = useMemo(
    () =>
      buildLeavePolicyColumns({
        canCreate,
        canEdit,
        canArchive,
        canSetDefault,
        settingDefault: defaultState.isLoading,
        restoring: unarchiveState.isLoading,
        onView: setViewPolicy,
        onHistory,
        onInspect: (policy) => {
          if (currentYear)
            impactReview.requestReview(policyImpactRequest(policy, 'inspect', currentYear));
        },
        onEdit: openEditDrawer,
        onDuplicate: openDuplicateDrawer,
        onArchive: previewArchive,
        onSetDefault: confirmSetDefault,
        onRestore: confirmUnarchive,
      }),
    [
      canCreate,
      canEdit,
      canArchive,
      canSetDefault,
      confirmSetDefault,
      confirmUnarchive,
      defaultState.isLoading,
      unarchiveState.isLoading,
      openEditDrawer,
      openDuplicateDrawer,
      previewArchive,
      currentYear,
      impactReview,
      onHistory,
    ]
  );

  const rows = tableData.map((policy) => ({
    ...policy,
    id: policy.id,
    policyItem: policy,
    policyTitle: getLeavePolicyTitle(policy),
    updatedAt: formatHrAuditDateTime(policy.lastModificationTime || policy.creationTime),
  }));

  return (
    <Stack spacing={1} sx={{ width: 1, minWidth: 0, minHeight: 0, flex: 1 }}>
      <Card sx={{ p: 1, flexShrink: 0 }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          spacing={1}
          flexWrap="wrap"
          useFlexGap
        >
          <Stack direction="row" spacing={0.75} role="group" aria-label="Leave policy status">
            <Button
              size="small"
              aria-pressed={archiveView === 'current'}
              variant={archiveView === 'current' ? 'contained' : 'outlined'}
              onClick={() => {
                setTableQuery((current) => ({ ...current, page: 1 }));
                setArchiveView('current');
              }}
            >
              Current
            </Button>
            <Button
              size="small"
              aria-pressed={archiveView === 'archived'}
              variant={archiveView === 'archived' ? 'contained' : 'outlined'}
              onClick={() => {
                setTableQuery((current) => ({ ...current, page: 1 }));
                setArchiveView('archived');
              }}
            >
              Archived
            </Button>
          </Stack>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {currentYear?.id &&
              hasGrantedPermission(permissions, hrLeavePolicyPermissions.view) && (
                <LeaveYearEndSettlementsPanel
                  key={currentYear.id}
                  academicYearId={currentYear.id}
                  academicYearName={currentYear.name}
                  canPreview={canEdit}
                  canPost={hasGrantedPermission(
                    permissions,
                    hrPermissions.payroll.runPayrollAdjustments
                  )}
                />
              )}
            {archiveView === 'current' && canCreate && (
              <Button
                variant="contained"
                startIcon={<Add />}
                onClick={openCreateDrawer}
                disabled={!currentYear?.id}
                size="small"
                sx={{ borderRadius: 1, flexShrink: 0 }}
              >
                New Leave Policy
              </Button>
            )}
          </Stack>
        </Stack>
      </Card>

      <CustomizableTable
        wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
        tableContainerProps={{ sx: { height: 1 } }}
        showColumns
        showExport
        showFullScreen
        exportScope="all"
        tableId="hr-leave-policies-workspace"
        tableTitle="Leave policies"
        onExport={exportTable}
        columns={columns}
        data={rows}
        error={error}
        onRetry={refetch}
        isRefreshing={isLoading && Boolean(leavePolicyData)}
        paginationDisabled={isLoading}
        isLoading={(!currentYear?.id && !academicYearReady) || (isLoading && !leavePolicyData)}
        isSearch
        serverSidePagination
        serverSideSearch
        totalCount={leavePolicyData?.totalCount || 0}
        page={tableQuery.page - 1}
        rowsPerPage={tableQuery.pageSize}
        searchTerm={tableQuery.search}
        onServerPagination={(page, pageSize) =>
          setTableQuery((current) => ({ ...current, page, pageSize }))
        }
        onServerSearch={(search) => setTableQuery((current) => ({ ...current, page: 1, search }))}
        isFilter={false}
        isPagination
        noDataText={
          archiveView === 'archived'
            ? 'No archived leave policies.'
            : 'No current leave policies for this academic year.'
        }
        {...operationalTableProps}
      />

      <Drawer
        anchor="right"
        open={drawerOpen}
        onClose={() => closeDrawer()}
        PaperProps={{
          'aria-label': editData?.id ? 'Update Leave Policy' : 'Add Leave Policy',
          sx: { width: { xs: '100%', sm: 'min(1180px, 92vw)' }, maxWidth: '100%' },
        }}
      >
        <DrawerHeader
          title={editData?.id ? 'Update Leave Policy' : 'Add Leave Policy'}
          helpText="Configure leave entitlement, accrual, carry forward, and approval rules."
          onClose={() => closeDrawer()}
          closeDisabled={formBusy}
        />
        <Divider />
        <LeavePolicyForm
          handleClose={closeDrawer}
          editData={editData}
          onCloseStateChange={updateCloseState}
        />
      </Drawer>
      <ConfirmDialog
        open={discardOpen}
        title="Discard Unsaved Changes?"
        content="Your leave policy changes have not been saved. Discarding them closes this editor."
        icon="warning"
        cancelText="Keep editing"
        disableCancel={formBusy}
        disableEscapeKeyDown={formBusy}
        onClose={() => {
          if (!formBusy) setDiscardOpen(false);
        }}
        action={
          <Button
            size="small"
            variant="contained"
            color="error"
            disabled={formBusy}
            onClick={() => {
              if (formCloseState.current.busy) return;
              formCloseState.current.dirty = false;
              setDiscardOpen(false);
              closeDrawer();
            }}
          >
            Discard changes
          </Button>
        }
      />

      {impactReview.drawer}
      <LeavePolicyDetailsDrawer policy={viewPolicy} onClose={() => setViewPolicy(null)} />
    </Stack>
  );
}

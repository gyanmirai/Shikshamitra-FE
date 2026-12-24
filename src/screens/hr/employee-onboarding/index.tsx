'use client';

import type { RootState } from 'src/redux/store';
import type { EmployeeApplication } from 'src/redux/hr/employeeOnboardingApi';

import { useSelector } from 'react-redux';
import { useRouter } from 'src/routes/hooks';
import { Iconify } from 'src/components/iconify';
import { employeeApi } from 'src/redux/hr/employeeApi';
import { hrPermissions } from 'src/constants/hr-menus';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { LoadingButton } from 'src/components/loading-button';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import CustomizableTable from 'src/components/customizabaleTable';
import { useCustomSearchParams } from 'src/hooks/use-search-param';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { useStaffSessionOwner } from 'src/screens/hr/staff-self-service/use-staff-session-owner';
import {
  Box,
  Card,
  Alert,
  Stack,
  Button,
  Select,
  MenuItem,
  InputLabel,
  FormControl,
} from '@mui/material';
import {
  useGetEmployeeApplicationQuery,
  useGetEmployeeApplicationsQuery,
  useDeleteEmployeeApplicationMutation,
  useRegenerateEmployeeApplicationLinkMutation,
} from 'src/redux/hr/employeeOnboardingApi';

import { InviteDialog } from './invite-dialog';
import { useInvitationGuard } from './use-invitation-guard';
import { getOnboardingErrorMessage } from './error-message';
import { useOnboardingColumns } from './use-onboarding-columns';
import { EmployeeOnboardingDetailView } from './application-detail';
import { resolveCurrentEmployeeApplication } from './employee-application-query-state';
import { EMPLOYEE_APPLICATION_STATUSES, getEmployeeApplicationStatusLabel } from './status';
import { copyToClipboard, buildPublicLink, showInviteEmailDeliveryToast } from './invite-delivery';
import {
  onboardingReturnHref,
  onboardingFinalizeHref,
  readOnboardingListContext,
} from './finalize-navigation';
import {
  staffDirectoryQuery,
  initialStaffDirectoryFilters,
  staffDirectoryCacheFreshnessSeconds,
} from '../employee/staff-directory-query';

export { InviteDialog };

type EmployeeOnboardingListParams = {
  page: number;
  pageSize: number;
  search: string;
  status: string;
};

export default function EmployeeOnboardingScreen() {
  const router = useRouter();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const owner = useStaffSessionOwner();
  const regenerating = useRef(false);
  const mayManageLinks =
    Boolean(owner) &&
    hasGrantedPermission(permissions, `${hrPermissions.employee.onboarding}.View`) &&
    hasGrantedPermission(permissions, `${hrPermissions.employee.onboarding}.Edit`);
  const mayFinalize = hasGrantedPermission(
    permissions,
    `${hrPermissions.employee.onboarding}.Finalize`
  );
  const { getAllParams, setParam, deleteParam } = useCustomSearchParams();
  const searchParams = getAllParams();
  const applicationId = searchParams.application || '';
  const captureInvitation = useInvitationGuard(mayManageLinks ? owner : undefined, applicationId);
  const [employeeParams, setEmployeeParams] = useState<EmployeeOnboardingListParams>(() =>
    readOnboardingListContext(searchParams)
  );
  const [inviteOpen, setInviteOpen] = useState(false);
  const [pendingDeletion, setPendingDeletion] = useState<{
    application: EmployeeApplication;
    onDeleted?: () => void;
  }>();
  const [regenerateLink, { isLoading: regenerateLoading }] =
    useRegenerateEmployeeApplicationLinkMutation();
  const [deleteApplication, { isLoading: deleteLoading }] = useDeleteEmployeeApplicationMutation();

  const handleServerPagination = useCallback((page: number, rowsPerPage: number) => {
    setEmployeeParams((current) => ({ ...current, page, pageSize: rowsPerPage }));
  }, []);

  const handleServerSearch = useCallback((search: string) => {
    setEmployeeParams((current) => ({ ...current, page: 1, search }));
  }, []);

  const queryArgs = useMemo(
    () => ({
      search: employeeParams.search,
      status: employeeParams.status === 'All' ? undefined : employeeParams.status,
      skipCount: (employeeParams.page - 1) * employeeParams.pageSize,
      maxResultCount: employeeParams.pageSize,
    }),
    [employeeParams]
  );

  const exportTable = useHrTableExport('employee-onboarding-table', queryArgs);
  const {
    data,
    isFetching,
    error: tableError,
    refetch: retryTable,
    tableProps: operationalTableProps,
  } = useHrTableQuery(
    {
      table: 'employee-onboarding-table',
      query: queryArgs,
      page: employeeParams.page - 1,
      size: employeeParams.pageSize,
      resetPage: () => setEmployeeParams((current) => ({ ...current, page: 1 })),
    },
    useGetEmployeeApplicationsQuery(queryArgs)
  );
  const { currentData: detailData, error: detailError } = useGetEmployeeApplicationQuery(applicationId || '', {
    skip: !applicationId,
  });
  const canViewDirectory = hasGrantedPermission(permissions, `${hrPermissions.employee.list}.View`);
  const prefetchDirectory = employeeApi.usePrefetch('getEmployee');
  const accessDenied = [tableError, applicationId && detailError].some(
    (error) => error && typeof error === 'object' && 'status' in error && error.status === 403
  );
  const onboardingListReady = Boolean(data) && !accessDenied;
  useEffect(() => {
    if (!applicationId && onboardingListReady && canViewDirectory) {
      prefetchDirectory(staffDirectoryQuery(initialStaffDirectoryFilters), {
        ifOlderThan: staffDirectoryCacheFreshnessSeconds,
      });
    }
  }, [applicationId, canViewDirectory, onboardingListReady, prefetchDirectory]);

  const applications = data?.items || [];
  const totalCount = data?.totalCount || 0;
  const selectedApplication = resolveCurrentEmployeeApplication(
    applicationId,
    detailData,
    applications
  );
  const handleOpenFinalize = useCallback(
    (application: EmployeeApplication) => {
      if (!mayFinalize) return;
      const returnHref = onboardingReturnHref(employeeParams, applicationId || undefined);
      router.push(onboardingFinalizeHref(application.id, returnHref));
    },
    [router, employeeParams, applicationId, mayFinalize]
  );

  const handleOpenApplication = useCallback(
    (id: string) => {
      setParam('application', id);
    },
    [setParam]
  );

  const handleBackToList = useCallback(() => {
    deleteParam('application');
  }, [deleteParam]);

  const handleCopyInviteLink = useCallback(
    async (application: EmployeeApplication) => {
      if (!mayManageLinks || !owner || !application.publicPath) {
        return;
      }

      await copyToClipboard(
        buildPublicLink(application.publicPath),
        'Application link',
        captureInvitation()
      );
    },
    [mayManageLinks, owner, captureInvitation]
  );

  const handleRegenerateLink = useCallback(
    async (application: EmployeeApplication) => {
      if (!mayManageLinks || !owner || regenerating.current) return;
      const isCurrent = captureInvitation();
      regenerating.current = true;
      try {
        const result = await regenerateLink({ id: application.id, owner }).unwrap();
        if (!isCurrent()) return;
        await copyToClipboard(
          buildPublicLink(result.publicPath),
          'New application link',
          isCurrent
        );
        if (!isCurrent()) return;
        showInviteEmailDeliveryToast(
          result.emailDeliverySucceeded,
          'Link regenerated and emailed',
          'Link regenerated, but email failed',
          result.emailDeliveryMessage
        );
      } catch {
        if (!isCurrent()) return;
        shikshaMitraToast.error({
          message:
            'Link replacement was not confirmed. Check the latest invitation before trying again.',
        });
      } finally {
        regenerating.current = false;
      }
    },
    [mayManageLinks, owner, regenerateLink, captureInvitation]
  );

  const requestDeleteApplication = useCallback(
    (application: EmployeeApplication, onDeleted?: () => void) => {
      setPendingDeletion({ application, onDeleted });
    },
    []
  );

  const handleDeleteApplication = useCallback(async () => {
    if (!pendingDeletion) return;

    try {
      await deleteApplication(pendingDeletion.application.id).unwrap();
      shikshaMitraToast.success({ message: 'Application deleted' });
      const { onDeleted } = pendingDeletion;
      setPendingDeletion(undefined);
      onDeleted?.();
    } catch (error) {
      shikshaMitraToast.error({
        message: getOnboardingErrorMessage(error, 'Could not delete application'),
      });
    }
  }, [deleteApplication, pendingDeletion]);

  const deleteConfirmation = (
    <ConfirmDialog
      open={Boolean(pendingDeletion)}
      onClose={() => {
        if (!deleteLoading) setPendingDeletion(undefined);
      }}
      title="Delete application?"
      content={
        <>
          Delete the onboarding application for{' '}
          <strong>
            {pendingDeletion?.application.fullName ||
              pendingDeletion?.application.email ||
              pendingDeletion?.application.applicationNumber}
          </strong>
          ? This action cannot be undone.
        </>
      }
      action={
        <LoadingButton
          size="small"
          color="error"
          variant="contained"
          loading={deleteLoading}
          onClick={handleDeleteApplication}
          data-testid="employee-onboarding-confirm-delete"
        >
          Delete
        </LoadingButton>
      }
    />
  );

  const columns = useOnboardingColumns({
    handleCopyInviteLink,
    handleOpenApplication,
    handleRegenerateLink,
    requestDeleteApplication,
    handleOpenFinalize,
    mayManageLinks,
    regenerateLoading,
    mayFinalize,
  });

  if (accessDenied) {
    return (
      <Box data-testid="employee-onboarding-page">
        <CustomBreadcrumbs
          heading="Staff Onboarding"
          hideRedundantLink
          links={[{ name: 'Staff Onboarding' }]}
        />
        <Alert severity="warning">
          You need school-wide onboarding access to view applications. Contact your school administrator.
        </Alert>
      </Box>
    );
  }

  if (applicationId) {
    return (
      <Box
        data-testid="employee-onboarding-page"
        sx={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          overflowX: 'hidden',
        }}
      >
        <EmployeeOnboardingDetailView
          application={selectedApplication}
          onBack={handleBackToList}
          onFinalize={handleOpenFinalize}
          onCopyInviteLink={handleCopyInviteLink}
          onRegenerateLink={handleRegenerateLink}
          onDelete={requestDeleteApplication}
          regenerateLoading={regenerateLoading}
          deleteLoading={deleteLoading}
        />
        {deleteConfirmation}
      </Box>
    );
  }

  return (
    <Box
      data-testid="employee-onboarding-page"
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        overflowX: 'hidden',
      }}
    >
      <CustomBreadcrumbs
        heading="Staff Onboarding"
        hideRedundantLink
        links={[{ name: 'Staff Onboarding' }]}
        description="Candidate applications and final staff enrollment."
      />

      <Stack sx={{ flex: 1, minHeight: 0, minWidth: 0, overflowX: 'hidden' }}>
        <Card
          data-testid="employee-onboarding-filters"
          sx={{
            p: 1,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 1,
            mb: 1,
          }}
        >
          <FormControl
            size="small"
            fullWidth
            sx={{ width: { xs: '100%', sm: 280 }, maxWidth: '100%' }}
          >
            <InputLabel>Status</InputLabel>
            <Select
              label="Status"
              value={employeeParams.status}
              onChange={(event) => {
                setEmployeeParams((current) => ({
                  ...current,
                  page: 1,
                  status: String(event.target.value),
                }));
              }}
            >
              <MenuItem value="All">All Statuses</MenuItem>
              {EMPLOYEE_APPLICATION_STATUSES.map((status) => (
                <MenuItem key={status} value={String(status)}>
                  {getEmployeeApplicationStatusLabel(status)}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <Button
            variant="contained"
            size="small"
            startIcon={<Iconify icon="mdi:link-plus" />}
            onClick={() => setInviteOpen(true)}
            disabled={!owner}
            data-testid="employee-onboarding-create-invite"
            sx={{ ml: 'auto' }}
          >
            Create Invite
          </Button>
        </Card>

        <CustomizableTable
          showColumns
          showExport
          showFullScreen
          exportScope="all"
          key={employeeParams.status}
          tableId="employee-onboarding-table"
          tableTitle="Staff onboarding"
          onExport={exportTable}
          error={tableError}
          onRetry={retryTable}
          columns={columns}
          data={applications}
          isLoading={isFetching}
          serverSidePagination
          serverSideFilter
          totalCount={totalCount}
          maxServerRowsPerPage={500}
          onServerPagination={handleServerPagination}
          serverSideSearch
          onServerSearch={handleServerSearch}
          searchTerm={employeeParams.search}
          page={employeeParams.page - 1}
          rowsPerPage={employeeParams.pageSize}
          noDataText="No applications found."
          rowProps={(row) => ({
            'data-testid': 'employee-onboarding-row',
            'data-application-id': row.id,
          })}
          {...operationalTableProps}
        />

        {owner && (
          <InviteDialog
            key={owner}
            owner={owner}
            open={inviteOpen}
            onClose={() => setInviteOpen(false)}
          />
        )}
        {deleteConfirmation}
      </Stack>
    </Box>
  );
}

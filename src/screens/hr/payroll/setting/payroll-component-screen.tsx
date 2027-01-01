'use client';

import type { RootState } from 'src/redux/store';

import { useRef, useState } from 'react';
import { Add } from '@mui/icons-material';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { useDispatch, useSelector } from 'react-redux';
import CustomDialog from 'src/components/customDialog';
import { formatNumber } from 'src/utils/formate_number';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import ThreeDotsActions from 'src/components/three-dots-actions';
import CustomizableTable from 'src/screens/hr/components/hr-table';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { HrNotice, HrLoadingNotice } from 'src/screens/hr/components/hr-notice';
import {
  Box,
  Alert,
  Stack,
  Button,
  MenuItem,
  MenuList,
  Typography,
} from '@mui/material';
import {
  useGetEarningComponentsQuery,
  useGetDeductionComponentsQuery,
  useDeleteEarningComponentMutation,
  useDeleteDeductionComponentMutation,
  usePreviewEarningComponentDeleteImpactQuery,
  usePreviewDeductionComponentDeleteImpactQuery,
} from 'src/redux/hr/employee-payroll-api';

import { componentFields } from './payroll-component-fields';
import { PayrollComponentForm } from './payroll-component-form';
import { EarningEsiTreatmentDialog } from './earning-esi-treatment-dialog';

import type { ComponentKind, PayrollComponentRecord } from './payroll-component-fields';

export function PayrollComponentScreen({ kind }: { kind: ComponentKind }) {
  const { label, table, permission, name, type } = componentFields[kind];
  const earning = kind === 'earning';
  const useDeletePreview = earning
    ? usePreviewEarningComponentDeleteImpactQuery
    : usePreviewDeductionComponentDeleteImpactQuery;
  const title = `${label} Component`;
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canManage = hasGrantedPermission(permissions, `${permission}.Add`);
  const canDelete = hasGrantedPermission(permissions, `${permission}.Delete`);
  const canViewEsi =
    earning && hasGrantedPermission(permissions, hrPermissions.payroll.settings.statutorySchemes);
  const [esiComponent, setEsiComponent] = useState<{ id: string; name: string } | 'all' | null>(
    null
  );
  const [tableQuery, setTableQuery] = useState({ page: 1, pageSize: 20, search: '' });
  const exportTable = useHrTableExport(table, tableQuery);
  const { currentYear } = useSelector((state: RootState) => state.globalState);

  const confirm = useBoolean();

  const [editData, setEditData] = useState<PayrollComponentRecord | null>(null);
  const [editorSession, setEditorSession] = useState(0);
  const [editorBusy, setEditorBusy] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const deleteInFlight = useRef(false);
  const editor = useBoolean();

  const [deleteComponent, { isLoading: deleteComponentLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: earning
      ? useDeleteEarningComponentMutation
      : useDeleteDeductionComponentMutation,
  });
  const {
    currentData: deleteImpactPreview,
    isFetching: deleteImpactPreviewLoading,
    isError: deleteImpactPreviewError,
    refetch: refetchDeleteImpactPreview,
  } = useDeletePreview(
    { id: deleteId || '', includeEmployees: true, maxResultCount: 5 },
    { skip: !canDelete || !confirm.value || !deleteId, refetchOnMountOrArgChange: true }
  );
  const deleteReady = Boolean(
    canDelete &&
      deleteId &&
      deleteImpactPreview?.previewHash &&
      !deleteImpactPreviewLoading &&
      !deleteImpactPreviewError
  );

  const {
    currentData: componentsData,
    isLoading: componentsLoading,
    refetch,
    error: tableError,
    isFetching: tableFetching,
    tableProps: operationalTableProps,
  } = useHrTableQuery(
    {
      table,
      query: tableQuery,
      page: tableQuery.page - 1,
      size: tableQuery.pageSize,
      resetPage: () => setTableQuery((current) => ({ ...current, page: 1 })),
    },
    useQueryAndMutation({
      type: 'query',
      currentQueryAndMutation: earning
        ? useGetEarningComponentsQuery
        : useGetDeductionComponentsQuery,
      params: {
        academicYearId: currentYear?.id,
        ...tableQuery,
      },
    })
  );
  const { isChanges } = useSelector((state: RootState) => state.confirmPopup);
  const dispatch = useDispatch();
  const addComponent = () => {
    setEditData(null);
    setEditorSession((value) => value + 1);
    dispatch(setIsChanges(false));
    editor.onTrue();
  };
  const closeEditor = () => {
    editor.onFalse();
    setEditData(null);
    dispatch(setIsChanges(false));
    setEditorBusy(false);
  };
  const handleClose = (_e: unknown, isSubmit?: boolean) => {
    if (!isSubmit && editorBusy) return;
    if (isSubmit || !isChanges || window.confirm('Are you sure you want to leave this page?'))
      closeEditor();
  };
  const closeDelete = () => {
    if (deleteComponentLoading || deleteInFlight.current) return;
    confirm.onFalse();
    setDeleteId(null);
  };
  const confirmDelete = async () => {
    if (!deleteReady || deleteComponentLoading || deleteInFlight.current) return;
    deleteInFlight.current = true;
    try {
      await deleteComponent({
        id: deleteId,
        previewHash: deleteImpactPreview?.previewHash,
      }).unwrap();
      shikshaMitraToast.success({ message: `${title} deleted successfully` });
      confirm.onFalse();
      setDeleteId(null);
      setEditData(null);
      refetch();
    } catch {
      // The shared mutation handler reports the rejected request; recheck the impact before retrying.
      refetchDeleteImpactPreview();
    } finally {
      deleteInFlight.current = false;
    }
  };
  return (
    <Box sx={{ height: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <CustomBreadcrumbs
        sx={{ flexShrink: 0 }}
        slotProps={{
          heading: {},
          moreLink: {},
          breadcrumbs: {},
          action: { alignSelf: { xs: 'flex-end', md: 'center' } },
        }}
        heading={title}
        description={
          earning
            ? 'Manage the various earning components that make up staff salaries, including fixed and variable pay elements.'
            : 'Manage the various deduction components that are subtracted from staff salaries, including fixed and variable deductions.'
        }
        links={[{ name: 'Payroll Management', href: hrPaths.payroll.root }, { name: title }]}
        action={
          <Box display="flex" gap={1} flexWrap="wrap">
            {canViewEsi && (
              <Button size="small" onClick={() => setEsiComponent('all')}>
                ESIC treatment
              </Button>
            )}
            {canManage && (
              <Button
                variant="contained"
                startIcon={<Add />}
                size="small"
                disabled={editorBusy || deleteComponentLoading}
                onClick={addComponent}
              >
                Add {kind}
              </Button>
            )}
          </Box>
        }
      />
      <ConfirmDialog
        open={confirm.value}
        onClose={closeDelete}
        title={`Delete ${title}?`}
        icon="error"
        maxWidth="sm"
        disableCancel={deleteComponentLoading}
        content={
          <Stack
            spacing={2}
            aria-busy={deleteImpactPreviewLoading}
            sx={{
              height: { xs: 'min(320px, 48dvh)', sm: 'min(240px, 48dvh)' },
              overflowY: 'auto',
              '& > *': { flexShrink: 0 },
            }}
          >
            {deleteImpactPreviewLoading ? (
              <HrLoadingNotice>Loading payroll impact...</HrLoadingNotice>
            ) : deleteImpactPreviewError ? (
              <Alert
                severity="error"
                action={
                  <Button size="small" color="inherit" onClick={() => refetchDeleteImpactPreview()}>
                    Retry
                  </Button>
                }
              >
                Unable to load payroll impact. Please retry before deleting this component.
              </Alert>
            ) : deleteImpactPreview?.previewHash ? (
              <>
                <Typography variant="body2">
                  This component is linked to {deleteImpactPreview.linkedEmployeeCount} staff payroll
                  profiles. It will be removed from staff payroll profiles going forward. Finalized
                  salary slips will not change. Draft salary slips will update only after
                  regeneration.
                </Typography>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                    gap: 1.5,
                  }}
                >
                  <HrNotice severity="info">
                    Synced staff: {deleteImpactPreview?.syncedEmployeeCount ?? 0}
                  </HrNotice>
                  <Alert severity="warning">
                    Manual overrides: {deleteImpactPreview?.manualOverrideEmployeeCount ?? 0}
                  </Alert>
                  <Alert severity="success">
                    Draft slips: {deleteImpactPreview?.draftSlipCount ?? 0}
                  </Alert>
                  <Alert severity="error">
                    Finalized slips: {deleteImpactPreview?.finalizedSlipCount ?? 0}
                  </Alert>
                </Box>
              </>
            ) : (
              <HrNotice severity="info">Payroll impact is not loaded yet.</HrNotice>
            )}
            {!deleteImpactPreviewLoading &&
              !deleteImpactPreviewError &&
              !!deleteImpactPreview?.previewHash &&
              !!deleteImpactPreview?.syncedEmployees?.length && (
                <Typography variant="body2" color="text.secondary">
                  Sample linked staff:{' '}
                  {deleteImpactPreview.syncedEmployees
                    .map((employee) => employee.employeeName)
                    .join(', ')}
                </Typography>
              )}
          </Stack>
        }
        action={
          <Button
            type="button"
            variant="contained"
            color="error"
            size="small"
            loading={deleteComponentLoading}
            disabled={!deleteReady}
            startIcon={<Iconify icon={GlobalIcons.delete} />}
            onClick={confirmDelete}
          >
            Delete
          </Button>
        }
      />
      <CustomizableTable
        showColumns
        showExport
        showFullScreen
        exportScope="all"
        noDataText={earning ? 'No earnings configured yet.' : 'No deductions configured yet.'}
        emptyAction={
          canManage && (
            <Button
              size="small"
              variant="outlined"
              disabled={editorBusy || deleteComponentLoading}
              onClick={addComponent}
            >
              Add {kind}
            </Button>
          )
        }
        tableId={table}
        tableTitle={`${label} components`}
        onExport={exportTable}
        error={tableError}
        onRetry={refetch}
        serverSidePagination
        serverSideSearch
        page={tableQuery.page - 1}
        rowsPerPage={tableQuery.pageSize}
        totalCount={componentsData?.totalCount || 0}
        onServerPagination={(page, pageSize) =>
          setTableQuery((current) => ({ ...current, page, pageSize }))
        }
        onServerSearch={(search) => setTableQuery((current) => ({ ...current, page: 1, search }))}
        isLoading={!componentsData && (componentsLoading || tableFetching)}
        isRefreshing={Boolean(componentsData) && tableFetching}
        searchTerm={tableQuery.search}
        columns={[
          {
            id: name,
            label: 'Name',
            align: 'left',
            minWidth: '20vw',
            sticky: true,
          },
          {
            id: type,
            label: `${label} Type`,
            align: 'left',
            minWidth: '10vw',
            filterType: 'enum',
            enumOptions: [
              { label: 'Fixed', value: 'Fixed' },
              { label: 'Variable', value: 'Variable' },
            ],
            render(value: string | boolean) {
              if (typeof value === 'boolean') {
                return value ? 'Fixed' : 'Variable';
              }
              return value || 'Fixed';
            },
          },
          {
            id: 'calculationType',
            label: 'Calculation Type',
            align: 'left',
            minWidth: '10vw',
            filterType: 'enum',
            enumOptions: [
              { label: 'Amount Based', value: 'Amount' },
              { label: 'Percentage Based', value: 'Percentage' },
            ],
          },
          {
            id: 'amount',
            label: 'Amount / Percentage',
            align: 'right',
            minWidth: '10vw',
            filterType: 'number',
            render(value, row) {
              if (row.calculationType === 'PERCENTAGE') {
                return (
                  <Typography variant="caption" fontSize="13px">
                    {row.percentage}%
                  </Typography>
                );
              }
              return (
                <Typography variant="caption" fontSize="13px">
                  {formatNumber(value, 'INR')}
                </Typography>
              );
            },
          },
          {
            id: 'customComponent.componentName',
            label: 'Calculation base',
            align: 'left',
            minWidth: '10vw',
            render(value: string, row) {
              return row?.calculationBase === 'GROSS' ? 'Gross Salary' : value || '-';
            },
          },
          { id: 'description', label: 'Description', align: 'left', minWidth: '20vw' },
          {
            id: 'visibleInPayslip',
            label: 'Visible In Payslip',
            align: 'left',
            minWidth: '10vw',
            filterType: 'enum',
            enumOptions: [
              { value: true, label: 'Yes' },
              { value: false, label: 'No' },
            ],
            render(value: boolean) {
              return value ? 'Yes' : 'No';
            },
          },
          {
            id: 'action',
            label: 'Action',
            minWidth: '4vw',
            align: 'left',
            sticky: true,
            stickyPosition: 'right' as const,
            isSort: false,
            isFilter: false,
            render(value, row) {
              if (typeof row.id !== 'string' || !row.id) return null;
              return (
                <ThreeDotsActions
                  showThreeDots={canViewEsi}
                  moreLabel={`More actions for ${row[name]}`}
                  actions={({ popover }) => (
                    <MenuList dense>
                      <MenuItem
                        onClick={() => {
                          popover.onClose();
                          setEsiComponent({
                            id: row.id,
                            name: row[name] || row.componentName || 'Earning',
                          });
                        }}
                      >
                        ESIC treatment
                      </MenuItem>
                    </MenuList>
                  )}
                  showEditIcon={canManage}
                  showDeleteIcon={canDelete}
                  handleEditClick={() => {
                    if (!canManage || editorBusy || deleteComponentLoading) return;
                    setEditData({ ...row, id: row.id });
                    setEditorSession((session) => session + 1);
                    editor.onTrue();
                  }}
                  handleDeleteClick={() => {
                    if (!canDelete || editorBusy || deleteComponentLoading) return;
                    setDeleteId(row.id);
                    confirm.onTrue();
                  }}
                />
              );
            },
          },
        ]}
        data={componentsData?.items || []}
        {...operationalTableProps}
      />
      {esiComponent && (
        <EarningEsiTreatmentDialog
          key={esiComponent === 'all' ? 'all' : esiComponent.id}
          component={esiComponent === 'all' ? undefined : esiComponent}
          onClose={() => setEsiComponent(null)}
        />
      )}
      <CustomDialog
        maxWidth="md"
        open={editor.value}
        disableClose={editorBusy}
        handleClose={closeEditor}
        title={`${editData ? 'Edit' : 'Add'} ${title}`}
        titleInfo={
          earning
            ? 'Configure salary components including their calculation type, dependencies, and payslip visibility.'
            : 'Configure salary deductions including their calculation type, dependencies, and payslip visibility.'
        }
      >
        <PayrollComponentForm
          kind={kind}
          key={editorSession}
          editData={editData}
          handleClose={handleClose}
          onBusyChange={setEditorBusy}
        />
      </CustomDialog>
    </Box>
  );
}

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { Add } from '@mui/icons-material';
import { useState, useEffect } from 'react';
import { Box, Button } from '@mui/material';
import { useBoolean } from 'src/hooks/use-boolean';
import CustomDialog from 'src/components/customDialog';
import { formatCurrency } from 'src/utils/cureencyFormater';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import ThreeDotsActions from 'src/components/three-dots-actions';
import CustomizableTable from 'src/screens/hr/components/hr-table';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import {
  useGetProfessionalTaxQuery,
  useDeleteProfessionalTaxMutation,
} from 'src/redux/ProfessionalTax/ProfessionalTaxApi';

import { professionalTaxStates } from '../professional-tax-state';
import { ProfessionalTaxForm, type IProfessionalTaxRange } from './professional-tax-form';

export { ProfessionalTaxForm };
const ProfessionalTax = () => {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const permission = hrPermissions.payroll.settings.professionalTax;
  const canRead = hasGrantedPermission(permissions, `${permission}.View`);
  const canWrite = hasGrantedPermission(permissions, `${permission}.Add`);
  const canDelete = hasGrantedPermission(permissions, `${permission}.Delete`);
  const [tableQuery, setTableQuery] = useState({ page: 1, pageSize: 20, search: '' });
  const exportTable = useHrTableExport('hr-professional-tax', tableQuery);
  const dialog = useBoolean();
  const confirm = useBoolean();
  const [formBusy, setFormBusy] = useState(false);
  const [formDirty, setFormDirty] = useState(false);

  useEffect(() => {
    if (!formDirty) return undefined;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [formDirty]);

  const [editData, setEditData] = useState<null | IProfessionalTaxRange>(null);
  const {
    data: PFData,
    isLoading,
    error: tableError,
    isFetching: tableFetching,
    refetch: retryTable,
    tableProps: operationalTableProps,
  } = useHrTableQuery(
    {
      table: 'hr-professional-tax',
      genericSearch: true,
      skip: !canRead,
      query: tableQuery,
      page: tableQuery.page - 1,
      size: tableQuery.pageSize,
      resetPage: () => setTableQuery((current) => ({ ...current, page: 1 })),
    },
    useQueryAndMutation({
      type: 'query',
      currentQueryAndMutation: useGetProfessionalTaxQuery,
      params: tableQuery,
      options: { skip: !canRead },
    })
  );
  const [deletePF, { isLoading: isPFDeleteLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteProfessionalTaxMutation,
  });

  const handleClose = (saved = false) => {
    if (!saved && formBusy) return;
    if (!saved && formDirty && !window.confirm('Are you sure you want to leave this page?')) return;
    setEditData(null);
    setFormDirty(false);
    dialog.onFalse();
  };

  if (!canRead)
    return <Box role="alert">You do not have permission to view professional tax rules.</Box>;
  const tableData = PFData?.items || [];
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
        heading="Professional tax"
        description="Manage effective-dated professional tax salary ranges."
        links={[
          { name: 'Payroll Management', href: hrPaths.payroll.root },
          { name: 'Professional tax' },
        ]}
        action={
          canWrite && (
            <Button size="small" startIcon={<Add />} variant="contained" onClick={dialog.onTrue}>
              Add tax range
            </Button>
          )
        }
      />
      <ConfirmDialog
        open={canDelete && confirm.value}
        onClose={() => {
          setEditData(null);
          confirm.onFalse();
        }}
        title="Delete"
        content="Are you sure you want to delete?"
        action={
          <Button
            size="small"
            variant="contained"
            loading={isPFDeleteLoading}
            color="error"
            onClick={async () => {
              if (!canDelete || !editData?.id) return;
              const result = await deletePF(editData.id);
              if (result.error) return;
              confirm.onFalse();
              setEditData(null);
            }}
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
        noDataText="No professional tax ranges configured."
        emptyAction={
          canWrite && (
            <Button size="small" variant="outlined" onClick={dialog.onTrue}>
              Add tax range
            </Button>
          )
        }
        tableId="professional-table"
        tableTitle="Professional tax ranges"
        onExport={exportTable}
        error={tableError}
        onRetry={retryTable}
        serverSidePagination
        isSearch={false}
        page={tableQuery.page - 1}
        rowsPerPage={tableQuery.pageSize}
        totalCount={PFData?.totalCount || 0}
        onServerPagination={(page, pageSize) =>
          setTableQuery((current) => ({ ...current, page, pageSize }))
        }

        wrapperProps={{ sx: { flex: 1, minHeight: 0, overflow: 'hidden' } }}
        tableContainerProps={{ sx: { height: 1 } }}
        isLoading={isLoading || tableFetching}
        columns={[
          {
            id: 'jurisdictionCode',
            label: 'State or union territory',
            render: (code: string) =>
              professionalTaxStates[code] ? `${professionalTaxStates[code]} (${code})` : code,
          },
          { id: 'effectiveFrom', label: 'Effective from' },
          {
            id: 'fromSalary',
            label: 'From salary',
            align: 'right',
            filterType: 'number',
            render(value, row) {
              return row.fromSalary == null ? '-' : formatCurrency(row.fromSalary);
            },
          },
          {
            id: 'toSalary',
            label: 'To salary',
            align: 'right',
            filterType: 'number',
            render(value, row) {
              return row.toSalary == null ? 'No upper limit' : formatCurrency(row.toSalary);
            },
          },
          {
            id: 'taxAmount',
            label: 'Tax Amount',
            align: 'right',
            filterType: 'number',
            render(value, row) {
              return formatCurrency(value);
            },
          },
          {
            id: 'deductInCessationMonth',
            label: 'Cessation month',
            render(value) {
              return value ? 'Deduct' : 'Do not deduct';
            },
          },
          {
            id: 'action',
            label: 'Action',
            isSort: false,
            isFilter: false,
            sticky: true,
            stickyPosition: 'right' as const,

            minWidth: '140px',
            render(value, row) {
              return (
                <ThreeDotsActions
                  showEditIcon={canWrite}
                  showDeleteIcon={canDelete}
                  showThreeDots={false}
                  handleEditClick={() => {
                    setEditData(row as IProfessionalTaxRange);
                    dialog.onTrue();
                  }}
                  handleDeleteClick={() => {
                    setEditData(row as IProfessionalTaxRange);
                    confirm.onTrue();
                  }}
                />
              );
            },
          },
        ]}
        data={tableData || []}
        {...operationalTableProps}
      />
      <CustomDialog
        open={canWrite && dialog.value}
        handleClose={() => handleClose()}
        hasForm={false}
        disableClose={formBusy}
        guardUnsavedChanges={false}
        maxWidth="sm"
        title={editData ? 'Edit Tax Range' : 'Add Tax Range'}
        titleInfo="Set the effective dates and salary range for a professional tax deduction."
      >
        <ProfessionalTaxForm
          handleClose={handleClose}
          editData={editData}
          onBusyChange={setFormBusy}
          onDirtyChange={setFormDirty}
        />
      </CustomDialog>
    </Box>
  );
};

export default ProfessionalTax;
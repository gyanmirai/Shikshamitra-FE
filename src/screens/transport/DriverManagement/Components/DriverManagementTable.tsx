import type { IColumn, ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import { useRef, useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Stack, Button } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import CustomDialog from 'src/components/customDialog';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { parseApiProblemDetail, isGenericApiProblemMessage } from 'src/utils/api-problem-details';
import {
  useGetDriverConductorDataQuery,
  useChangeDriverConductorStatusMutation,
} from 'src/redux/transport/vehicle-management/driver-conductor-api';

import DriverProfile from './DriverProfile';
import AssignRouteForm from './AssignRouteForm';
import {
  staffStatuses,
  normalizeStaffRow,
  staffLicenceDisplay,
  licenceStatusLabels,
  documentStatusLabels,
} from './transport-staff-model';

import type { IDriverConductor, IDriverManagementTableProps } from './type';

type Filters = NonNullable<ICustomizableTableProps['filters']>;

const pageSizes = [10, 25, 50, 100];
const activateIcon = 'mdi:check-circle-outline';
const deactivateIcon = 'mdi:pause-circle-outline';

const enumOptions = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));
const filterOptions = {
  role: enumOptions({ 0: 'Driver', 1: 'Conductor' }),
  status: enumOptions(staffStatuses),
  documentStatus: enumOptions(documentStatusLabels),
  licenceStatus: enumOptions(licenceStatusLabels),
};

function filterValue(filters: Filters, column: keyof typeof filterOptions) {
  const value = filters.findLast(
    (filter) => filter.column === column && filter.type === 'equals'
  )?.value;
  return filterOptions[column].find((option) => option.value === String(value))?.value;
}

const columns: IColumn[] = [
  {
    id: 'name',
    label: 'Staff',
    rowHeader: true,
    sticky: true,
    stickyPosition: 'left',
    stickyOnMobile: false,
    minWidth: 150,
    isFilter: false,
  },
  { id: 'employeeId', label: 'Staff code', minWidth: 110, isFilter: false },
  {
    id: 'role',
    label: 'Role',
    minWidth: 95,
    filterType: 'enum',
    filterOperators: ['equals'],
    enumOptions: filterOptions.role,
  },
  {
    id: 'licenceStatus',
    label: 'Licence expiry',
    minWidth: 144,
    filterType: 'enum',
    filterOperators: ['equals'],
    enumOptions: filterOptions.licenceStatus,
    exportValue: (_, row) => staffLicenceDisplay(row as IDriverConductor),
    render: (value, row) => (
      <Stack alignItems="flex-start" spacing={0.25}>
        <span>{staffLicenceDisplay(row as IDriverConductor)}</span>
        {value === 'Expired' && <Label color="error">Expired</Label>}
        {value === 'ExpiringSoon' && <Label color="warning">Expiring soon</Label>}
      </Stack>
    ),
  },
  {
    id: 'documentStatus',
    label: 'Documents',
    minWidth: 154,
    filterType: 'enum',
    filterOperators: ['equals'],
    enumOptions: filterOptions.documentStatus,
    exportValue: (value) => documentStatusLabels[value as keyof typeof documentStatusLabels] ?? '—',
    render: (value: IDriverConductor['documentStatus']) =>
      value ? (
        <Label color={value === 'Pending' ? 'warning' : value === 'OnFile' ? 'success' : 'default'}>
          {documentStatusLabels[value]}
        </Label>
      ) : (
        '—'
      ),
  },
  { id: 'experience', label: 'Experience', defaultHidden: true, isFilter: false },
  { id: 'phoneNo', label: 'Phone number', defaultHidden: true, isFilter: false },
  { id: 'assignedRoute', label: 'Assigned route', defaultHidden: true, isFilter: false },
  {
    id: 'status',
    label: 'Status',
    minWidth: 110,
    sticky: true,
    stickyPosition: 'right',
    stickyOnMobile: false,
    filterType: 'enum',
    filterOperators: ['equals'],
    enumOptions: filterOptions.status,
    render: (value) => (
      <Label color={value === 'Active' ? 'success' : value === 'On Leave' ? 'warning' : 'default'}>
        {value}
      </Label>
    ),
  },
];

export default function DriverConductorTable({
  academicMediumId,
  canAssignRoute,
  onAdd,
  onEdit,
}: IDriverManagementTableProps) {
  const [criteria, setCriteria] = useState({ pageNumber: 1, pageSize: 10, search: '' });
  const [filters, setFilters] = useState<Filters>([]);
  const [profile, setProfile] = useState<IDriverConductor | null>(null);
  const [assigning, setAssigning] = useState<IDriverConductor | null>(null);
  const [statusStaff, setStatusStaff] = useState<IDriverConductor | null>(null);
  const statusLock = useRef(false);
  const [changeStatus, { isLoading: statusBusy }] = useChangeDriverConductorStatusMutation();
  const query = useGetDriverConductorDataQuery({
    academicMediumId,
    ...criteria,
    search: criteria.search || undefined,
    role: filterValue(filters, 'role'),
    status: filterValue(filters, 'status'),
    documentStatus: filterValue(filters, 'documentStatus'),
    licenceStatus: filterValue(filters, 'licenceStatus'),
  });
  const page = query.currentData;
  const rows = (page?.data ?? []).map(normalizeStaffRow);
  const markingInactive = statusStaff?.statusId === 0;
  const statusIcon = markingInactive ? deactivateIcon : activateIcon;

  async function updateStatus() {
    if (!statusStaff || statusLock.current) return;
    statusLock.current = true;
    try {
      await changeStatus({
        staffId: statusStaff.id,
        academicMediumId,
        body: {
          status: markingInactive ? 2 : 0,
          remarks: markingInactive ? 'Marked inactive' : 'Marked active',
        },
      }).unwrap();
      shikshaMitraToast.success({ message: 'Staff status updated.' });
      setStatusStaff(null);
      if (rows.length === 1 && filterValue(filters, 'status') && criteria.pageNumber > 1) {
        setCriteria((previous) => ({ ...previous, pageNumber: previous.pageNumber - 1 }));
      }
    } catch (error) {
      const { detail } = parseApiProblemDetail(error);
      shikshaMitraToast.error({
        message: isGenericApiProblemMessage(detail) ? 'Unable to update staff status.' : detail,
      });
    } finally {
      statusLock.current = false;
    }
  }

  const actionsColumn: IColumn = {
    id: 'actions',
    label: 'Actions',
    sticky: true,
    stickyPosition: 'right',
    minWidth: 112,
    isFilter: false,
    isSort: false,
    disableRowAction: true,
    excludeFromExport: true,
    render: (_, row) => {
      const staff = row as IDriverConductor;
      const statusLabel = staff.statusId === 0 ? 'Mark inactive' : 'Mark active';
      return (
        <AdaptiveThreeDotsActions
          moreLabel={`More actions for ${staff.name}`}
          actions={[
            {
              id: 'edit',
              label: 'Edit',
              ariaLabel: `Edit ${staff.name}`,
              icon: GlobalIcons.edit,
              onClick: () => onEdit(staff),
            },
            ...(canAssignRoute && staff.role === 'Driver' && staff.statusId === 0
              ? [
                  {
                    id: 'assign',
                    label: 'Assign route',
                    ariaLabel: `Assign route to ${staff.name}`,
                    icon: GlobalIcons.assignedRoute,
                    onClick: () => setAssigning(staff),
                  },
                ]
              : []),
            {
              id: 'status',
              label: statusLabel,
              ariaLabel: `${statusLabel} for ${staff.name}`,
              icon: staff.statusId === 0 ? deactivateIcon : activateIcon,
              onClick: () => setStatusStaff(staff),
            },
          ]}
        />
      );
    },
  };

  return (
    <>
      <CustomizableTable
        tableId="driver-conductor-data-table"
        tableTitle="Transport Staff"
        columns={[...columns.map((column) => ({ ...column, isSort: false })), actionsColumn]}
        data={rows}
        getRowAction={(row) => ({
          label: `View ${row.name}`,
          onClick: () => setProfile(row as IDriverConductor),
        })}
        isLoading={query.isLoading || (query.isFetching && !page)}
        isRefreshing={query.isFetching && Boolean(page)}
        error={query.error}
        onRetry={query.refetch}
        serverSidePagination
        serverSideSearch
        serverSideFilter
        page={criteria.pageNumber - 1}
        rowsPerPage={criteria.pageSize}
        rowsPerPageOptions={pageSizes}
        totalCount={page?.totalCount ?? 0}
        searchTerm={criteria.search}
        searchFieldProps={{ placeholder: 'Search by name or staff code' }}
        filters={filters}
        onServerSearch={(search) =>
          setCriteria((previous) => ({ ...previous, search: search.trim(), pageNumber: 1 }))
        }
        onServerFilter={(next) => {
          setFilters(next ?? []);
          setCriteria((previous) => ({ ...previous, pageNumber: 1 }));
        }}
        onServerPagination={(pageNumber, pageSize) =>
          setCriteria((previous) => ({ ...previous, pageNumber, pageSize }))
        }
        onClearCriteria={() => {
          setFilters([]);
          setCriteria((previous) => ({ ...previous, search: '', pageNumber: 1 }));
        }}
        noDataText="No transport staff have been added."
        emptyAction={
          <Button size="small" onClick={onAdd}>
            Add staff
          </Button>
        }
        wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
        tableContainerProps={{ sx: { height: 1 } }}
        exportScope="loaded"
        exportLabel="Export page"
      />
      {assigning && (
        <AssignRouteForm
          driverData={assigning}
          academicMediumId={academicMediumId}
          onClose={() => setAssigning(null)}
        />
      )}
      {profile && (
        <CustomDialog
          open
          hasForm={false}
          guardUnsavedChanges={false}
          maxWidth="sm"
          title="Staff Profile"
          titleInfo="View staff details, route assignment and document status."
          handleClose={() => setProfile(null)}
        >
          <DriverProfile driverData={profile} academicMediumId={academicMediumId} />
        </CustomDialog>
      )}
      {statusStaff && (
        <ConfirmDialog
          open
          title={markingInactive ? 'Mark Staff Inactive?' : 'Mark Staff Active?'}
          icon={
            <Iconify
              icon={statusIcon}
              width={22}
              sx={{ color: markingInactive ? 'warning.main' : 'success.main' }}
            />
          }
          content={
            <>
              <strong>{statusStaff.name}</strong>
              {markingInactive
                ? ' will no longer be available for new route assignments.'
                : ' will be available for route assignments.'}
            </>
          }
          onClose={() => {
            if (!statusLock.current) setStatusStaff(null);
          }}
          action={
            <Button
              type="button"
              variant="contained"
              color="inherit"
              loading={statusBusy}
              startIcon={<Iconify icon={statusIcon} />}
              onClick={() => updateStatus()}
            >
              {markingInactive ? 'Mark inactive' : 'Mark active'}
            </Button>
          }
        />
      )}
    </>
  );
}

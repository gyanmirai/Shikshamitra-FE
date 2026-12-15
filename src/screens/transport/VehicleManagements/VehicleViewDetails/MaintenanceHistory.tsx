import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';

import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { formatDateOnly } from 'src/utils/date-only';
import CustomizableTable from 'src/components/customizabaleTable';
import {
  useGetRouteHistoryQuery,
  useGetDriverHistoryQuery,
  useGetMaintenanceRecordsQuery,
} from 'src/redux/transport/vehicle-management/vehicle-management-api';

const assignmentStart: IColumn = {
  id: 'effectiveFrom',
  label: 'Assigned from',
  align: 'left',
  minWidth: 135,
  filterType: 'date',
  render: (value) => (value ? formatDateOnly(value) : '—'),
};

const assignmentStatus: IColumn = {
  id: 'isCurrent',
  label: 'Status',
  align: 'left',
  minWidth: 100,
  isFilter: false,
  render: (value) =>
    value === true ? (
      <Label color="success">Current</Label>
    ) : value === false ? (
      <Label color="default">Completed</Label>
    ) : (
      '—'
    ),
};

export function RouteHistory({ vehicleId }: { vehicleId: string }) {
  const academicMediumId = useSelector((state: RootState) => state.globalState.currentMedium?.id);
  const {
    currentData: data,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetRouteHistoryQuery(
    { vehicleId, academicMediumId, pageNumber: 1, pageSize: 100 },
    { skip: !vehicleId || !academicMediumId }
  );

  return (
    <CustomizableTable
      tableId="route-history-table"
      noDataText="No route assignments yet."
      isFilter={false}
      isLoading={isLoading || (isFetching && !data)}
      error={isError ? 'Could not load route history.' : undefined}
      onRetry={refetch}
      columns={[
        {
          id: 'routeName',
          label: 'Route',
          align: 'left',
          sticky: true,
          minWidth: '150px',
        },
        assignmentStart,
        assignmentStatus,
      ]}
      data={data?.data || []}
    />
  );
}

export function DriverHistory({ vehicleId }: { vehicleId: string }) {
  const academicMediumId = useSelector((state: RootState) => state.globalState.currentMedium?.id);
  const {
    currentData: data,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetDriverHistoryQuery(
    { vehicleId, academicMediumId, pageNumber: 1, pageSize: 100 },
    { skip: !vehicleId || !academicMediumId }
  );

  return (
    <CustomizableTable
      tableId="driver-history-table"
      noDataText="No driver or attendant assignments yet."
      isFilter={false}
      isLoading={isLoading || (isFetching && !data)}
      error={isError ? 'Could not load driver and attendant history.' : undefined}
      onRetry={refetch}
      columns={[
        {
          id: 'driverName',
          label: 'Driver',
          align: 'left',
          minWidth: '150px',
          sticky: true,
        },
        {
          id: 'conductorName',
          label: 'Attendant',
          align: 'left',
          minWidth: '150px',
        },
        {
          id: 'routeName',
          label: 'Route',
          align: 'left',
          minWidth: '150px',
        },
        assignmentStart,
        assignmentStatus,
      ]}
      data={data?.data || []}
    />
  );
}

export function MaintenanceHistoryTable({ vehicleId }: { vehicleId: string }) {
  const academicMediumId = useSelector((state: RootState) => state.globalState.currentMedium?.id);
  const {
    currentData: data,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetMaintenanceRecordsQuery(
    { vehicleId, academicMediumId, pageNumber: 1, pageSize: 100 },
    { skip: !vehicleId || !academicMediumId }
  );

  return (
    <CustomizableTable
      tableId="maintenance-history-table"
      noDataText="No Maintenance Records Found"
      isFilter={false}
      isLoading={isLoading || (isFetching && !data)}
      error={isError ? 'Could not load maintenance records.' : undefined}
      onRetry={refetch}
      columns={[
        {
          id: 'date',
          label: 'Date',
          align: 'left',
          minWidth: '120px',
          filterType: 'date' as const,
        },
        {
          id: 'serviceType',
          label: 'Servicing Type',
          align: 'left',
          minWidth: '180px',
          render(value, row) {
            return Array.isArray(value) ? value.join(', ') : value || '-';
          },
        },
        {
          id: 'cost',
          label: 'Cost',
          align: 'left',
          minWidth: '120px',
          filterType: 'number' as const,
          render: (value) => `Rs. ${Math.ceil(Number(value || 0)).toLocaleString('en-IN')}`,
        },
        {
          id: 'description',
          label: 'Remarks',
          align: 'left',
          minWidth: '180px',
        },
        {
          id: 'nextDue',
          label: 'Next Due',
          align: 'left',
          minWidth: '120px',
          filterType: 'date' as const,
        },
      ]}
      data={data?.data || []}
    />
  );
}

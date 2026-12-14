import type { IColumn, IParams } from 'src/components/customizabaleTable/types';

import Link from 'next/link';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { RouteStatus } from 'src/enums/route-status';
import CustomDialog from 'src/components/customDialog';
import { useState, useEffect, useReducer } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { useRouter, useSearchParams } from 'next/navigation';
import { Box, Button, Link as MuiLink } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { useGetRoutesQuery } from 'src/redux/transport/vehicle-management/route-management-api';

import ChangeStopStatusForm from './ChangeStopStatusForm';
import { getPlanningError } from '../route-planning-model';
import {
  routesHref,
  routeSetupHref,
  routeSummaryHref,
  routeWorkspaceHref,
} from '../route-planning-paths';

import type { IRoutesData } from './type';

const statusOptions = [
  { label: 'Draft', value: 'Draft' },
  { label: 'Published', value: 'Published' },
  { label: 'Existing route', value: 'Legacy' },
  { label: 'Active', value: 'Active' },
  { label: 'Inactive', value: 'Inactive' },
] as const;

const pageSizes = [10, 25, 50];

export default function RouteTable({
  academicMediumId,
  canEdit,
  onCreate,
}: {
  academicMediumId: string;
  canEdit: boolean;
  onCreate: () => void;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [statusRoute, setStatusRoute] = useState<IRoutesData | null>(null);
  const [, syncStatusFilter] = useReducer((revision: number) => revision + 1, 0);
  const statusFilter = statusOptions.find(({ value }) => value === params.get('status'));
  const selectedStatus = statusFilter?.value;
  const isLegacyStatus = selectedStatus === 'Active' || selectedStatus === 'Inactive';
  const filters: IParams['filters'] = statusFilter
    ? [
        {
          column: 'publicationStatus',
          type: 'equals',
          value: statusFilter.value,
          valueType: 'enum',
          label: 'Status',
          displayValue: statusFilter.label,
        },
      ]
    : [];
  const search = params.get('search') ?? '';
  const requestedPage = Number(params.get('page') ?? 1);
  const pageNumber = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const requestedSize = Number(params.get('size'));
  const pageSize = pageSizes.includes(requestedSize) ? requestedSize : 10;
  const query = useGetRoutesQuery({
    pageNumber,
    pageSize,
    academicMediumId,
    search,
    publicationStatus: isLegacyStatus ? 'Legacy' : selectedStatus,
    ...(isLegacyStatus ? { status: RouteStatus[selectedStatus] } : {}),
  });
  const data = query.currentData;
  const loadError = query.isFetching ? undefined : query.error;
  useEffect(() => {
    if (query.error)
      shikshaMitraToast.error({
        message: getPlanningError(query.error, 'Unable to load routes. Try again.'),
        dedupeKey: 'transport-routes-list',
      });
  }, [query.error]);

  function updateQuery(changes: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    Object.entries(changes).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    router.replace(next.size ? `${routesHref}?${next.toString()}` : routesHref, { scroll: false });
  }

  const columns: IColumn[] = [
    {
      id: 'routeName',
      label: 'Route',
      minWidth: 180,
      rowHeader: true,
      sticky: true,
      stickyPosition: 'left',
      isFilter: false,
      render: (value, row) => (
        <MuiLink
          component={Link}
          href={routeSummaryHref(row.id, params.toString())}
          color="inherit"
        >
          {value}
        </MuiLink>
      ),
    },
    { id: 'routeCode', label: 'Route code', minWidth: 115, isFilter: false },
    { id: 'stops', label: 'Stops', minWidth: 70, isFilter: false },
    {
      id: 'scheduledTripCount',
      label: 'Scheduled trips',
      minWidth: 120,
      isFilter: false,
      render: (value) => value ?? '—',
    },
    { id: 'capacity', label: 'Capacity', minWidth: 90, isFilter: false },
    { id: 'students', label: 'Members', minWidth: 90, isFilter: false },
    {
      id: 'publicationStatus',
      label: 'Status',
      minWidth: 125,
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
      isFilter: true,
      filterType: 'enum',
      enumOptions: [...statusOptions],
      render: (value, row) => {
        if (value === 'Draft') return <Label color="warning">Draft</Label>;
        if (value === 'Published') return <Label color="success">Published</Label>;
        const inactive = row.status === RouteStatus.Inactive || row.status === 'Inactive';
        return (
          <Label color={inactive ? 'default' : 'success'}>{inactive ? 'Inactive' : 'Active'}</Label>
        );
      },
    },
    {
      id: 'actions',
      label: 'Actions',
      align: 'left',
      sticky: true,
      stickyPosition: 'right',
      minWidth: 90,
      isSort: false,
      isFilter: false,
      excludeFromExport: true,
      render: (_, row) => {
        const resumeSetup = canEdit && row.publicationStatus === 'Draft';
        const canChangeLegacyStatus = !row.publicationStatus || row.publicationStatus === 'Legacy';
        return (
          <AdaptiveThreeDotsActions
            actions={[
              {
                id: 'view',
                label: 'View',
                ariaLabel: `View ${row.routeName}`,
                icon: GlobalIcons.eye,
                href: routeSummaryHref(row.id, params.toString()),
              },
              ...(canEdit || canChangeLegacyStatus
                ? [
                    {
                      id: 'edit',
                      label: resumeSetup ? 'Resume setup' : 'Edit',
                      ariaLabel: `${resumeSetup ? 'Resume setup for' : 'Edit'} ${row.routeName}`,
                      icon: GlobalIcons.edit,
                      href: resumeSetup
                        ? routeSetupHref(row.id, params.toString())
                        : `${routeWorkspaceHref(row.id, 'stops', params.toString())}&edit=${canChangeLegacyStatus ? 'legacy' : 'details'}`,
                    },
                  ]
                : []),
              ...(canChangeLegacyStatus
                ? [
                    {
                      id: 'change-status',
                      label: 'Change status',
                      ariaLabel: `Change status for ${row.routeName}`,
                      icon: GlobalIcons.transportServiceDirection,
                      onClick: () => setStatusRoute(row as IRoutesData),
                    },
                  ]
                : []),
            ]}
            directActionLimit={2}
            sx={{ justifyContent: 'flex-end' }}
            moreLabel={`More actions for ${row.routeName}`}
          />
        );
      },
    },
  ];

  return (
    <>
      <CustomizableTable
        tableId="route-management-table"
        tableTitle="Routes"
        columns={columns}
        data={data?.data ?? []}
        isLoading={query.isLoading || (query.isFetching && !data)}
        isRefreshing={query.isFetching && Boolean(data)}
        errorContent={
          loadError ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
              <Button
                size="small"
                color="inherit"
                variant="outlined"
                onClick={() => query.refetch()}
              >
                Retry loading routes
              </Button>
            </Box>
          ) : undefined
        }
        serverSidePagination
        serverSideSearch
        onServerSearch={(value) => {
          if (value.trim() !== search) updateQuery({ search: value.trim(), page: '' });
        }}
        searchTerm={search}
        page={pageNumber - 1}
        rowsPerPage={pageSize}
        rowsPerPageOptions={pageSizes}
        totalCount={data?.totalCount ?? 0}
        onServerPagination={(page, size) => updateQuery({ page: String(page), size: String(size) })}
        serverSideFilter
        filters={filters}
        onServerFilter={(nextFilters) => {
          const value = nextFilters
            .filter(({ column, type }) => column === 'publicationStatus' && type === 'equals')
            .at(-1)?.value;
          const nextStatus = statusOptions.find((option) => option.value === value)?.value;
          if (nextFilters.length > 1 && nextStatus === selectedStatus) syncStatusFilter();
          updateQuery({ status: nextStatus ?? '', page: '' });
        }}
        onClearCriteria={() => updateQuery({ status: '', search: '', page: '' })}
        searchFieldProps={{ placeholder: 'Search routes' }}
        noDataText="No routes have been created."
        emptyAction={
          canEdit && (
            <Button size="small" onClick={onCreate}>
              Create route
            </Button>
          )
        }
        wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
        tableContainerProps={{ sx: { height: 1 } }}
        exportScope="loaded"
        exportLabel="Export page"
      />
      {statusRoute && (
        <CustomDialog
          open
          maxWidth="sm"
          handleClose={() => setStatusRoute(null)}
          title="Change Route Status"
        >
          <Box>
            <ChangeStopStatusForm
              isOpen
              routeData={statusRoute}
              onStatusChange={() => setStatusRoute(null)}
              onClose={() => setStatusRoute(null)}
            />
          </Box>
        </CustomDialog>
      )}
    </>
  );
}

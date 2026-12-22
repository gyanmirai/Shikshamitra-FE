'use client';

import type { AdaptiveThreeDotsAction } from 'src/components/adaptive-three-dots-actions/types';

import { useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Box, Button, Typography } from '@mui/material';
import { useRouter, useSearchParams } from 'next/navigation';
import { TransportStatus } from 'src/enums/trasnport-status';
import { transportPaths } from 'src/constants/transport-menu';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { useGetTransportApplicationsQuery } from 'src/redux/transport/vehicle-management/member-manage-api';

import {
  isReviewable,
  requestStatuses,
  requestStatusColor,
  requestStatusLabel,
} from '../request-workflow';

import type { ITransportApplicationPayload } from '../type';

type Props = {
  academicYearId?: string;
  onView: (row: ITransportApplicationPayload) => void;
  onReview: (row: ITransportApplicationPayload) => void;
  onCancel: (row: ITransportApplicationPayload) => void;
  onChangeStop: (row: ITransportApplicationPayload) => void;
  onTransfer?: (row: ITransportApplicationPayload) => void;
};

const initialCriteria = {
  page: 1,
  pageSize: 10,
  search: '',
};

export default function TransportRequestTable({
  academicYearId,
  onView,
  onReview,
  onCancel,
  onChangeStop,
  onTransfer,
}: Props) {
  const [criteria, setCriteria] = useState(initialCriteria);
  const router = useRouter();
  const params = useSearchParams();
  const requestedStatus = params.get('status');
  const selectedStatus = requestStatuses.find(
    ({ value }) => TransportStatus[value] === requestedStatus
  );
  function updateStatusFilter(status?: TransportStatus) {
    const next = new URLSearchParams(params.toString());
    if (status === undefined) next.delete('status');
    else next.set('status', TransportStatus[status]);
    const query = next.toString();
    router.replace(`${transportPaths.applicationManagement}${query ? `?${query}` : ''}`, {
      scroll: false,
    });
  }
  const query = useGetTransportApplicationsQuery(
    {
      academicYearId,
      pageNumber: criteria.page,
      pageSize: criteria.pageSize,
      search: criteria.search || undefined,
      status: selectedStatus?.value,
    },
    { skip: !academicYearId }
  );
  const page = query.currentData;

  const renderActions = (row: ITransportApplicationPayload) => {
    const actions: AdaptiveThreeDotsAction[] = [
      {
        id: 'view',
        label: 'View request',
        ariaLabel: `View request for ${row.name}`,
        icon: GlobalIcons.eye,
        onClick: () => onView(row),
      },
    ];
    if (isReviewable(row.status)) {
      if (row.applicationType === 2 && !onTransfer)
        return (
          <AdaptiveThreeDotsActions actions={actions} moreLabel={`More actions for ${row.name}`} />
        );
      actions.push(
        {
          id: 'review',
          label: 'Review request',
          ariaLabel: `Review request for ${row.name}`,
          icon: GlobalIcons.edit,
          onClick: () => onReview(row),
        },
        {
          id: 'cancel',
          label: 'Cancel request',
          ariaLabel: `Cancel request for ${row.name}`,
          icon: GlobalIcons.cancel,
          color: 'error.main',
          onClick: () => onCancel(row),
        }
      );
    } else if (row.status === TransportStatus.Approve && row.memberId) {
      actions.push({
        id: 'change-stop',
        label: 'Request stop change',
        ariaLabel: `Request a stop change for ${row.name}`,
        icon: GlobalIcons.transportStops,
        onClick: () => onChangeStop(row),
      });
      if (onTransfer && row.memberType === 0 && row.studentId)
        actions.push({
          id: 'route-transfer',
          label: 'Transfer route',
          ariaLabel: `Transfer route for ${row.name}`,
          icon: GlobalIcons.transportRoute,
          onClick: () => onTransfer(row),
        });
    }

    return (
      <AdaptiveThreeDotsActions actions={actions} moreLabel={`More actions for ${row.name}`} />
    );
  };

  return (
    <Box sx={{ flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' }}>
      <CustomizableTable
        tableId="transport-requests"
        tableTitle="Transport requests"
        wrapperProps={{ sx: { height: 1, minWidth: 0, minHeight: 0 } }}
        tableContainerProps={{ sx: { height: 1, minHeight: 0 } }}
        data={page?.data ?? []}
        serverSidePagination
        onServerPagination={(pageNumber, pageSize) =>
          setCriteria((previous) => ({ ...previous, page: pageNumber, pageSize }))
        }
        page={criteria.page - 1}
        rowsPerPage={criteria.pageSize}
        totalCount={page?.totalCount ?? 0}
        maxServerRowsPerPage={100}
        exportScope="loaded"
        exportLabel="Export page"
        serverSideSearch
        searchFieldProps={{ placeholder: 'Search transport requests' }}
        onServerSearch={(search) =>
          setCriteria((previous) =>
            previous.search === search.trim()
              ? previous
              : { ...previous, search: search.trim(), page: 1 }
          )
        }
        serverSideFilter
        filters={
          selectedStatus
            ? [
                {
                  column: 'status',
                  type: 'equals',
                  value: selectedStatus.value,
                  valueType: 'enum',
                  label: 'Status',
                  displayValue: selectedStatus.label,
                },
              ]
            : []
        }
        onServerFilter={(filters) => {
          const status = filters.find(
            ({ column, type }) => column === 'status' && type === 'equals'
          );
          setCriteria((previous) => ({ ...previous, page: 1 }));
          updateStatusFilter(
            requestStatuses.find(({ value }) => String(value) === String(status?.value))?.value
          );
        }}
        onClearCriteria={() => {
          setCriteria(initialCriteria);
          updateStatusFilter();
        }}
        isLoading={query.isFetching && !page}
        isRefreshing={query.isFetching && Boolean(page)}
        errorContent={
          query.isError && !query.isFetching ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
              <Button
                color="inherit"
                size="small"
                variant="outlined"
                onClick={() => query.refetch()}
              >
                Retry loading requests
              </Button>
            </Box>
          ) : undefined
        }
        noDataText={
          academicYearId
            ? 'No transport requests yet.'
            : 'Select an academic year to view requests.'
        }
        columns={[
          {
            id: 'name',
            label: 'Member',
            minWidth: 150,
            rowHeader: true,
            sticky: true,
            stickyPosition: 'left',
            isFilter: false,
            isSort: false,
          },
          { id: 'grNo', label: 'Member ID', minWidth: 105, isFilter: false, isSort: false },
          {
            id: 'applicationType',
            label: 'Request type',
            minWidth: 130,
            isFilter: false,
            isSort: false,
            render: (value) =>
              Number(value) === 2
                ? 'Route transfer'
                : Number(value) === 1
                  ? 'Stop change'
                  : 'Enrollment',
          },
          {
            id: 'class',
            label: 'Class / role',
            minWidth: 120,
            isFilter: false,
            isSort: false,
            render: (_, raw) => {
              const row = raw as ITransportApplicationPayload;
              return [row.class, row.division].filter(Boolean).join(' ') || row.role || '—';
            },
          },
          {
            id: 'requestedStopName',
            label: 'Stops',
            minWidth: 160,
            isFilter: false,
            isSort: false,
            render: (_, raw) => {
              const row = raw as ITransportApplicationPayload;
              const names = [
                row.assignedPickupStopName ?? row.requestedPickupStopName,
                row.assignedDropStopName ?? row.requestedDropStopName,
              ].filter(Boolean);
              const stops =
                Array.from(new Set(names)).join(' / ') || row.assignedStopName || row.searchStop;
              return (
                <Typography variant="body2" noWrap title={stops}>
                  {stops || '—'}
                </Typography>
              );
            },
          },
          {
            id: 'assignedRouteName',
            label: 'Route',
            minWidth: 140,
            isFilter: false,
            isSort: false,
            render: (_, raw) => {
              const row = raw as ITransportApplicationPayload;
              return row.assignedRouteName || row.preferredRouteName || '—';
            },
          },
          {
            id: 'status',
            label: 'Status',
            minWidth: 105,
            sticky: true,
            stickyPosition: 'right',
            stickyOnMobile: false,
            filterType: 'enum',
            filterOperators: ['equals'],
            enumOptions: requestStatuses,
            isSort: false,
            render: (status) => (
              <Label color={requestStatusColor(status as TransportStatus)}>
                {requestStatusLabel(status as TransportStatus)}
              </Label>
            ),
          },
          {
            id: 'actions',
            label: 'Actions',
            minWidth: 120,
            sticky: true,
            stickyPosition: 'right',
            isSort: false,
            isFilter: false,
            excludeFromExport: true,
            render: (_, row) => renderActions(row as ITransportApplicationPayload),
          },
        ]}
      />
    </Box>
  );
}

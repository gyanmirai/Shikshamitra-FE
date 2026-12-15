import type { RootState } from 'src/redux/store';
import type { IParams } from 'src/components/customizabaleTable/types';

import { useState } from 'react';
import { Box, Button } from '@mui/material';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { useBoolean } from 'src/hooks/use-boolean';
import { useDispatch, useSelector } from 'react-redux';
import CustomDialog from 'src/components/customDialog';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { useGetStopsQuery } from 'src/redux/transport/vehicle-management/stop-management-api';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';

import ChangeStopStatusForm from './ChangeStopStatusForm';
import { StopStatusType, StopStatusOptions } from './type';

import type { IStopData } from './type';

interface StopManagementTableProps {
  onEdit: (data: IStopData) => void;
}

export default function StopManagementTable({ onEdit }: StopManagementTableProps) {
  const { currentMedium } = useSelector((state: RootState) => state.globalState);
  const isDirty = useSelector((state: RootState) => state.confirmPopup.isChanges);
  const dispatch = useDispatch();
  const [criteria, setCriteria] = useState({
    page: 1,
    pageSize: 10,
    search: '',
    status: null as StopStatusType | null,
    zoneId: '',
  });
  const filters: IParams['filters'] = [];
  const statusFilter = StopStatusOptions.find(({ value }) => value === criteria.status);
  if (statusFilter) {
    filters.push({
      column: 'status',
      type: 'equals',
      value: statusFilter.value,
      valueType: 'enum',
      label: 'Status',
      displayValue: statusFilter.label,
    });
  }
  if (criteria.zoneId) {
    filters.push({
      column: 'zone',
      type: 'equals',
      value: criteria.zoneId,
      valueType: 'string',
      label: 'Zone / area',
    });
  }
  const {
    currentData: stopPage,
    isLoading,
    isFetching = false,
    error,
    refetch,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetStopsQuery,
    params: {
      academicMediumId: currentMedium?.id,
      pageNumber: criteria.page,
      pageSize: criteria.pageSize,
      ...(criteria.search ? { search: criteria.search } : {}),
      ...(criteria.status !== null ? { status: criteria.status } : {}),
      ...(criteria.zoneId ? { zoneId: criteria.zoneId } : {}),
    },
    options: { skip: !currentMedium?.id },
    popupConfig: { errorMessage: 'Could not load stops. Try again.' },
  });

  const changeStatusDialog = useBoolean();
  const [selectedStop, setSelectedStop] = useState<IStopData | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const closeStatusDialog = () => {
    changeStatusDialog.onFalse();
    setSelectedStop(null);
    setConfirmDiscard(false);
    dispatch(setIsChanges(false));
  };
  const requestStatusClose = () => {
    if (isDirty) setConfirmDiscard(true);
    else closeStatusDialog();
  };
  const loadError = isFetching ? undefined : error;

  return (
    <>
      <CustomizableTable
        tableId="stop-management-data-table"
        tableTitle="Stops"
        tableContainerProps={{ sx: { height: 1, minHeight: 0 } }}
        wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0 } }}
        serverSideFilter
        filters={filters}
        onServerFilter={(nextFilters) => {
          const status = nextFilters
            .filter(({ column, type }) => column === 'status' && type === 'equals')
            .at(-1)?.value;
          const zone = nextFilters
            .filter(({ column, type }) => column === 'zone' && type === 'equals')
            .at(-1)?.value;
          setCriteria((previous) => ({
            ...previous,
            page: 1,
            status:
              StopStatusOptions.find(({ value }) => String(value) === String(status))?.value ??
              null,
            zoneId: typeof zone === 'string' ? zone.trim() : '',
          }));
        }}
        onClearCriteria={() =>
          setCriteria((previous) => ({
            ...previous,
            page: 1,
            search: '',
            status: null,
            zoneId: '',
          }))
        }
        isLoading={isLoading || (isFetching && !stopPage)}
        isRefreshing={isFetching && Boolean(stopPage)}
        errorContent={
          loadError ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
              <Button size="small" color="inherit" variant="outlined" onClick={() => refetch()}>
                Retry loading stops
              </Button>
            </Box>
          ) : undefined
        }
        noDataText={
          !currentMedium?.id ? 'Select an academic medium to view stops.' : 'No stops yet.'
        }
        searchFieldProps={{ placeholder: 'Search stops' }}
        serverSideSearch
        onServerSearch={(search) =>
          setCriteria((previous) =>
            previous.search === search.trim()
              ? previous
              : { ...previous, page: 1, search: search.trim() }
          )
        }
        serverSidePagination
        onServerPagination={(page, pageSize) =>
          setCriteria((previous) => ({ ...previous, page, pageSize }))
        }
        page={criteria.page - 1}
        rowsPerPage={criteria.pageSize}
        totalCount={stopPage?.totalCount ?? 0}
        maxServerRowsPerPage={100}
        exportScope="loaded"
        exportLabel="Export page"
        columns={[
          {
            id: 'stopName',
            label: 'Stop',
            sticky: true,
            stickyPosition: 'left',
            rowHeader: true,
            minWidth: 130,
            isFilter: false,
          },
          { id: 'landmark', label: 'Landmark', minWidth: 140, isFilter: false },
          {
            id: 'zone',
            label: 'Zone / area',
            minWidth: 100,
            isFilter: true,
            filterType: 'string',
            filterOperators: ['equals'],
            render: (value) => value || '—',
          },
          {
            id: 'approxKmFromSchool',
            label: 'Distance from school',
            minWidth: 127,
            isFilter: false,
            render: (value) => (value == null ? '—' : `${value} km`),
          },
          {
            id: 'routesUsingStop',
            label: 'Routes using stop',
            minWidth: 122,
            isFilter: false,
            render: (value) => value ?? '—',
          },
          {
            id: 'assignedStudents',
            label: 'Assigned students',
            minWidth: 122,
            defaultHidden: true,
            isFilter: false,
          },
          {
            id: 'status',
            label: 'Status',
            minWidth: 96,
            sticky: true,
            stickyPosition: 'right',
            stickyOnMobile: false,
            isFilter: true,
            filterType: 'enum',
            enumOptions: StopStatusOptions,
            render: (value) => (
              <Label color={value === StopStatusType.Active ? 'success' : 'default'}>
                {StopStatusType[value as StopStatusType] ?? 'Unknown'}
              </Label>
            ),
          },
          {
            id: 'action',
            label: 'Actions',
            minWidth: 78,
            sticky: true,
            stickyPosition: 'right',
            isSort: false,
            isFilter: false,
            excludeFromExport: true,
            render(_, row) {
              const stop = row as IStopData;
              return (
                <AdaptiveThreeDotsActions
                  actions={[
                    {
                      id: 'edit',
                      label: 'Edit',
                      ariaLabel: `Edit ${stop.stopName}`,
                      icon: GlobalIcons.edit,
                      onClick: () => onEdit(stop),
                    },
                    {
                      id: 'change-status',
                      label: 'Change status',
                      ariaLabel: `Change status for ${stop.stopName}`,
                      icon: GlobalIcons.transportServiceDirection,
                      onClick: () => {
                        setSelectedStop(stop);
                        changeStatusDialog.onTrue();
                      },
                    },
                  ]}
                  directActionLimit={2}
                  moreLabel={`More actions for ${stop.stopName}`}
                  sx={{ justifyContent: 'flex-end' }}
                />
              );
            },
          },
        ]}
        data={stopPage?.data ?? []}
      />

      <CustomDialog
        open={changeStatusDialog.value}
        handleClose={requestStatusClose}
        title="Change Stop Status"
      >
        {selectedStop && (
          <ChangeStopStatusForm
            isOpen={changeStatusDialog.value}
            onClose={(_, saved) => (saved ? closeStatusDialog() : requestStatusClose())}
            stopData={selectedStop}
          />
        )}
      </CustomDialog>
      {confirmDiscard &&
        renderUnsavedConfirmation(() => setConfirmDiscard(false), closeStatusDialog)}
    </>
  );
}

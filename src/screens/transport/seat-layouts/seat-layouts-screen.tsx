import type { IColumn } from 'src/components/customizabaleTable/types';
import type { SeatLayout, SeatLayoutBody } from 'src/redux/transport/seat-layout-api';

import { useRef, useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { skipToken } from '@reduxjs/toolkit/query';
import { Box, Alert, Button } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import {
  useGetSeatLayoutsQuery,
  useSaveSeatLayoutMutation,
} from 'src/redux/transport/seat-layout-api';
import {
  parseApiProblemDetail,
  isApiProblemCodeMessage,
  isGenericApiProblemMessage,
} from 'src/utils/api-problem-details';

import SeatLayoutEditor from './seat-layout-editor';
import { seatLayoutCapacity } from './seat-layout-model';
import { settingsActionColumn } from '../settings/settings-action-column';
import {
  vehicleSetupStatusOptions,
  useVehicleSetupStatusFilter,
} from '../settings/vehicle-setup-status-filter';

import type { VehicleSettingsCatalogProps } from '../settings/vehicle-settings-screen';

function layoutError(error: unknown) {
  const { errorCode, detail } = parseApiProblemDetail(error);
  if (errorCode === 'TR:Setting:030012') return 'Seat layout name already exists.';
  if (errorCode === 'TR:Setting:030013') return 'Choose an active vehicle type.';
  if (errorCode === 'TR:Setting:030011') return 'Check the seat layout and try again.';
  return !isGenericApiProblemMessage(detail) && !isApiProblemCodeMessage(detail)
    ? detail
    : 'Could not save the seat layout. Try again.';
}

export default function SeatLayoutsScreen({
  yearId,
  canWrite,
  addOpen,
  onCloseAdd,
}: VehicleSettingsCatalogProps) {
  const query = useGetSeatLayoutsQuery(yearId ? { academicYearId: yearId } : skipToken);
  const [save, saveState] = useSaveSeatLayoutMutation();
  const [editor, setEditor] = useState<{
    row: SeatLayout;
    duplicate?: boolean;
    readOnly?: boolean;
  }>();
  const [statusRow, setStatusRow] = useState<SeatLayout>();
  const saving = useRef(false);
  const { filters, onFiltersChange, clearCriteria } = useVehicleSetupStatusFilter('isActive');
  const rows = query.currentData ?? [];
  const closeEditor = () => {
    setEditor(undefined);
    if (addOpen) onCloseAdd();
  };
  const submit = async (body: SeatLayoutBody, id?: string) => {
    if (!yearId || saving.current) return;
    saving.current = true;
    try {
      await save({ academicYearId: yearId, body, id }).unwrap();
      shikshaMitraToast.success({ message: id ? 'Seat layout updated.' : 'Seat layout added.' });
      closeEditor();
      setStatusRow(undefined);
    } catch (error) {
      if ((error as { status?: number })?.status === 409) {
        query.refetch();
        shikshaMitraToast.error({
          message: 'This layout changed. Reopen the latest record before saving.',
        });
      } else shikshaMitraToast.error({ message: layoutError(error) });
    } finally {
      saving.current = false;
    }
  };
  const columns: IColumn[] = [
    { id: 'name', label: 'Layout name', minWidth: 160, rowHeader: true },
    { id: 'vehicleTypeName', label: 'Vehicle type', minWidth: 120 },
    { id: 'configuration', label: 'Configuration', minWidth: 120 },
    { id: 'capacity', label: 'Seating capacity', filterType: 'number', minWidth: 110 },
    {
      id: 'isActive',
      label: 'Status',
      filterType: 'enum',
      enumOptions: vehicleSetupStatusOptions,
      filterValue: (active) => (active ? 'active' : 'inactive'),
      sticky: true,
      stickyPosition: 'right',
      render: (active) => (
        <Label color={active ? 'success' : 'default'}>{active ? 'Active' : 'Inactive'}</Label>
      ),
    },
    {
      id: 'actions',
      label: 'Actions',
      ...settingsActionColumn(canWrite ? 3 : 1),
      sticky: true,
      stickyPosition: 'right',
      render: (_, row) => {
        const layout = row as SeatLayout;
        return (
          <AdaptiveThreeDotsActions
            moreLabel={`More actions for ${layout.name}`}
            actions={
              canWrite
                ? [
                    {
                      id: 'edit',
                      label: 'Edit',
                      icon: GlobalIcons.edit,
                      onClick: () => setEditor({ row: layout }),
                    },
                    {
                      id: 'duplicate',
                      label: 'Duplicate',
                      icon: GlobalIcons.copy,
                      onClick: () => setEditor({ row: layout, duplicate: true }),
                    },
                    {
                      id: 'status',
                      label: layout.isActive ? 'Deactivate' : 'Activate',
                      icon: layout.isActive
                        ? 'mdi:pause-circle-outline'
                        : 'mdi:check-circle-outline',
                      onClick: () => setStatusRow(layout),
                    },
                  ]
                : [
                    {
                      id: 'view',
                      label: 'View',
                      icon: GlobalIcons.eye,
                      onClick: () => setEditor({ row: layout, readOnly: true }),
                    },
                  ]
            }
          />
        );
      },
    },
  ];
  if (!yearId)
    return <Alert severity="info">Select an academic year to manage seat layouts.</Alert>;
  return (
    <Box
      sx={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
    >
      <CustomizableTable
        tableId="transport-seat-layouts"
        tableTitle="Seat Layouts"
        columns={columns}
        data={rows.map((row) => ({
          ...row,
          configuration: `${row.definition.leftSeats}+${row.definition.rightSeats}${row.definition.lastRowSeats !== null ? ` · rear ${row.definition.lastRowSeats}` : ''}`,
          capacity: seatLayoutCapacity(row.definition).physical,
        }))}
        getRowKey={(row) => row.id}
        isLoading={query.isFetching && !query.currentData}
        isRefreshing={query.isFetching && !!query.currentData}
        isSearch
        searchableFields={['name', 'vehicleTypeName']}
        showColumns
        showExport
        showFullScreen
        isPagination
        filters={filters}
        onFiltersChange={onFiltersChange}
        onClearCriteria={clearCriteria}
        noDataText="No seat layouts are configured for this academic year."
        errorContent={
          query.isError ? (
            <Alert
              severity="error"
              action={
                <Button size="small" onClick={() => query.refetch()}>
                  Retry
                </Button>
              }
            >
              Could not load seat layouts.
            </Alert>
          ) : undefined
        }
        wrapperProps={{
          sx: { flex: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' },
        }}
        tableContainerProps={{ sx: { height: 1, minHeight: 0 } }}
      />
      {(editor || (canWrite && addOpen)) && (
        <SeatLayoutEditor
          academicYearId={yearId}
          layouts={rows}
          original={editor?.row}
          duplicate={editor?.duplicate}
          readOnly={editor?.readOnly}
          onClose={closeEditor}
          onSave={submit}
        />
      )}
      {statusRow && (
        <ConfirmDialog
          open
          title={statusRow.isActive ? 'Deactivate Seat Layout' : 'Activate Seat Layout'}
          content={
            statusRow.isActive
              ? `Deactivate ${statusRow.name}? Saved vehicle layouts will remain available.`
              : `Activate ${statusRow.name} for vehicle registration?`
          }
          onClose={() => setStatusRow(undefined)}
          icon="warning"
          action={
            <Button
              color="inherit"
              variant="contained"
              loading={saveState.isLoading}
              startIcon={
                <Iconify
                  icon={
                    statusRow.isActive ? 'mdi:pause-circle-outline' : 'mdi:check-circle-outline'
                  }
                />
              }
              onClick={() =>
                submit(
                  {
                    name: statusRow.name,
                    vehicleTypeId: statusRow.vehicleTypeId,
                    definition: statusRow.definition,
                    isActive: !statusRow.isActive,
                    concurrencyStamp: statusRow.concurrencyStamp,
                  },
                  statusRow.id
                )
              }
            >
              {statusRow.isActive ? 'Deactivate' : 'Activate'}
            </Button>
          }
        />
      )}
    </Box>
  );
}

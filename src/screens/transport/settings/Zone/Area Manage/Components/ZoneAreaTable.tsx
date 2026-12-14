import type { ReactNode } from 'react';
import type { IData, IColumn } from 'src/components/customizabaleTable/types';

import { useMemo } from 'react';
import { Alert, Box, Button } from '@mui/material';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import { settingsActionColumn } from '../../../settings-action-column';
import { vehicleSetupStatusOptions } from '../../../vehicle-setup-status-filter';

import type { IZoneArea } from './type';

type Props = {
  rows: IZoneArea[];
  loading: boolean;
  refreshing: boolean;
  error?: unknown;
  onRetry: () => void;
  emptyAction?: ReactNode;
  onEdit?: (row: IZoneArea) => void;
  onDelete?: (row: IZoneArea) => void;
};

const searchFields = ['zoneName', 'description'];
const cellTextSx = { whiteSpace: 'normal', overflowWrap: 'anywhere' };

export default function ZoneAreaTable({
  rows,
  loading,
  refreshing,
  error,
  onRetry,
  emptyAction,
  onEdit,
  onDelete,
}: Props) {
  const data = useMemo(
    () => rows.map((row) => ({ ...row, zoneName: row.name || row.zoneName })),
    [rows]
  );
  const actionCount = Number(Boolean(onEdit)) + Number(Boolean(onDelete));
  const columns = useMemo<IColumn[]>(
    () => [
      {
        id: 'zoneName',
        label: 'Zone/Area name',
        rowHeader: true,
        minWidth: 150,
        cellSx: cellTextSx,
      },
      {
        id: 'description',
        label: 'Description',
        minWidth: 180,
        cellSx: cellTextSx,
        render: (value?: string) => value?.trim() || '—',
      },
      {
        id: 'isActive',
        label: 'Status',
        width: 100,
        filterType: 'enum',
        enumOptions: vehicleSetupStatusOptions,
        filterValue: (active) => (active == null ? '' : active ? 'active' : 'inactive'),
        render: (active: boolean | undefined) =>
          active == null ? (
            '—'
          ) : (
            <Label color={active ? 'success' : 'default'}>{active ? 'Active' : 'Inactive'}</Label>
          ),
      },
      ...(actionCount
        ? [
            {
              id: 'actions',
              label: 'Actions',
              align: 'right' as const,
              sticky: true,
              stickyPosition: 'right' as const,
              stickyOnMobile: true,
              ...settingsActionColumn(actionCount),
              render: (_value: unknown, row: IData) => {
                const dataRow = row as IZoneArea;
                return (
                  <AdaptiveThreeDotsActions
                    moreLabel={`More actions for ${dataRow.zoneName}`}
                    sx={{ justifyContent: 'flex-end' }}
                    actions={[
                      ...(onEdit
                        ? [
                            {
                              id: 'edit',
                              label: 'Edit',
                              ariaLabel: `Edit ${dataRow.zoneName}`,
                              icon: GlobalIcons.edit,
                              onClick: () => onEdit(dataRow),
                            },
                          ]
                        : []),
                      ...(onDelete
                        ? [
                            {
                              id: 'delete',
                              label: 'Delete',
                              ariaLabel: `Delete ${dataRow.zoneName}`,
                              icon: GlobalIcons.delete,
                              color: 'error.main',
                              onClick: () => onDelete(dataRow),
                            },
                          ]
                        : []),
                    ]}
                  />
                );
              },
            },
          ]
        : []),
    ],
    [actionCount, onDelete, onEdit]
  );

  return (
    <Box sx={{ flex: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <CustomizableTable
        tableId="zone-area-data-table"
        tableTitle="Zone/Area Configuration"
        columns={columns}
        data={data}
        getRowKey={(row) => row.id}
        isLoading={loading}
        isRefreshing={refreshing}
        isSearch
        isFilter={false}
        showColumns
        showExport
        showFullScreen
        isPagination
        searchableFields={searchFields}
        searchFieldProps={{ placeholder: 'Search zones or areas' }}
        noDataText="No zones or areas yet."
        emptyAction={emptyAction}
        errorContent={
          error ? (
            <Alert
              severity="error"
              action={
                <Button size="small" color="inherit" onClick={onRetry}>
                  Retry
                </Button>
              }
            >
              Could not load zones or areas. Try again.
            </Alert>
          ) : undefined
        }
      />
    </Box>
  );
}

'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useSearchParams } from 'src/routes/hooks';
import { shikshaMitraToast } from 'src/components/toast';
import { Box, Stack, Alert, Button } from '@mui/material';
import { useRef, useMemo, useState, useEffect } from 'react';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import CustomizableTable from 'src/components/customizabaleTable';
import { transportVehicleSettings } from 'src/constants/transport-menu';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import SettingDeleteDialog from './setting-delete-dialog';
import VehicleSettingEditor from './vehicle-setting-editor';
import { settingsActionColumn } from './settings-action-column';
import {
  updateListUrl,
  vehicleSetupStatusOptions,
  useVehicleSetupStatusFilter,
} from './vehicle-setup-status-filter';
import {
  settingName,
  settingCopy,
  formatSeatRange,
  isSettingConflict,
  settingStatusBody,
  settingErrorMessage,
} from './vehicle-settings-model';

import type {
  VehicleSettingRow,
  VehicleSettingBody,
  VehicleSettingKind,
} from './vehicle-settings-model';

const emptyRows: VehicleSettingRow[] = [];
const searchFields = ['name'];
const pageSizes = [10, 25, 50, 100];
const defaultPageSize = pageSizes[0];
const activateIcon = 'mdi:check-circle-outline';
const deactivateIcon = 'mdi:pause-circle-outline';

const stickyStatusColumn = { sticky: true, stickyPosition: 'right' as const };
const cellTextSx = { whiteSpace: 'normal', overflowWrap: 'anywhere' };

export type VehicleSettingsCatalogProps = {
  mediumId?: string;
  canWrite: boolean;
  canDelete: boolean;
  addOpen: boolean;
  onCloseAdd: () => void;
};

type Props = VehicleSettingsCatalogProps & {
  kind: VehicleSettingKind;
  query: {
    currentData?: VehicleSettingRow[];
    isFetching: boolean;
    isError: boolean;
    error?: unknown;
    refetch: () => PromiseLike<{ data?: VehicleSettingRow[]; error?: unknown }>;
  };
  onAdd: (body: VehicleSettingBody) => Promise<unknown>;
  onUpdate: (id: string, body: VehicleSettingBody) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
};

export default function VehicleSettingsScreen({
  kind,
  mediumId,
  canWrite,
  canDelete,
  addOpen,
  onCloseAdd,
  query,
  onAdd,
  onUpdate,
  onDelete,
}: Props) {
  const copy = settingCopy[kind];
  const task = transportVehicleSettings[kind];
  const params = useSearchParams();
  const { status, filters, onFiltersChange, clearCriteria } =
    useVehicleSetupStatusFilter('isActive');
  const search = params.get('search') ?? '';
  const pageParam = Number(params.get('page')) - 1;
  const requestedPage = Number.isSafeInteger(pageParam) && pageParam >= 0 ? pageParam : 0;
  const requestedPageSize = Number(params.get('rows'));
  const rowsPerPage = pageSizes.includes(requestedPageSize) ? requestedPageSize : defaultPageSize;
  const [editRow, setEditRow] = useState<VehicleSettingRow | null>(null);
  const editorOpen = addOpen || editRow !== null;
  const [statusRow, setStatusRow] = useState<VehicleSettingRow | null>(null);
  const [deleteRow, setDeleteRow] = useState<VehicleSettingRow | null>(null);
  const [statusError, setStatusError] = useState('');
  const [statusConflict, setStatusConflict] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusReloading, setStatusReloading] = useState(false);
  const statusLock = useRef(false);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<{ id: string; action: 'edit' | 'status' } | null>(null);
  const rows = query.currentData ?? emptyRows;
  const rowData = useMemo(() => rows.map((row) => ({ ...row, name: settingName(row) })), [rows]);
  const page = useMemo(() => {
    if (!requestedPage) return 0;
    const term = search.toLowerCase();
    const matchingRows = rowData.filter(
      ({ name, isActive }) =>
        (!term || name.toLowerCase().includes(term)) &&
        (!status || isActive === (status === 'active'))
    ).length;
    const lastPage = Math.max(0, Math.ceil(matchingRows / rowsPerPage) - 1);
    return Math.min(requestedPage, lastPage);
  }, [requestedPage, rowData, rowsPerPage, search, status]);
  const listReady = Boolean(query.currentData && !query.isFetching && !query.isError);
  useEffect(() => {
    if (listReady && page !== requestedPage) {
      updateListUrl({ page: page ? String(page + 1) : '' }, 'replaceState');
    }
  }, [listReady, page, requestedPage]);

  const closeEditor = () => {
    if (addOpen) onCloseAdd();
    else setEditRow(null);
  };
  const isInitialLoading = Boolean(mediumId && query.isFetching && !query.currentData);

  const columns = useMemo<IColumn[]>(
    () => [
      {
        id: 'name',
        label: copy.nameLabel,
        rowHeader: true,
        minWidth: 145,
        cellSx: cellTextSx,
      },
      ...(kind === 'vehicle'
        ? [
            {
              id: 'approxSittingRange',
              label: 'Approximate seat range',
              minWidth: 150,
              render: formatSeatRange,
            },
          ]
        : []),
      ...(kind === 'servicing'
        ? [
            {
              id: 'defaultServiceIntervalDays',
              label: 'Default service interval',
              minWidth: 175,
              render: (value: unknown) => (typeof value === 'number' ? `${value} days` : '—'),
            },
          ]
        : []),
      ...(kind !== 'vehicle'
        ? [
            {
              id: 'description',
              label: 'Description',
              minWidth: 170,
              cellSx: cellTextSx,
              render: (value: string | null) => value?.trim() || '—',
            },
          ]
        : []),
      {
        id: 'isActive',
        label: 'Status',
        width: 100,
        filterType: 'enum',
        enumOptions: vehicleSetupStatusOptions,
        filterValue: (active) => (active ? 'active' : 'inactive'),
        ...stickyStatusColumn,
        render: (active: boolean) => (
          <Label color={active ? 'success' : 'default'}>{active ? 'Active' : 'Inactive'}</Label>
        ),
      },
      {
        id: 'actions',
        label: 'Actions',
        ...settingsActionColumn(Number(canWrite) * 2 + Number(canDelete)),
        ...stickyStatusColumn,
        stickyOnMobile: true,
        render: (_value, data) => {
          if (!canWrite && !canDelete) return null;
          const row = data as VehicleSettingRow;
          const name = settingName(row);
          const statusAction = row.isActive ? 'Deactivate' : 'Activate';
          return (
            <AdaptiveThreeDotsActions
              moreLabel={`More actions for ${name}`}
              sx={{ justifyContent: 'flex-end' }}
              actions={[
                ...(canWrite
                  ? [
                      {
                        id: 'edit',
                        label: 'Edit',
                        ariaLabel: `Edit ${name}`,
                        icon: GlobalIcons.edit,
                        onClick: () => setEditRow(row),
                      },
                      {
                        id: 'status',
                        label: statusAction,
                        ariaLabel: `${statusAction} ${name}`,
                        icon: row.isActive ? deactivateIcon : activateIcon,
                        onClick: () => {
                          setStatusError('');
                          setStatusConflict(false);
                          setStatusRow(row);
                        },
                      },
                    ]
                  : []),
                ...(canDelete
                  ? [
                      {
                        id: 'delete',
                        label: 'Delete',
                        ariaLabel: `Delete ${name}`,
                        icon: GlobalIcons.delete,
                        color: 'error.main',
                        onClick: () => setDeleteRow(row),
                      },
                    ]
                  : []),
              ]}
            />
          );
        },
      },
    ],
    [canDelete, canWrite, copy.nameLabel, kind]
  );

  useEffect(() => {
    const focus = pendingFocus.current;
    if (!focus || query.isFetching || editorOpen || statusRow || deleteRow) return undefined;
    const frame = requestAnimationFrame(() => {
      const container = workspaceRef.current;
      const row = Array.from(container?.querySelectorAll('[data-vehicle-setting-id]') ?? []).find(
        (item) => item.getAttribute('data-vehicle-setting-id') === focus.id
      );
      const action = row?.querySelector<HTMLElement>(
        `[data-testid="table-action-${focus.action}"], [data-testid="table-action-more"]`
      );
      (
        action ?? container?.querySelector<HTMLInputElement>('input[aria-label="Search table"]')
      )?.focus();
      pendingFocus.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [deleteRow, editorOpen, query.isFetching, statusRow]);

  const reloadRow = async (id: string) => {
    const result = await query.refetch();
    if (result.error) {
      throw new Error(settingErrorMessage(result.error, 'Could not reload the record. Try again.'));
    }
    const latest = result.data?.find((row) => row.id === id);
    if (!latest)
      throw new Error('This record is no longer available. Close the dialog and refresh the list.');
    return latest;
  };

  const save = async (body: VehicleSettingBody, id?: string) => {
    if (id) await onUpdate(id, body);
    else await onAdd(body);
    if (!workspaceRef.current) return;
    if (id) pendingFocus.current = { id, action: 'edit' };
    shikshaMitraToast.success({ message: `${copy.nameLabel} ${id ? 'updated' : 'added'}` });
    closeEditor();
  };

  const updateStatus = async () => {
    if (!statusRow || statusLock.current || statusConflict) return;
    statusLock.current = true;
    setStatusBusy(true);
    setStatusError('');
    try {
      const active = !statusRow.isActive;
      await onUpdate(statusRow.id, settingStatusBody(kind, statusRow, active));
      if (!workspaceRef.current) return;
      pendingFocus.current = { id: statusRow.id, action: 'status' };
      shikshaMitraToast.success({
        message: `${copy.nameLabel} ${active ? 'activated' : 'deactivated'}`,
      });
      setStatusRow(null);
    } catch (error) {
      if (isSettingConflict(error)) {
        setStatusConflict(true);
        setStatusError('This record changed. Reload the latest values before trying again.');
      } else {
        setStatusError(settingErrorMessage(error, 'Could not change the status. Try again.'));
      }
    } finally {
      statusLock.current = false;
      setStatusBusy(false);
    }
  };

  const reloadStatus = async () => {
    if (!statusRow || statusLock.current) return;
    statusLock.current = true;
    setStatusReloading(true);
    try {
      const latest = await reloadRow(statusRow.id);
      setStatusConflict(false);
      setStatusError('');
      if (latest.isActive === statusRow.isActive) setStatusRow(latest);
      else {
        pendingFocus.current = { id: latest.id, action: 'status' };
        setStatusRow(null);
      }
    } catch (error) {
      setStatusError(settingErrorMessage(error, 'Could not reload the record. Try again.'));
    } finally {
      statusLock.current = false;
      setStatusReloading(false);
    }
  };

  const loadError = query.isError && (
    <Alert
      severity="error"
      action={
        <Button size="small" color="inherit" onClick={() => query.refetch()}>
          Retry
        </Button>
      }
    >
      {settingErrorMessage(query.error, `Could not load ${task.title.toLowerCase()}. Try again.`)}
    </Alert>
  );
  const statusAction = statusRow?.isActive ? 'Deactivate' : 'Activate';

  return (
    <Box
      ref={workspaceRef}
      sx={{ height: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}
    >
      {!mediumId ? (
        <Alert severity="info">Select an academic medium to manage these settings.</Alert>
      ) : (
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            minWidth: 0,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <CustomizableTable
            tableId={`transport-settings-${kind}`}
            tableTitle={task.title}
            columns={columns}
            data={rowData}
            getRowKey={(row) => row.id}
            rowProps={(row) => ({ 'data-vehicle-setting-id': row.id })}
            isLoading={isInitialLoading}
            isRefreshing={query.isFetching && !isInitialLoading}
            isSearch
            isFilter={false}
            showColumns
            showExport
            showFullScreen
            isPagination
            searchableFields={searchFields}
            searchFieldProps={{ placeholder: `Search ${task.title.toLowerCase()}` }}
            searchTerm={search}
            page={page}
            rowsPerPage={rowsPerPage}
            rowsPerPageOptions={pageSizes}
            onPaginationChange={(nextPage, nextPageSize) =>
              updateListUrl(
                {
                  page: nextPage ? String(nextPage + 1) : '',
                  rows: nextPageSize === defaultPageSize ? '' : String(nextPageSize),
                },
                'pushState'
              )
            }
            onSearchInputChange={(nextSearch) =>
              updateListUrl({ search: nextSearch, page: '' }, 'replaceState')
            }
            filters={filters}
            onFiltersChange={onFiltersChange}
            onClearCriteria={clearCriteria}
            noDataText={`No ${task.title.toLowerCase()} are configured for this medium yet.`}
            errorContent={loadError}
            wrapperProps={{
              sx: {
                flex: 1,
                minHeight: 0,
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
              },
            }}
            tableContainerProps={{ sx: { height: '100%', minHeight: 0, overflow: 'auto' } }}
          />
        </Box>
      )}
      {canWrite && editorOpen && (
        <VehicleSettingEditor
          kind={kind}
          rows={rows}
          original={editRow ?? undefined}
          onClose={closeEditor}
          onSave={save}
          onReload={reloadRow}
        />
      )}
      {canDelete && deleteRow && (
        <SettingDeleteDialog
          label={copy.title}
          name={settingName(deleteRow)}
          onDelete={async () => {
            await onDelete(deleteRow.id);
            pendingFocus.current = { id: deleteRow.id, action: 'edit' };
          }}
          onClose={() => setDeleteRow(null)}
        />
      )}
      {canWrite && statusRow && (
        <ConfirmDialog
          open
          title={`${statusAction} ${settingName(statusRow)}?`}
          onClose={() => {
            if (!statusLock.current) setStatusRow(null);
          }}
          disableCancel={statusBusy || statusReloading}
          icon={
            <Iconify
              icon={statusRow.isActive ? deactivateIcon : activateIcon}
              width={22}
              sx={{ color: statusRow.isActive ? 'warning.main' : 'success.main' }}
            />
          }
          content={
            <Stack spacing={1.5}>
              <span>
                {statusRow.isActive
                  ? copy.deactivation
                  : 'Staff will be able to select this type again.'}
              </span>
              {statusError && (
                <Alert
                  severity={statusConflict ? 'warning' : 'error'}
                  action={
                    statusConflict && (
                      <Button
                        size="small"
                        color="inherit"
                        loading={statusReloading}
                        onClick={reloadStatus}
                      >
                        Reload record
                      </Button>
                    )
                  }
                >
                  {statusError}
                </Alert>
              )}
            </Stack>
          }
          action={
            <Button
              type="button"
              variant="contained"
              color="inherit"
              loading={statusBusy}
              disabled={statusConflict || statusReloading}
              startIcon={<Iconify icon={statusRow.isActive ? deactivateIcon : activateIcon} />}
              onClick={updateStatus}
            >
              {statusAction}
            </Button>
          }
        />
      )}
    </Box>
  );
}

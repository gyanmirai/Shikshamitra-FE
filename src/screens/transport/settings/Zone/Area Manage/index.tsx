'use client';

import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { useSelector } from 'react-redux';
import { Box, Alert, Button } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { useConfirmWithUndo } from 'src/hooks/useConfirmWithUndo';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { hasGrantedPermission } from 'src/utils/permissions';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { transportPaths, transportPermissions } from 'src/constants/transport-menu';
import {
  vehicleSettingsApi,
  useGetZoneAreaOptionsQuery,
  useDeleteZoneAreaOptionsMutation,
} from 'src/redux/transport/vehicle-management/vehicleSettingsApi';

import ZoneAreaForm from './Components/ZoneForm';
import ZoneAreaTable from './Components/ZoneAreaTable';
import { useTransportSettingsBack } from '../../use-transport-settings-back';

import type { IZoneArea } from './Components/type';

const title = 'Zone/Area Configuration';
const permission = transportPermissions.settings.zoneAreaConfiguration;
const emptyZones: IZoneArea[] = [];

export default function ZoneAreaSettingScreen() {
  const yearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  return <ZoneAreaWorkspace key={yearId ?? ''} yearId={yearId} />;
}

function ZoneAreaWorkspace({ yearId: academicYearId }: { yearId?: string }) {
  const goBack = useTransportSettingsBack();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canWrite = hasGrantedPermission(permissions, `${permission}.Add`);
  const canDelete = hasGrantedPermission(permissions, `${permission}.Delete`);
  const [editor, setEditor] = useState<{ row?: IZoneArea } | null>(null);
  const [deleteRow, setDeleteRow] = useState<IZoneArea | null>(null);
  const query = useGetZoneAreaOptionsQuery(academicYearId ? { academicYearId } : skipToken);
  const rows: IZoneArea[] = query.currentData ?? emptyZones;
  const [removeZone] = useDeleteZoneAreaOptionsMutation();
  const { confirmWithUndo } = useConfirmWithUndo<IZoneArea>();
  const onAdd = canWrite && academicYearId ? () => setEditor({}) : undefined;

  const addButton = onAdd && (
    <Button
      type="button"
      size="small"
      variant="contained"
      color="inherit"
      startIcon={<Iconify icon={GlobalIcons.addIcon} />}
      onClick={onAdd}
    >
      Add Zone/Area
    </Button>
  );

  const confirmDelete = () => {
    if (!canDelete || !academicYearId || !deleteRow) return;
    const row = deleteRow;
    const scope = { academicYearId };
    confirmWithUndo({
      item: row,
      message: `${row.name || row.zoneName} removed.`,
      onOptimisticRemove: (dispatch, setIndex) => {
        dispatch(
          vehicleSettingsApi.util.updateQueryData(
            'getZoneAreaOptions',
            scope,
            (draft: IZoneArea[]) => {
              const index = draft.findIndex((zone) => zone.id === row.id);
              if (index < 0) return;
              setIndex(index);
              draft.splice(index, 1);
            }
          )
        );
      },
      onUndoRestore: (dispatch, index) => {
        dispatch(
          vehicleSettingsApi.util.updateQueryData(
            'getZoneAreaOptions',
            scope,
            (draft: IZoneArea[]) => {
              if (index >= 0 && !draft.some((zone) => zone.id === row.id)) {
                draft.splice(index, 0, row);
              }
            }
          )
        );
      },
      onCommit: async () => {
        try {
          await removeZone({ ...scope, zoneAreaId: row.id }).unwrap();
        } catch (error) {
          shikshaMitraToast.error({ message: parseApiProblemDetail(error).detail });
          throw error;
        }
      },
    });
    setDeleteRow(null);
  };

  return (
    <Box sx={{ height: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <CustomBreadcrumbs
        heading={title}
        layout="inline"
        isBack
        onBack={goBack}
        description="Manage the zones and areas used to group transport stops."
        links={[
          { name: 'Transport', href: transportPaths.dashboard },
          { name: 'Settings', href: transportPaths.settings.root },
          { name: title },
        ]}
        action={addButton}
      />

      {academicYearId ? (
        <ZoneAreaTable
          rows={rows}
          loading={query.isFetching && !query.currentData}
          refreshing={query.isFetching && Boolean(query.currentData)}
          error={query.isError ? query.error : undefined}
          onRetry={query.refetch}
          onEdit={canWrite ? (row) => setEditor({ row }) : undefined}
          onDelete={canDelete ? setDeleteRow : undefined}
        />
      ) : (
        <Alert severity="info">
          Select an academic year in the top bar to manage zones and areas.
        </Alert>
      )}

      {editor && academicYearId && canWrite && (
        <ZoneAreaForm
          academicYearId={academicYearId}
          editData={editor.row}
          rows={rows}
          onClose={() => setEditor(null)}
        />
      )}

      {deleteRow && canDelete && (
        <ConfirmDialog
          open
          compactBody
          title="Delete Zone/Area?"
          icon={<Iconify icon={GlobalIcons.delete} sx={{ color: 'error.main' }} />}
          onClose={() => setDeleteRow(null)}
          content={
            <>
              Delete <strong>{deleteRow.name || deleteRow.zoneName}</strong>?
            </>
          }
          action={
            <Button
              type="button"
              size="small"
              variant="contained"
              color="error"
              startIcon={<Iconify icon={GlobalIcons.delete} />}
              onClick={confirmDelete}
            >
              Delete
            </Button>
          }
        />
      )}
    </Box>
  );
}

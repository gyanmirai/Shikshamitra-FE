'use client';

import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { skipToken } from '@reduxjs/toolkit/query';
import { Box, Alert, Button } from '@mui/material';
import { hasGrantedPermission } from 'src/utils/permissions';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { transportPaths, transportPermissions } from 'src/constants/transport-menu';
import {
  useGetZoneAreaOptionsQuery,
  useDeleteZoneAreaOptionsMutation,
} from 'src/redux/transport/vehicle-management/vehicleSettingsApi';

import ZoneAreaForm from './Components/ZoneForm';
import ZoneAreaTable from './Components/ZoneAreaTable';
import SettingDeleteDialog from '../../setting-delete-dialog';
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
  const onAdd = canWrite && academicYearId ? () => setEditor({}) : undefined;

  const addButton = onAdd && (
    <Button
      type="button"
      size="small"
      variant="contained"
      color="inherit"
      aria-label="Add Zone/Area"
      startIcon={<Iconify icon={GlobalIcons.addIcon} />}
      onClick={onAdd}
    >
      Zone/Area
    </Button>
  );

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

      {deleteRow && canDelete && academicYearId && (
        <SettingDeleteDialog
          label="Zone/Area"
          target={{ id: deleteRow.id, kind: 'zone-area', academicYearId }}
          onDelete={(concurrencyStamp) =>
            removeZone({ zoneAreaId: deleteRow.id, academicYearId, concurrencyStamp }).unwrap()
          }
          onListRefresh={query.refetch}
          onClose={() => setDeleteRow(null)}
        />
      )}
    </Box>
  );
}

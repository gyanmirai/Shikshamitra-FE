'use client';

import type { RequiredVehicleDocumentBody } from 'src/redux/transport/vehicle-management/vehicleSettingsApi';

import { useState } from 'react';
import { Box, Alert, Button } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import {
  useGetRequiredVehicleDocumentsQuery,
  useAddRequiredVehicleDocumentMutation,
  useDeleteRequiredVehicleDocumentMutation,
  useUpdateRequiredVehicleDocumentMutation,
} from 'src/redux/transport/vehicle-management/vehicleSettingsApi';

import SettingDeleteDialog from '../setting-delete-dialog';
import { settingErrorMessage } from '../vehicle-settings-model';
import VehicleDocumentForm from './Components/VehicleDocumentForm';
import VehicleDocumentTable from './Components/VehicleDocumentTable';

import type { IVehicleDocument } from './Components/type';
import type { VehicleSettingsCatalogProps } from '../vehicle-settings-screen';

export default function VehicleDocumentWorkspace({
  yearId: academicYearId,
  canWrite,
  canDelete,
  addOpen,
  onCloseAdd,
}: VehicleSettingsCatalogProps) {
  const args = { academicYearId };
  const [editRecord, setEditRecord] = useState<IVehicleDocument | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<IVehicleDocument | null>(null);
  const [addDocument] = useAddRequiredVehicleDocumentMutation();
  const [updateDocument] = useUpdateRequiredVehicleDocumentMutation();
  const [deleteDocument] = useDeleteRequiredVehicleDocumentMutation();
  const query = useGetRequiredVehicleDocumentsQuery(args, { skip: !academicYearId });

  const saveDocument = async (body: RequiredVehicleDocumentBody) => {
    if (!canWrite || !academicYearId) return;
    if (editRecord) {
      await updateDocument({ documentId: editRecord.id, academicYearId, body }).unwrap();
    } else {
      await addDocument({ academicYearId, body }).unwrap();
    }
    shikshaMitraToast.success({
      message: editRecord ? 'Vehicle document updated.' : 'Vehicle document added.',
    });
  };

  return (
    <Box sx={{ height: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      {!academicYearId ? (
        <Alert severity="info">Select an academic year to manage vehicle documents.</Alert>
      ) : (
        <VehicleDocumentTable
          data={query.currentData}
          isLoading={query.isFetching && !query.currentData}
          isRefreshing={query.isFetching && Boolean(query.currentData)}
          errorContent={
            query.isError && (
              <Alert
                severity="error"
                action={
                  <Button size="small" color="inherit" onClick={query.refetch}>
                    Retry
                  </Button>
                }
              >
                {settingErrorMessage(query.error, 'Could not load vehicle documents. Try again.')}
              </Alert>
            )
          }
          onEdit={canWrite ? setEditRecord : undefined}
          onDelete={canDelete ? setDeleteTarget : undefined}
        />
      )}
      {canWrite && (addOpen || editRecord) && (
        <VehicleDocumentForm
          key={editRecord?.id ?? 'new'}
          editData={editRecord}
          onClose={() => {
            if (addOpen) onCloseAdd();
            else setEditRecord(null);
          }}
          onSave={saveDocument}
        />
      )}
      {canDelete && academicYearId && deleteTarget && (
        <SettingDeleteDialog
          label="Vehicle Document"
          target={{ id: deleteTarget.id, kind: 'vehicle-document', academicYearId }}
          onDelete={(concurrencyStamp) =>
            deleteDocument({
              documentId: deleteTarget.id,
              academicYearId,
              concurrencyStamp,
            }).unwrap()
          }
          onListRefresh={query.refetch}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </Box>
  );
}

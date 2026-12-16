import type { IColumn } from 'src/components/customizabaleTable/types';
import type { VehicleDocument } from 'src/redux/transport/vehicle-management/vehicle-management-api';

import { useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Box, Typography } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import {
  useUploadVehicleDocumentMutation,
  useUpdateVehicleDocumentMutation,
  useLazyDownloadVehicleDocumentQuery,
} from 'src/redux/transport/vehicle-management/vehicle-management-api';

import VehicleDocumentEditor from '../VehicleFormComponent/vehicle-document-editor';
import {
  showVehicleDocument,
  getVehicleDocumentStatus,
  buildVehicleDocumentUpload,
  getVehicleDocumentSaveError,
} from '../VehicleFormComponent/vehicle-documents';

import type { VehicleDocumentDraft } from '../Components/type';

export type VehicleDocumentsState = {
  currentData?: VehicleDocument[];
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  refetch: () => unknown;
};

type Props = {
  academicMediumId: string;
  vehicleId: string;
  documents: VehicleDocumentsState;
  canUpdateVehicle: boolean;
  inRegistration?: boolean;
  onDocumentSaved?: () => void;
};

export default function VehicleDocumentsPanel({
  academicMediumId,
  vehicleId,
  documents,
  canUpdateVehicle,
  inRegistration = false,
  onDocumentSaved,
}: Props) {
  const [activeDocument, setActiveDocument] = useState<VehicleDocument>();
  const [upload] = useUploadVehicleDocumentMutation();
  const [replace] = useUpdateVehicleDocumentMutation();
  const [download, { isFetching: isDownloading }] = useLazyDownloadVehicleDocumentQuery();
  const scope = { vehicleId, academicMediumId };

  async function openFile(row: VehicleDocument, view: boolean) {
    try {
      const file = await download({ ...scope, documentId: row.id }).unwrap();
      showVehicleDocument(file, row.fileName || row.name, view);
    } catch {
      shikshaMitraToast.error({ message: `Could not open ${row.name}. Try again.` });
    }
  }

  async function saveDocument(draft: VehicleDocumentDraft) {
    const body = buildVehicleDocumentUpload(draft.requiredDocumentId, draft.file);
    try {
      if (draft.id) {
        await replace({ ...scope, documentId: draft.id, body }).unwrap();
      } else {
        await upload({ ...scope, body }).unwrap();
      }
      setActiveDocument(undefined);
      onDocumentSaved?.();
      if (!inRegistration) {
        shikshaMitraToast.success({
          message: draft.id ? 'Document replaced.' : 'Document uploaded.',
        });
      }
    } catch (error) {
      shikshaMitraToast.error({ message: getVehicleDocumentSaveError(error) });
    }
  }

  const columns: IColumn[] = [
    {
      id: 'name',
      label: 'Document',
      rowHeader: true,
      minWidth: 175,
      render: (_value, row) => (
        <Box>
          <Typography variant="body2">{row.name}</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            {row.isRequired ? 'Required' : 'Optional'}
            {row.fileName && ` · ${row.fileName}`}
          </Typography>
        </Box>
      ),
    },
    {
      id: 'status',
      label: 'Status',
      minWidth: 118,
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
      isSort: false,
      isFilter: false,
      render: (_value, data) => {
        const row = data as VehicleDocument;
        const status = getVehicleDocumentStatus(row);
        return <Label color={status.color}>{status.label}</Label>;
      },
    },
    {
      id: 'actions',
      label: 'Actions',
      minWidth: 124,
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
      isSort: false,
      isFilter: false,
      excludeFromExport: true,
      render: (_value, data) => {
        const row = data as VehicleDocument;
        const uploaded = row.status === 'Uploaded';
        const fileAction = uploaded ? 'Replace' : 'Upload';
        return (
          <AdaptiveThreeDotsActions
            moreLabel={`More actions for ${row.name}`}
            actions={[
              ...(uploaded
                ? [
                    {
                      id: 'view',
                      label: 'View',
                      ariaLabel: `View ${row.name}`,
                      icon: GlobalIcons.eye,
                      disabled: isDownloading,
                      onClick: () => openFile(row, true),
                    },
                    {
                      id: 'download',
                      label: 'Download',
                      ariaLabel: `Download ${row.name}`,
                      icon: GlobalIcons.download,
                      disabled: isDownloading,
                      onClick: () => openFile(row, false),
                    },
                  ]
                : []),
              ...(canUpdateVehicle
                ? [
                    {
                      id: 'file',
                      label: fileAction,
                      ariaLabel: `${fileAction} ${row.name}`,
                      icon: GlobalIcons.upload,
                      onClick: () => setActiveDocument(row),
                    },
                  ]
                : []),
            ]}
          />
        );
      },
    },
  ];

  return (
    <>
      <CustomizableTable
        tableId={inRegistration ? 'vehicle-documents-editor' : 'vehicle-profile-documents'}
        tableTitle="Vehicle documents"
        noDataText="No document types are configured."
        isLoading={documents.isLoading || (documents.isFetching && !documents.currentData)}
        isRefreshing={Boolean(documents.isFetching && documents.currentData)}
        refreshIndicator="circular"
        error={documents.isError ? 'Could not load the vehicle documents.' : undefined}
        onRetry={documents.refetch}
        isFilter={false}
        columns={columns}
        data={documents.currentData ?? []}
        getRowKey={(row) => row.requiredDocumentId}
        isPagination={!inRegistration}
      />
      {canUpdateVehicle && activeDocument && (
        <VehicleDocumentEditor
          document={activeDocument}
          onStage={(draft) => saveDocument(draft)}
          onClose={() => setActiveDocument(undefined)}
          saveImmediately
          submitLabel={inRegistration ? 'Apply' : undefined}
        />
      )}
    </>
  );
}

import type { FormikProps } from 'formik';
import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { VehicleDocument } from 'src/redux/transport/vehicle-management/vehicle-management-api';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { skipToken } from '@reduxjs/toolkit/query';
import { Box, Alert, Typography } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionCard } from 'src/components/form-section-card';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import {
  useGetVehicleDocumentsQuery,
  useLazyDownloadVehicleDocumentQuery,
} from 'src/redux/transport/vehicle-management/vehicle-management-api';

import VehicleDocumentEditor from './vehicle-document-editor';
import { getVehicleDocumentStatus } from './vehicle-documents';

import type { IVehiclePayload, VehicleDocumentDraft } from '../Components/type';

type Props = { formik: FormikProps<IVehiclePayload>; vehicleId: string | null };
type DocumentRow = VehicleDocument & { draft?: VehicleDocumentDraft };
export type VehicleDocumentStepStatus = {
  documentErrors?: Record<string, string>;
};

const VehicleDocumentsStep = ({ formik, vehicleId }: Props) => {
  const academicMediumId = useSelector((state: RootState) => state.globalState.currentMedium?.id);
  const scope = academicMediumId && vehicleId ? { academicMediumId, vehicleId } : undefined;
  const { currentData, isLoading, isFetching, isError, refetch } = useGetVehicleDocumentsQuery(
    scope ?? skipToken
  );
  const [download, { isFetching: isDownloading }] = useLazyDownloadVehicleDocumentQuery();
  const [activeDocument, setActiveDocument] = useState<VehicleDocument>();
  const [fileError, setFileError] = useState<string>();
  const drafts = formik.values.documents ?? [];
  const byDocumentType = new Map(drafts.map((draft) => [draft.requiredDocumentId, draft]));
  const rows = currentData?.map((document) => ({
    ...document,
    draft: byDocumentType.get(document.requiredDocumentId),
  }));
  const { documentErrors = {} } = (formik.status ?? {}) as VehicleDocumentStepStatus;

  function replaceDraft(requiredDocumentId: string, draft?: VehicleDocumentDraft) {
    const filtered = drafts.filter((row) => row.requiredDocumentId !== requiredDocumentId);
    formik.setFieldValue('documents', draft ? [...filtered, draft] : filtered);
    const remainingErrors = { ...documentErrors };
    delete remainingErrors[requiredDocumentId];
    formik.setStatus({ documentErrors: remainingErrors });
  }

  async function openFile(row: DocumentRow, view: boolean) {
    if (!scope) return;
    setFileError(undefined);
    try {
      const file = row.draft?.file ?? (await download({ ...scope, documentId: row.id }).unwrap());
      const url = URL.createObjectURL(file);
      if (view) {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        const link = window.document.createElement('a');
        link.href = url;
        link.download = row.draft?.file?.name || row.fileName || row.name;
        link.click();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      setFileError(`Could not open ${row.name}. Try again.`);
    }
  }

  const columns: IColumn[] = [
    {
      id: 'name',
      label: 'Document',
      rowHeader: true,
      minWidth: 180,
      render: (_value, data) => {
        const row = data as DocumentRow;
        return (
          <Box>
            <Typography variant="body2">{row.name}</Typography>
            <Typography
              variant="caption"
              sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}
            >
              {row.draft?.file?.name || row.fileName || (row.isRequired ? 'Required' : 'Optional')}
            </Typography>
          </Box>
        );
      },
    },
    {
      id: 'status',
      label: 'Status',
      minWidth: 150,
      isSort: false,
      isFilter: false,
      render: (_value, data) => {
        const row = data as DocumentRow;
        const status = getVehicleDocumentStatus(row, Boolean(row.draft));
        const error = documentErrors[row.requiredDocumentId];
        return (
          <Box>
            <Label color={status.color}>{status.label}</Label>
            {error && (
              <Typography
                display="block"
                variant="caption"
                role="alert"
                sx={{ color: 'error.main' }}
              >
                {error}
              </Typography>
            )}
          </Box>
        );
      },
    },
    {
      id: 'actions',
      label: 'Actions',
      minWidth: 122,
      sticky: true,
      stickyPosition: 'right',
      isFilter: false,
      isSort: false,
      excludeFromExport: true,
      render: (_value, data) => {
        const row = data as DocumentRow;
        const uploaded = row.status === 'Uploaded';
        const fileAction = uploaded || row.draft?.file ? 'Replace document' : 'Select document';
        const hasFile = uploaded || Boolean(row.draft?.file);
        return (
          <AdaptiveThreeDotsActions
            moreLabel={`More actions for ${row.name}`}
            actions={[
              {
                id: 'file',
                label: fileAction,
                ariaLabel: `${fileAction} for ${row.name}`,
                icon: 'mdi:file-upload-outline',
                onClick: () => setActiveDocument(row),
              },
              ...(hasFile
                ? [
                    {
                      id: 'view',
                      label: 'View document',
                      ariaLabel: `View document for ${row.name}`,
                      icon: 'mdi:eye-outline',
                      disabled: isDownloading,
                      onClick: () => openFile(row, true),
                    },
                    {
                      id: 'download',
                      label: 'Download document',
                      ariaLabel: `Download document for ${row.name}`,
                      icon: 'mdi:download-outline',
                      disabled: isDownloading,
                      onClick: () => openFile(row, false),
                    },
                  ]
                : []),
              ...(row.draft
                ? [
                    {
                      id: 'discard',
                      label: 'Discard changes',
                      ariaLabel: `Discard changes to ${row.name}`,
                      icon: 'mdi:undo',
                      onClick: () => replaceDraft(row.requiredDocumentId),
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
    <FormSectionCard icon="mdi:file-document-multiple-outline" title="Vehicle Documents">
      {!scope && <Alert severity="info">Save the vehicle before adding documents.</Alert>}
      {fileError && <Alert severity="error">{fileError}</Alert>}
      {scope && (
        <CustomizableTable
          tableId="vehicle-documents-editor"
          tableTitle="Vehicle documents"
          noDataText="No document types are configured."
          columns={columns}
          data={rows ?? []}
          getRowKey={(row) => row.requiredDocumentId}
          error={isError ? 'Could not load the vehicle documents.' : undefined}
          onRetry={refetch}
          isFilter={false}
          isLoading={isLoading || (isFetching && !currentData)}
          isRefreshing={Boolean(isFetching && currentData)}
          isPagination={false}
        />
      )}
      {activeDocument && (
        <VehicleDocumentEditor
          document={activeDocument}
          draft={byDocumentType.get(activeDocument.requiredDocumentId)}
          onClose={() => setActiveDocument(undefined)}
          onStage={(draft) => {
            replaceDraft(draft.requiredDocumentId, draft);
            setActiveDocument(undefined);
          }}
        />
      )}
    </FormSectionCard>
  );
};

export default VehicleDocumentsStep;

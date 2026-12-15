import type { FormikProps } from 'formik';
import type { RootState } from 'src/redux/store';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { VehicleDocument } from 'src/redux/transport/vehicle-management/vehicle-management-api';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { skipToken } from '@reduxjs/toolkit/query';
import { Box, Alert, Typography } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionCard } from 'src/components/form-section-card';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import {
  useGetVehicleDocumentsQuery,
  useLazyDownloadVehicleDocumentQuery,
} from 'src/redux/transport/vehicle-management/vehicle-management-api';

import VehicleDocumentEditor from './vehicle-document-editor';
import { showVehicleDocument, getVehicleDocumentStatus } from './vehicle-documents';

import type { IVehiclePayload, VehicleDocumentDraft } from '../Components/type';

type Props = {
  formik: Pick<FormikProps<IVehiclePayload>, 'setStatus' | 'status'> & {
    values: Pick<IVehiclePayload, 'documents'>;
    setFieldValue: (field: 'documents', value: VehicleDocumentDraft[]) => void;
  };
  vehicleId: string | null;
};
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
    try {
      const file = row.draft?.file ?? (await download({ ...scope, documentId: row.id }).unwrap());
      showVehicleDocument(file, row.draft?.file?.name || row.fileName || row.name, view);
    } catch {
      shikshaMitraToast.error({ message: `Could not open ${row.name}. Try again.` });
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
        const fileName = row.draft?.file.name || row.fileName;
        const error = documentErrors[row.requiredDocumentId];
        return (
          <Box>
            <Typography variant="body2">{row.name}</Typography>
            <Typography
              variant="caption"
              sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}
            >
              {row.isRequired ? 'Required' : 'Optional'}
              {fileName && ` · ${fileName}`}
            </Typography>
            {error && (
              <Typography display="block" variant="caption" role="alert" color="error.main">
                {error}
              </Typography>
            )}
          </Box>
        );
      },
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
        const row = data as DocumentRow;
        const status = getVehicleDocumentStatus(row, Boolean(row.draft));
        return <Label color={status.color}>{status.label}</Label>;
      },
    },
    {
      id: 'actions',
      label: 'Actions',
      minWidth: 122,
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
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
                icon: GlobalIcons.upload,
                onClick: () => setActiveDocument(row),
              },
              ...(hasFile
                ? [
                    {
                      id: 'view',
                      label: 'View document',
                      ariaLabel: `View document for ${row.name}`,
                      icon: GlobalIcons.eye,
                      disabled: isDownloading,
                      onClick: () => openFile(row, true),
                    },
                    {
                      id: 'download',
                      label: 'Download document',
                      ariaLabel: `Download document for ${row.name}`,
                      icon: GlobalIcons.download,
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
                      icon: GlobalIcons.restore,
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
    <FormSectionCard
      icon="mdi:file-document-multiple-outline"
      title="Vehicle Documents"
      descriptionTooltip="Selected files are uploaded when you choose Save & next."
    >
      {!scope && <Alert severity="info">Save the vehicle before adding documents.</Alert>}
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

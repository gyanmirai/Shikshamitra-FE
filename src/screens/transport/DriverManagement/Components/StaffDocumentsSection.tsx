import type {
  StaffDocumentScope,
  StaffDocumentRequirement,
  useGetTransportStaffEmployeeDocumentsQuery,
} from 'src/redux/transport/vehicle-management/driver-conductor-api';

import { useId } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import CustomUpload from 'src/components/custom-upload';
import { shikshaMitraToast } from 'src/components/toast';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Stack, Alert, Button, Skeleton, Typography } from '@mui/material';
import { useLazyGetTransportStaffEmployeeDocumentFileQuery } from 'src/redux/transport/vehicle-management/driver-conductor-api';

import { getStaffDocumentExtensions } from './staff-document-upload';
import { showVehicleDocument } from '../../VehicleManagements/VehicleFormComponent/vehicle-documents';

type Props = {
  scope?: StaffDocumentScope;
  query: ReturnType<typeof useGetTransportStaffEmployeeDocumentsQuery>;
  files: Record<string, File | undefined>;
  fileErrors: Record<string, string | undefined>;
  busy: boolean;
  onFileChange: (document: StaffDocumentRequirement, file?: File) => void;
  onFileReject: (document: StaffDocumentRequirement, message: string) => void;
};

export default function StaffDocumentsSection({
  scope,
  query,
  files,
  fileErrors,
  busy,
  onFileChange,
  onFileReject,
}: Props) {
  const sectionId = useId();
  const [loadFile, { isFetching: loadingFile }] =
    useLazyGetTransportStaffEmployeeDocumentFileQuery();
  const { currentData, isFetching, isError, refetch } = query;
  const requirements: StaffDocumentRequirement[] = currentData?.documents ?? [];
  const canUpload = Boolean(currentData?.canUpload);
  const hasMissing = requirements.some((document) => document.status === 'Missing');

  async function previewFile(requirement: StaffDocumentRequirement) {
    if (!scope) return;
    try {
      const file = await loadFile({
        ...scope,
        documentTypeId: requirement.documentTypeId,
      }).unwrap();
      showVehicleDocument(file, requirement.fileName || requirement.name, true);
    } catch {
      shikshaMitraToast.error({ message: `Could not open ${requirement.name}. Try again.` });
    }
  }

  return (
    <FormSectionCard
      icon={GlobalIcons.doc}
      title="Documents"
      descriptionTooltip="Documents are stored in the employee’s HR Staff Documents."
    >
      {!scope && (
        <Typography variant="body2" color="text.secondary">
          Select an employee to check their documents.
        </Typography>
      )}
      {scope && isFetching && !currentData && (
        <Stack spacing={1} aria-label="Loading staff documents" aria-busy>
          <Skeleton variant="rounded" height={48} />
          <Skeleton variant="rounded" height={48} />
        </Stack>
      )}
      {scope && isError && (
        <Alert
          severity="error"
          variant="outlined"
          action={
            <Button size="small" color="inherit" disabled={busy || isFetching} onClick={refetch}>
              Retry
            </Button>
          }
        >
          Could not check staff documents. Refresh the list before selecting files.
        </Alert>
      )}
      {scope && currentData && !isError && requirements.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          No documents are configured for this role.
        </Typography>
      )}
      {scope &&
        !isError &&
        requirements.map((document) => {
          const { documentTypeId } = document;
          const onFile = document.status === 'OnFile';
          const labelId = `${sectionId}-${documentTypeId}`;
          const extensions = getStaffDocumentExtensions(document);
          const maxSizeMb = document.maxFileSizeBytes / (1024 * 1024);
          const file = files[documentTypeId];

          return (
            <Stack
              component="section"
              aria-labelledby={labelId}
              sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}
              key={documentTypeId}
              spacing={1}
            >
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                gap={1}
                flexWrap="wrap"
              >
                <Box>
                  <Typography id={labelId} variant="subtitle2">
                    {document.name}
                  </Typography>
                  {onFile && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ overflowWrap: 'anywhere' }}
                    >
                      {document.fileName || 'From HR Staff Documents'}
                    </Typography>
                  )}
                </Box>
                <Stack direction="row" alignItems="center" spacing={0.75}>
                  <Label color={onFile ? 'success' : document.isRequired ? 'warning' : 'default'}>
                    {onFile ? 'On file' : file ? 'Ready to upload' : 'Missing'}
                  </Label>
                  {onFile && currentData?.canPreview && document.documentId && (
                    <Button
                      size="small"
                      color="inherit"
                      aria-label={`Preview ${document.name}`}
                      disabled={busy || loadingFile}
                      onClick={() => previewFile(document)}
                    >
                      Preview
                    </Button>
                  )}
                </Stack>
              </Stack>
              {!onFile && canUpload && (
                <CustomUpload
                  multiple={false}
                  value={file}
                  accept={extensions.join(',')}
                  maxFileSizeMb={maxSizeMb}
                  propertyPr={`${extensions.map((extension) => extension.slice(1).toUpperCase()).join(', ')} · Up to ${maxSizeMb} MB`}
                  primaryText="Choose file or drag and drop"
                  disabled={busy || isFetching}
                  onChange={(selection) =>
                    onFileChange(document, selection instanceof File ? selection : undefined)
                  }
                  onReject={(message) => onFileReject(document, message)}
                  showRejectionToast={false}
                  error={fileErrors[documentTypeId]}
                  dragProps={{ 'aria-labelledby': labelId }}
                />
              )}
            </Stack>
          );
        })}
      {scope && !isError && hasMissing && (
        <Typography variant="body2" color="text.secondary">
          {canUpload
            ? 'You can save and upload missing documents later.'
            : 'An authorised staff member can upload the missing documents later.'}
        </Typography>
      )}
    </FormSectionCard>
  );
}

import type { VehicleDocument } from 'src/redux/transport/vehicle-management/vehicle-management-api';

import * as yup from 'yup';
import { useId } from 'react';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomUpload from 'src/components/custom-upload';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Button, FormLabel, DialogActions } from '@mui/material';
import { useFormikErrorFocus } from 'src/hooks/use-formik-error-focus';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { DocumentType, convertFileAcceptType } from 'src/enums/documnet-type';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

import type { VehicleDocumentDraft } from '../Components/type';

type Props = {
  document: VehicleDocument;
  draft?: VehicleDocumentDraft;
  onClose: () => void;
  onStage: (draft: VehicleDocumentDraft) => void | Promise<void>;
  saveImmediately?: boolean;
  submitLabel?: string;
};

export default function VehicleDocumentEditor({
  document,
  draft,
  onClose,
  onStage,
  saveImmediately = false,
  submitLabel,
}: Props) {
  const fileLabelId = useId();
  const configuredFormats = (document.acceptedFormats ?? []).filter(
    (format) => typeof DocumentType[format] === 'string'
  );
  const formats = configuredFormats.length
    ? configuredFormats
    : [DocumentType.Pdf, DocumentType.Jpg, DocumentType.Jpeg, DocumentType.Png];
  const formatLabels = formats.map((format) => DocumentType[format].toUpperCase());
  const form = useFormik<{ file?: File }>({
    initialValues: {
      file: draft?.file,
    },
    validationSchema: yup.object({
      file: yup
        .mixed<File>()
        .test('selected-file', 'Select a file.', (file) => file instanceof File)
        .test(
          'file-format',
          `Select a ${formatLabels.join(', ')} file.`,
          (file) => !file || formatLabels.includes(file.name.split('.').at(-1)?.toUpperCase() ?? '')
        ),
    }),
    onSubmit: async ({ file }) => {
      if (file) {
        await onStage({
          id: document.status === 'Uploaded' ? document.id : undefined,
          requiredDocumentId: document.requiredDocumentId,
          file,
        });
      }
    },
  });
  useFormikErrorFocus(form);
  const { confirmation, requestNavigation } = useUnsavedNavigation(form.dirty, {
    blockNavigation: form.isSubmitting,
    guardContextChanges: saveImmediately,
    onNavigationApproved: onClose,
  });
  const requestClose = () => requestNavigation(() => {});
  const fileError = form.touched.file ? form.errors.file : undefined;
  const title =
    document.status === 'Uploaded'
      ? 'Replace Document'
      : saveImmediately
        ? 'Upload Document'
        : 'Select Document';

  return (
    <>
      <CustomDialog
        open
        title={title}
        handleClose={requestClose}
        disableClose={form.isSubmitting}
        guardUnsavedChanges={false}
        formProps={{
          noValidate: true,
          onSubmit: (event) => {
            event.preventDefault();
            event.stopPropagation();
            if (!form.isSubmitting) form.submitForm();
          },
        }}
      >
        <DialogScrollContent>
          <FormSectionCard
            icon="mdi:file-document-outline"
            title={document.name}
            descriptionTooltip="Select the file for this document type."
          >
            <ShakingTextField error={Boolean(fileError)}>
              <Box>
                <FormLabel id={fileLabelId} required error={Boolean(fileError)}>
                  Document file
                </FormLabel>
                <CustomUpload
                  multiple={false}
                  value={form.values.file}
                  onChange={(file) => {
                    form.setFieldTouched('file', true, false);
                    form.setFieldValue('file', file instanceof File ? file : undefined);
                  }}
                  onReject={(message) => {
                    form.setFieldTouched('file', true, false);
                    form.setFieldError('file', message);
                  }}
                  error={typeof fileError === 'string' ? fileError : undefined}
                  maxFileSizeMb={document.maxSizeMb}
                  disabled={form.isSubmitting}
                  accept={convertFileAcceptType(formats)}
                  secondaryText={formatLabels.join(', ')}
                  showRejectionToast={false}
                  dragProps={{ 'aria-labelledby': fileLabelId }}
                />
              </Box>
            </ShakingTextField>
          </FormSectionCard>
        </DialogScrollContent>
        <DialogActions>
          <Button
            type="button"
            size="small"
            color="inherit"
            variant="outlined"
            onClick={requestClose}
            disabled={form.isSubmitting}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="small"
            variant="contained"
            loading={form.isSubmitting}
            startIcon={<Iconify icon={GlobalIcons.submit} />}
          >
            {submitLabel ?? (saveImmediately ? 'Submit' : 'Apply')}
          </Button>
        </DialogActions>
      </CustomDialog>
      {confirmation}
    </>
  );
}

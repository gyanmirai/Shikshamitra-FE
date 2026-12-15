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
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

import type { VehicleDocumentDraft } from '../Components/type';

type Props = {
  document: VehicleDocument;
  draft?: VehicleDocumentDraft;
  onClose: () => void;
  onStage: (draft: VehicleDocumentDraft) => void;
};

export default function VehicleDocumentEditor({ document, draft, onClose, onStage }: Props) {
  const fileLabelId = useId();
  const form = useFormik<{ file?: File }>({
    initialValues: {
      file: draft?.file,
    },
    validationSchema: yup.object({
      file: yup
        .mixed<File>()
        .test('selected-file', 'Select a file.', (file) => file instanceof File),
    }),
    onSubmit: ({ file }) => {
      if (file) {
        onStage({
          id: document.status === 'Uploaded' ? document.id : undefined,
          requiredDocumentId: document.requiredDocumentId,
          file,
        });
      }
    },
  });
  useFormikErrorFocus(form);
  const fileError = form.touched.file ? form.errors.file : undefined;
  const title = document.status === 'Uploaded' ? 'Replace Document' : 'Select Document';

  return (
    <CustomDialog
      open
      title={title}
      handleClose={onClose}
      hasUnsavedChanges={form.dirty}
      formProps={{
        noValidate: true,
        onSubmit: (event) => {
          event.preventDefault();
          event.stopPropagation();
          form.submitForm();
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
                  form.setFieldValue('file', file instanceof File ? file : undefined);
                  form.setFieldTouched('file');
                }}
                onReject={(message) => {
                  form.setFieldTouched('file', true, false);
                  form.setFieldError('file', message);
                }}
                error={typeof fileError === 'string' ? fileError : undefined}
                maxFileSizeMb={document.maxSizeMb}
                secondaryText="PDF, JPG, PNG"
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
          onClick={onClose}
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="small"
          variant="contained"
          startIcon={<Iconify icon={GlobalIcons.submit} />}
        >
          Apply
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}

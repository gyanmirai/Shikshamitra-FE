'use client';

import type { FormEvent } from 'react';
import type { RequiredVehicleDocumentBody } from 'src/redux/transport/vehicle-management/vehicleSettingsApi';

import { useFormik } from 'formik';
import { useRouter } from 'src/routes/hooks';
import { GlobalIcons } from 'src/utils/icons';
import { useId, useRef, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { DocumentTypeArray } from 'src/enums/documnet-type';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { useFormikErrorFocus } from 'src/hooks/use-formik-error-focus';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import {
  Alert,
  Stack,
  Button,
  TextField,
  DialogActions,
  FormControlLabel,
  Switch,
} from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

import { settingErrorMessage } from '../../vehicle-settings-model';
import {
  buildDocumentSettingsBody,
  getVehicleDocumentInitialValues,
} from './VehicleDocumentInitialValues';
import {
  getDocumentSettingsFieldErrors,
  vehicleDocumentValidationSchema,
} from './VehicleDocumentValidation';

import type { IVehicleDocument } from './type';
import type { VehicleDocumentDraft } from './VehicleDocumentInitialValues';

type Props = {
  editData?: IVehicleDocument | null;
  onClose: () => void;
  onSave: (body: RequiredVehicleDocumentBody) => Promise<unknown>;
};

const formatOptions = DocumentTypeArray.map(({ label, value }) => ({
  label: label.toUpperCase(),
  value,
}));

export default function VehicleDocumentForm({ onClose, editData, onSave }: Props) {
  const router = useRouter();
  const fieldId = useId();
  const locked = useRef(false);
  const [error, setError] = useState('');

  const form = useFormik<VehicleDocumentDraft>({
    initialValues: getVehicleDocumentInitialValues(editData),
    validationSchema: vehicleDocumentValidationSchema,
    onSubmit: async (values, helpers) => {
      if (locked.current) return;
      locked.current = true;
      setError('');
      try {
        await onSave(buildDocumentSettingsBody(values, editData));
        onClose();
      } catch (saveError) {
        const fields = getDocumentSettingsFieldErrors(saveError);
        if (Object.keys(fields).length) helpers.setErrors(fields);
        else
          setError(
            settingErrorMessage(saveError, 'Could not save the vehicle document. Try again.')
          );
      } finally {
        locked.current = false;
      }
    },
  });

  useFormikErrorFocus(form);

  const { isSubmitting, values } = form;
  const navigation = useUnsavedNavigation(form.dirty, {
    push: router.push,
    blockNavigation: isSubmitting,
    guardContextChanges: true,
    onNavigationApproved: onClose,
  });
  const requestClose = () => navigation.requestNavigation(() => {});

  const field = (name: 'documentName' | 'documentSize') => {
    const message = form.touched[name] ? form.errors[name] : undefined;
    return {
      id: `${fieldId}-${name}`,
      name,
      value: values[name],
      onChange: form.handleChange,
      onBlur: form.handleBlur,
      disabled: isSubmitting,
      error: Boolean(message),
      helperText: message,
      fullWidth: true,
      size: 'small' as const,
    };
  };
  const nameField = field('documentName');
  const sizeField = field('documentSize');
  const formatsError = form.touched.acceptedFormat && form.errors.acceptedFormat;

  return (
    <>
      <CustomDialog
        open
        title={editData ? 'Edit Vehicle Document' : 'Add Vehicle Document'}
        titleInfo="Set the document name, file limits, and whether the document is required."
        handleClose={requestClose}
        closeButtonLabel="Close vehicle document editor"
        disableClose={isSubmitting}
        guardUnsavedChanges={false}
        formProps={{
          noValidate: true,
          onSubmit: (event) => form.handleSubmit(event as FormEvent<HTMLFormElement>),
        }}
        paperProps={{ sx: { m: 2 } }}
      >
        <DialogScrollContent dividers={false}>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            <FormSectionCard
              icon={GlobalIcons.documentIcon}
              title="Document Details"
              descriptionTooltip="Give the document a name staff can recognize when uploading a file."
            >
              <ShakingTextField error={nameField.error} animateOnError={false}>
                <TextField {...nameField} required label="Document name" />
              </ShakingTextField>
              <ShakingTextField error={sizeField.error} animateOnError={false}>
                <TextField
                  {...sizeField}
                  required
                  label="Maximum file size (MB)"
                  slotProps={{ htmlInput: { inputMode: 'numeric' } }}
                />
              </ShakingTextField>
              <ShakingTextField error={Boolean(formatsError)} animateOnError={false}>
                <CustomSelect
                  id={`${fieldId}-acceptedFormat`}
                  name="acceptedFormat"
                  label="Accepted file formats"
                  multiple
                  required
                  size="small"
                  fullWidth
                  options={formatOptions}
                  value={values.acceptedFormat}
                  onChange={(options) => form.setFieldValue('acceptedFormat', options.map(Number))}
                  onBlur={() => form.setFieldTouched('acceptedFormat')}
                  disabled={isSubmitting}
                  error={Boolean(formatsError)}
                  helperText={formatsError}
                />
              </ShakingTextField>
              <FormControlLabel
                label="Required document"
                control={
                  <Switch
                    name="isRequired"
                    checked={values.isRequired}
                    onChange={form.handleChange}
                    disabled={isSubmitting}
                    slotProps={{ input: { role: 'switch' } }}
                  />
                }
              />
            </FormSectionCard>
          </Stack>
        </DialogScrollContent>

        <DialogActions sx={{ borderTop: 1, borderColor: 'divider' }}>
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            disabled={isSubmitting}
            onClick={requestClose}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="small"
            variant="contained"
            loading={isSubmitting}
            startIcon={<Iconify icon={editData ? GlobalIcons.edit : GlobalIcons.submit} />}
          >
            {editData ? 'Update' : 'Submit'}
          </Button>
        </DialogActions>
      </CustomDialog>
      {navigation.confirmation}
    </>
  );
}

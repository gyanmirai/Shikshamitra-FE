'use client';

import type {
  CommunicationSetting,
  CommunicationSettingInput,
} from 'src/redux/communication/setting/catalogSettingsApi';

import { useState } from 'react';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { useFormikErrorFocus } from 'src/hooks/use-formik-error-focus';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';
import { Alert, Button, TextField, DialogActions } from '@mui/material';

import { getCommunicationSettingError } from './setting-errors';
import {
  normalizeSettingName,
  formatSettingNameInput,
  SETTING_NAME_MAX_LENGTH,
  getCommunicationSettingSchema,
} from './validation';

interface Props {
  title: string;
  row?: CommunicationSetting;
  onClose: () => void;
  onSave: (data: CommunicationSettingInput) => Promise<void>;
}

export function CommunicationSettingForm({ title, row, onClose, onSave }: Props) {
  const [error, setError] = useState('');
  const schema = getCommunicationSettingSchema(row?.name);
  const form = useFormik({
    initialValues: {
      name: row?.name ?? '',
      description: row?.description ?? '',
    },
    validationSchema: schema,
    onSubmit: async (values, { setFieldError, setFieldTouched }) => {
      setError('');
      try {
        const validated = schema.validateSync(values);
        await onSave({ name: validated.name, description: validated.description ?? null });
      } catch (failure) {
        const { field, message } = getCommunicationSettingError(
          failure,
          'Could not save this setting.'
        );
        if (field) {
          setFieldTouched(field, true, false);
          setFieldError(field, message);
        }
        if (!field) setError(message);
      }
    },
  });

  const { dirty, isSubmitting, errors, touched } = form;
  const { requestNavigation, confirmation } = useUnsavedNavigation(dirty, {
    blockNavigation: isSubmitting,
    renderConfirmation: (keepEditing, discard) =>
      renderUnsavedConfirmation(keepEditing, discard, { busy: isSubmitting }),
  });
  const requestClose = () => requestNavigation(onClose);
  useFormikErrorFocus(form);

  const nameError = touched.name ? errors.name : undefined;

  return (
    <>
      <CustomDialog
        open
        title={`${row ? 'Edit' : 'Add'} ${title}`}
        titleInfo={
          row
            ? 'Use Status to archive or restore this type. Choose Set as default under Actions to change the default.'
            : 'New types are active. The first type in this list becomes the default. Choose Set as default under Actions to change it.'
        }
        handleClose={requestClose}
        disableClose={isSubmitting}
        guardUnsavedChanges={false}
        formProps={{
          noValidate: true,
          onSubmit: (event) => {
            event.preventDefault();
            event.stopPropagation();
            form.handleSubmit();
          },
        }}
      >
        <DialogScrollContent>
          <FormSectionCard
            title="Details"
            icon={GlobalIcons.academicFieldSettings}
            descriptionTooltip="Use a unique name that people will recognise when choosing this type."
          >
            {error && <Alert severity="error">{error}</Alert>}
            <ShakingTextField error={Boolean(nameError)}>
              <TextField
                {...form.getFieldProps('name')}
                onChange={(event) =>
                  form.setFieldValue('name', formatSettingNameInput(event.target.value))
                }
                onBlur={(event) => {
                  if (event.target.value !== row?.name) {
                    form.setFieldValue('name', normalizeSettingName(event.target.value), false);
                  }
                  form.handleBlur(event);
                }}
                label="Name"
                autoComplete="off"
                size="small"
                required
                fullWidth
                disabled={isSubmitting}
                error={Boolean(nameError)}
                helperText={nameError}
                slotProps={{ htmlInput: { maxLength: SETTING_NAME_MAX_LENGTH } }}
              />
            </ShakingTextField>
            <TextField
              {...form.getFieldProps('description')}
              label="Description"
              size="small"
              fullWidth
              multiline
              minRows={3}
              disabled={isSubmitting}
              error={Boolean(touched.description && errors.description)}
              helperText={touched.description && errors.description}
            />
          </FormSectionCard>
        </DialogScrollContent>
        <DialogActions>
          <Button
            type="button"
            size="small"
            color="inherit"
            variant="outlined"
            disabled={isSubmitting}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            onClick={requestClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="small"
            color="inherit"
            variant="contained"
            loading={isSubmitting}
            startIcon={<Iconify icon={GlobalIcons.submit} />}
          >
            Submit
          </Button>
        </DialogActions>
      </CustomDialog>
      {confirmation}
    </>
  );
}

'use client';

import type {
  PriorityBadgeColor,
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
import ColorPickerCircle from 'src/components/static-color/colorPickerCircle';
import { priorityBadgeColors } from 'src/utils/communication-priority-colors';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';
import {
  Box,
  Alert,
  Button,
  Switch,
  FormLabel,
  TextField,
  DialogActions,
  FormControlLabel,
} from '@mui/material';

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
  isPriority: boolean;
  onClose: () => void;
  onChangeActive: (row: CommunicationSetting) => void;
  onSave: (data: CommunicationSettingInput, isActive: boolean) => Promise<void>;
}

const swatchLabels = {
  [priorityBadgeColors.neutral]: 'Neutral',
  [priorityBadgeColors.blue]: 'Blue',
  [priorityBadgeColors.green]: 'Green',
  [priorityBadgeColors.amber]: 'Amber',
  [priorityBadgeColors.red]: 'Red',
};

export function CommunicationSettingForm({
  title,
  row,
  isPriority,
  onClose,
  onChangeActive,
  onSave,
}: Props) {
  const [error, setError] = useState('');
  const schema = getCommunicationSettingSchema(row?.name);
  const form = useFormik({
    initialValues: {
      name: row?.name ?? '',
      description: row?.description ?? '',
      isActive: row?.isActive ?? true,
      badgeColor: row?.badgeColor ?? null,
    },
    validationSchema: schema,
    onSubmit: async (values, { setFieldError, setFieldTouched }) => {
      setError('');
      try {
        const validated = schema.validateSync(values);
        await onSave(
          {
            name: validated.name,
            description: validated.description || null,
            ...(isPriority && {
              badgeColor: (validated.badgeColor ?? null) as PriorityBadgeColor | null,
            }),
          },
          validated.isActive
        );
      } catch (failure) {
        const { field, message } = getCommunicationSettingError(
          failure,
          'Could not save this setting.'
        );
        if (field) {
          setFieldTouched(field, true, false);
          setFieldError(field, message);
        }
        if (!field || field === 'badgeColor') setError(message);
      }
    },
  });

  const { dirty, isSubmitting, errors, touched, values } = form;
  const { requestNavigation, confirmation } = useUnsavedNavigation(dirty, {
    blockNavigation: isSubmitting,
    renderConfirmation: (keepEditing, discard) =>
      renderUnsavedConfirmation(keepEditing, discard, { busy: isSubmitting }),
  });
  const requestClose = () => requestNavigation(onClose);
  useFormikErrorFocus(form);

  const color = values.badgeColor ?? 'neutral';
  const nameError = touched.name ? errors.name : undefined;

  return (
    <>
      <CustomDialog
        open
        title={`${row ? 'Edit' : 'Add'} ${title}`}
        titleInfo="Active settings are available when creating communication records."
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
            title={`${title} Details`}
            icon={GlobalIcons.academicFieldSettings}
            descriptionTooltip="Use a unique name to identify this setting in lists and forms."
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
            {isPriority && (
              <Box>
                <FormLabel component="div" sx={{ mb: 1 }}>
                  Badge color
                </FormLabel>
                <ColorPickerCircle
                  colors={Object.values(priorityBadgeColors)}
                  colorLabels={swatchLabels}
                  value={priorityBadgeColors[color]}
                  disabled={isSubmitting}
                  ariaLabel="Badge color"
                  onSelect={(hex) => {
                    const badgeColor = (
                      Object.keys(priorityBadgeColors) as PriorityBadgeColor[]
                    ).find((key) => priorityBadgeColors[key] === hex);
                    if (badgeColor) form.setFieldValue('badgeColor', badgeColor);
                  }}
                />
                {values.badgeColor !== null && (
                  <Button
                    size="small"
                    disabled={isSubmitting}
                    onClick={() => {
                      form.setFieldValue('badgeColor', null);
                    }}
                  >
                    Clear badge color
                  </Button>
                )}
              </Box>
            )}
            <FormControlLabel
              label="Active"
              control={
                <Switch
                  name="isActive"
                  checked={values.isActive}
                  disabled={isSubmitting || Boolean(row && dirty)}
                  onChange={(_event, checked) => {
                    if (row) onChangeActive(row);
                    else form.setFieldValue('isActive', checked);
                  }}
                />
              }
            />
            {row && dirty && (
              <FormLabel>Save your edits before changing the active status.</FormLabel>
            )}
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

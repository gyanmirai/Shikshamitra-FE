'use client';

import type { FormEvent } from 'react';

import { useId, useRef } from 'react';
import { useFormik } from 'formik';
import { useRouter } from 'src/routes/hooks';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import SubmitButton from 'src/components/submit-button';
import { shikshaMitraToast } from 'src/components/toast';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { useFormikErrorFocus } from 'src/hooks/use-formik-error-focus';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { Button, TextField, DialogActions } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  useAddZoneAreaOptionsMutation,
  useUpdateZoneAreaOptionsMutation,
} from 'src/redux/transport/vehicle-management/vehicleSettingsApi';

import { zoneValidationSchema } from './ZoneValidationSchema';
import { getZoneAreaInitialValues } from './zoneInitialValues';

import type { IZoneArea } from './type';

type Props = {
  academicMediumId: string;
  editData?: IZoneArea;
  onClose: () => void;
};

export default function ZoneAreaForm({ academicMediumId, onClose, editData }: Props) {
  const fieldId = useId();
  const router = useRouter();
  const saving = useRef(false);
  const [add] = useAddZoneAreaOptionsMutation();
  const [update] = useUpdateZoneAreaOptionsMutation();

  const form = useFormik({
    initialValues: getZoneAreaInitialValues(editData ?? null),
    validationSchema: zoneValidationSchema,
    onSubmit: async (values, helpers) => {
      if (saving.current) return;
      saving.current = true;
      try {
        const body = {
          name: values.zoneName.trim(),
          description: values.description,
          isActive: editData?.isActive ?? true,
        };
        if (editData) {
          await update({ zoneAreaId: editData.id, academicMediumId, body }).unwrap();
        } else {
          await add({ academicMediumId, body }).unwrap();
        }
        shikshaMitraToast.success({
          message: editData ? 'Zone/Area updated.' : 'Zone/Area added.',
        });
        onClose();
      } catch (error) {
        const problem = parseApiProblemDetail(error);
        if (problem.errorCode === 'TR:Fee:090001') {
          helpers.setFieldError('zoneName', 'A zone or area with this name already exists.');
        } else {
          shikshaMitraToast.error({ message: problem.detail });
        }
      } finally {
        saving.current = false;
      }
    },
  });
  useFormikErrorFocus(form);

  const navigation = useUnsavedNavigation(form.dirty, {
    push: router.push,
    blockNavigation: form.isSubmitting,
    guardContextChanges: true,
    onNavigationApproved: onClose,
  });
  const requestClose = () => navigation.requestNavigation(() => {});
  const nameError = form.touched.zoneName ? form.errors.zoneName : undefined;
  const descriptionError = form.touched.description ? form.errors.description : undefined;

  return (
    <>
      <CustomDialog
        open
        title={editData ? 'Edit Zone/Area' : 'Add Zone/Area'}
        handleClose={requestClose}
        closeButtonLabel="Close zone or area editor"
        guardUnsavedChanges={false}
        disableClose={form.isSubmitting}
        formProps={{
          noValidate: true,
          onSubmit: (event) => form.handleSubmit(event as FormEvent<HTMLFormElement>),
        }}
      >
        <DialogScrollContent dividers={false}>
          <FormSectionCard title="Zone/Area Details" icon={GlobalIcons.transportRoute}>
            <ShakingTextField error={Boolean(nameError)} animateOnError={false}>
              <TextField
                id={`${fieldId}-name`}
                fullWidth
                required
                label="Zone/Area name"
                name="zoneName"
                size="small"
                value={form.values.zoneName}
                onChange={(event) => {
                  const name = event.target.value
                    .replace(/[^a-zA-Z0-9\s]/g, '')
                    .replace(/\s+/g, ' ')
                    .replace(/^\d+/, '')
                    .trimStart()
                    .split(' ')
                    .map((word) =>
                      word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : ''
                    )
                    .join(' ');
                  form.setFieldValue('zoneName', name);
                }}
                onBlur={form.handleBlur}
                disabled={form.isSubmitting}
                error={Boolean(nameError)}
                helperText={nameError}
              />
            </ShakingTextField>
            <TextField
              id={`${fieldId}-description`}
              fullWidth
              multiline
              minRows={2}
              label="Description (optional)"
              name="description"
              size="small"
              value={form.values.description}
              onChange={form.handleChange}
              onBlur={form.handleBlur}
              disabled={form.isSubmitting}
              error={Boolean(descriptionError)}
              helperText={descriptionError}
            />
          </FormSectionCard>
        </DialogScrollContent>
        <DialogActions>
          <Button
            type="button"
            color="inherit"
            variant="outlined"
            size="small"
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            onClick={requestClose}
            disabled={form.isSubmitting}
          >
            Cancel
          </Button>
          <SubmitButton
            buttonText={editData ? 'Update' : 'Submit'}
            startIcon={<Iconify icon={editData ? GlobalIcons.edit : GlobalIcons.submit} />}
            loading={form.isSubmitting}
          />
        </DialogActions>
      </CustomDialog>
      {navigation.confirmation}
    </>
  );
}

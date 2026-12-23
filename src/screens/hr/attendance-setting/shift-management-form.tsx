'use client';

import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import React from 'react';
import * as Yup from 'yup';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { TimePicker } from '@mui/x-date-pickers';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { LoadingButton } from 'src/components/loading-button';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useAddWorkShiftMutation, useUpdateWorkShiftMutation } from 'src/redux/hr/work-shifts-api';
import {
  SetupEditorBody,
  SetupEditorActions,
  useHrSetupToasterId,
  useHrSetupEditorState,
} from 'src/screens/hr/setup/hr-setup-editor-context';
import {
  Box,
  Grid,
  Alert,
  Switch,
  Button,
  TextField,
  DialogActions,
  FormControlLabel,
} from '@mui/material';

import { isValidShiftTimeRange } from './shift-management-utils';

export type ShiftRow = {
  isActive: boolean;
  isAssigned: boolean;
  concurrencyStamp: string;
  id: string;
  shiftName: string;
  startTime: string;
  endTime: string;
};

type ShiftFormValues = {
  isActive: boolean;
  shiftName: string;
  startTime: Dayjs | null;
  endTime: Dayjs | null;
};

export const parseShiftTime = (value?: string | null) =>
  value ? dayjs(value, ['HH:mm:ss', 'HH:mm'], true) : null;

export const ShiftManagementForm = ({
  handleClose,
  onSaved,
  editData,
  onStateChange,
}: {
  handleClose: () => void;
  onSaved?: () => void;
  editData: ShiftRow | null;
  onStateChange?: (state: { dirty: boolean; busy: boolean }) => void;
}) => {
  const toasterId = useHrSetupToasterId();
  const [addShift, { isLoading: isAdding }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddWorkShiftMutation,
  });

  const [updateShift, { isLoading: isUpdating }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateWorkShiftMutation,
  });

  const formik = useFormik<ShiftFormValues>({
    enableReinitialize: true,
    initialValues: {
      shiftName: editData?.shiftName || '',
      isActive: editData?.isActive ?? true,
      startTime: parseShiftTime(editData?.startTime) || dayjs('2024-01-01T09:00:00'),
      endTime: parseShiftTime(editData?.endTime) || dayjs('2024-01-01T17:00:00'),
    },
    validationSchema: Yup.object({
      shiftName: Yup.string()
        .trim()
        .required('Enter a shift name.')
        .max(128, 'Keep the shift name to 128 characters or fewer.'),
      startTime: Yup.mixed<Dayjs>().required('Start time is required'),
      endTime: Yup.mixed<Dayjs>()
        .required('End time is required')
        .test('after-start', 'End time must be after start time', (_value, context) =>
          isValidShiftTimeRange(context.parent.startTime, context.parent.endTime)
        ),
    }),
    onSubmit: async (values) => {
      const body = {
        shiftName: values.shiftName.trim(),
        isActive: values.isActive,
        concurrencyStamp: editData?.concurrencyStamp,
        startTime: values.startTime?.format('HH:mm:ss'),
        endTime: values.endTime?.format('HH:mm:ss'),
      };

      try {
        if (editData?.id) {
          await updateShift({ id: editData.id, body }).unwrap();
          shikshaMitraToast.success({ toasterId, message: 'Shift updated successfully.' });
        } else {
          await addShift(body).unwrap();
          shikshaMitraToast.success({ toasterId, message: 'Shift added successfully.' });
        }
        (onSaved || handleClose)();
      } catch (error) {
        shikshaMitraToast.error({
          toasterId,
          message: parseApiProblemDetail(error).detail || 'Failed to save work shift.',
        });
      }
    },
  });

  const busy = isAdding || isUpdating || formik.isSubmitting;
  React.useEffect(() => {
    onStateChange?.({ dirty: formik.dirty, busy });
  }, [onStateChange, formik.dirty, busy]);

  useHrSetupEditorState({
    dirty: formik.dirty,
    busy,
    save: formik.submitForm,
  });

  return (
    <Box component="form" onSubmit={formik.handleSubmit}>
      <SetupEditorBody>
        <FormSectionCard
          title="Shift Details"
          icon={GlobalIcons.clock}
          descriptionTooltip="Employee work shifts are independent of school sessions. Assigned timings cannot change."
        >
          {editData?.isAssigned && (
            <Alert severity="info">
              Assigned timings are fixed. Create a new work shift to change working hours.
            </Alert>
          )}
          <ShakingTextField error={formik.touched.shiftName && Boolean(formik.errors.shiftName)}>
            <TextField
              label="Shift Name *"
              name="shiftName"
              disabled={busy}
              value={formik.values.shiftName}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.shiftName && Boolean(formik.errors.shiftName)}
              helperText={formik.touched.shiftName ? formik.errors.shiftName : undefined}
              size="small"
              fullWidth
            />
          </ShakingTextField>

          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <ShakingTextField
                error={formik.touched.startTime && Boolean(formik.errors.startTime)}
              >
                <TimePicker
                  label="Start Time"
                  disabled={busy || editData?.isAssigned}
                  value={formik.values.startTime}
                  format="hh:mm A"
                  onChange={(date) => formik.setFieldValue('startTime', date)}
                  slotProps={{
                    textField: {
                      size: 'small',
                      fullWidth: true,
                      name: 'startTime',
                      error: formik.touched.startTime && Boolean(formik.errors.startTime),
                      helperText: formik.touched.startTime
                        ? String(formik.errors.startTime || '')
                        : undefined,
                    },
                  }}
                />
              </ShakingTextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <ShakingTextField error={formik.touched.endTime && Boolean(formik.errors.endTime)}>
                <TimePicker
                  label="End Time"
                  disabled={busy || editData?.isAssigned}
                  value={formik.values.endTime}
                  format="hh:mm A"
                  onChange={(date) => formik.setFieldValue('endTime', date)}
                  slotProps={{
                    textField: {
                      size: 'small',
                      fullWidth: true,
                      name: 'endTime',
                      error: formik.touched.endTime && Boolean(formik.errors.endTime),
                      helperText: formik.touched.endTime
                        ? String(formik.errors.endTime || '')
                        : undefined,
                    },
                  }}
                />
              </ShakingTextField>
            </Grid>
          </Grid>
          <FormControlLabel
            control={
              <Switch
                disabled={busy}
                checked={formik.values.isActive}
                onChange={(_, checked) => formik.setFieldValue('isActive', checked)}
              />
            }
            label="Active"
          />
        </FormSectionCard>
      </SetupEditorBody>
      <SetupEditorActions>
        <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
          <Button
            variant="outlined"
            startIcon={<Iconify icon="eva:close-fill" />}
            size="small"
            disabled={busy}
            onClick={handleClose}
          >
            Cancel
          </Button>
          <LoadingButton
            loading={busy}
            type="submit"
            variant="contained"
            size="small"
            startIcon={<Iconify icon="eva:save-fill" />}
          >
            Submit
          </LoadingButton>
        </DialogActions>
      </SetupEditorActions>
    </Box>
  );
};

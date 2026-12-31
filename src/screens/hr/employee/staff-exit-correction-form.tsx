'use client';

import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import * as Yup from 'yup';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { DatePicker } from '@mui/x-date-pickers';
import { shikshaMitraToast } from 'src/components/toast';
import { LoadingButton } from 'src/components/loading-button';
import { DialogScrollContent } from 'src/components/customDialog';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Alert, Stack, Button, TextField, Typography, DialogActions } from '@mui/material';
import {
  ExitCorrectionType,
  useGetStaffExitImpactQuery,
  useRequestStaffExitCorrectionMutation,
} from 'src/redux/hr/staff-exit-api';

import { StaffExitImpactNotice } from './staff-exit-impact-notice';

type StaffExitCorrectionFormProps = {
  employeeId: string;
  employeeName: string;
  lastDay: string;
  today: string;
  undo: boolean;
  handleClose: () => void;
};

export const StaffExitCorrectionForm = ({
  employeeId,
  employeeName,
  lastDay,
  today,
  undo,
  handleClose,
}: StaffExitCorrectionFormProps) => {
  const [requestCorrection, { isLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useRequestStaffExitCorrectionMutation,
  });
  const { values, errors, touched, handleChange, handleSubmit, setFieldValue, setFieldTouched } =
    useFormik<{ lastDay: Dayjs | null; reason: string }>({
      initialValues: { lastDay: null, reason: '' },
      validationSchema: Yup.object({
        lastDay: undo
          ? Yup.mixed<Dayjs>().nullable()
          : Yup.mixed<Dayjs>()
              .nullable()
              .required('Last working day is required.')
              .test(
                'allowed-day',
                'Choose a different day, no later than today.',
                (value) =>
                  !value ||
                  (value.isValid() &&
                    !value.isAfter(dayjs(today), 'day') &&
                    !value.isSame(dayjs(lastDay), 'day'))
              ),
        reason: Yup.string()
          .trim()
          .max(240, 'Keep the reason to 240 characters or fewer.')
          .required('Enter a reason.'),
      }),
      onSubmit: async (form) => {
        try {
          await requestCorrection({
            employeeId,
            body: {
              type: undo ? ExitCorrectionType.UndoExit : ExitCorrectionType.ChangeLastDay,
              lastDay: undo ? null : (form.lastDay?.format('YYYY-MM-DD') ?? null),
              reason: form.reason.trim(),
            },
          }).unwrap();
          shikshaMitraToast.success({ message: 'Sent for approval by a second person.' });
          handleClose();
        } catch {
          // The shared mutation hook shows the failure and the form keeps its values.
        }
      },
    });
  const lastDayError = touched.lastDay ? (errors.lastDay as string) : undefined;
  const previewDay =
    !undo && values.lastDay?.isValid() && !errors.lastDay
      ? values.lastDay.format('YYYY-MM-DD')
      : undefined;
  const impact = useGetStaffExitImpactQuery(
    { employeeId, lastDay: previewDay ?? '' },
    { skip: !previewDay, refetchOnMountOrArgChange: true }
  );

  return (
    <>
      <DialogScrollContent>
        <Stack spacing={2}>
          <Typography variant="body2">
            {employeeName}’s recorded last working day is {dayjs(lastDay).format('DD/MM/YYYY')}.
            Nothing changes until a second person who can lock payroll approves.
          </Typography>
          {undo ? (
            <Alert severity="info">
              The person returns to active. Their sign-in stays off until an administrator turns it
              on. Leave cancelled at the exit is not restored.
            </Alert>
          ) : (
            <DatePicker
              label="Correct last working day *"
              format="DD/MM/YYYY"
              value={values.lastDay}
              maxDate={dayjs(today)}
              referenceDate={dayjs(lastDay)}
              disabled={isLoading}
              onChange={(value) => setFieldValue('lastDay', value)}
              slotProps={{
                textField: {
                  name: 'lastDay',
                  fullWidth: true,
                  size: 'small',
                  onBlur: () => setFieldTouched('lastDay', true),
                  error: Boolean(lastDayError),
                  helperText: lastDayError,
                },
              }}
            />
          )}
          {previewDay && (
            <StaffExitImpactNotice
              impact={impact.currentData}
              isFetching={impact.isFetching}
              isError={impact.isError}
              onRetry={impact.refetch}
            />
          )}
          <Typography variant="body2" color="text.secondary">
            Locked payslips keep their original days. Correct them separately if pay also changes.
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={3}
            size="small"
            name="reason"
            label="Reason *"
            value={values.reason}
            onChange={handleChange}
            onBlur={() => setFieldTouched('reason', true)}
            disabled={isLoading}
            error={touched.reason && Boolean(errors.reason)}
            helperText={(touched.reason && errors.reason) || 'Printed in the service book.'}
          />
        </Stack>
      </DialogScrollContent>
      <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
        <Button
          variant="outlined"
          size="small"
          disabled={isLoading}
          onClick={handleClose}
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Cancel
        </Button>
        <LoadingButton
          variant="contained"
          size="small"
          loading={isLoading}
          onClick={() => handleSubmit()}
          startIcon={<Iconify icon={GlobalIcons.approvedIcon} />}
        >
          Send for approval
        </LoadingButton>
      </DialogActions>
    </>
  );
};

'use client';

import type { Dayjs } from 'dayjs';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { DatePicker } from '@mui/x-date-pickers';
import { shikshaMitraToast } from 'src/components/toast';
import { LoadingButton } from 'src/components/loading-button';
import { DialogScrollContent } from 'src/components/customDialog';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Stack, Button, TextField, Typography, DialogActions } from '@mui/material';
import { type LeaveEarlyReturn, useEndLeaveEarlyMutation } from 'src/redux/hr/leaveApi';

import {
  parseApiDateWithoutTimezoneShift,
  formatLeaveCalendarDateForDisplay,
  formatLeaveCalendarDateForPayload,
} from './leave-dates';

import type { LeaveSelection } from './leave-request-row';

export const formatLeaveDays = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`;

export const describeEarlyReturn = (result: LeaveEarlyReturn) =>
  result.creditStatus === 'Pending'
    ? `Leave shortened. ${formatLeaveDays(result.creditUnits)} in a locked payroll month will return to the balance once another person approves.`
    : `Leave shortened. ${formatLeaveDays(result.restoredUnits)} returned to the leave balance.`;

type LeaveEarlyReturnFormProps = {
  leave: LeaveSelection;
  handleClose: () => void;
};

export const LeaveEarlyReturnForm = ({ leave, handleClose }: LeaveEarlyReturnFormProps) => {
  const [endLeaveEarly, { isLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useEndLeaveEarlyMutation,
  });
  const firstDay = parseApiDateWithoutTimezoneShift(leave.viewStartDate ?? '');
  const lastDay = parseApiDateWithoutTimezoneShift(leave.viewEndDate ?? '');
  const earliestReturn = firstDay.add(1, 'day');

  const { values, errors, touched, handleChange, handleSubmit, setFieldValue, setFieldTouched } =
    useFormik<{ returnDate: Dayjs | null; reason: string }>({
      initialValues: { returnDate: null, reason: '' },
      validationSchema: Yup.object({
        returnDate: Yup.mixed<Dayjs>()
          .nullable()
          .required('Return date is required.')
          .test(
            'within-leave',
            `Choose a date from ${earliestReturn.format('DD/MM/YYYY')} to ${lastDay.format('DD/MM/YYYY')}.`,
            (value) =>
              !value ||
              (value.isValid() &&
                !value.isBefore(earliestReturn, 'day') &&
                !value.isAfter(lastDay, 'day'))
          ),
        reason: Yup.string()
          .trim()
          .max(500, 'Keep the reason to 500 characters or fewer.')
          .required('Enter a reason for ending the leave early.'),
      }),
      onSubmit: async (form) => {
        try {
          const result = await endLeaveEarly({
            id: leave.id,
            body: {
              returnDate: formatLeaveCalendarDateForPayload(form.returnDate),
              reason: form.reason.trim(),
            },
          }).unwrap();
          shikshaMitraToast.success({ message: describeEarlyReturn(result) });
          handleClose();
        } catch {
          // The shared mutation hook shows the failure and the form keeps its values.
        }
      },
    });
  const returnDateError = touched.returnDate ? (errors.returnDate as string) : undefined;

  return (
    <>
      <DialogScrollContent>
        <Stack spacing={2}>
          <Typography variant="body2">
            {leave.name} is on leave from {formatLeaveCalendarDateForDisplay(leave.viewStartDate)} to{' '}
            {formatLeaveCalendarDateForDisplay(leave.viewEndDate)}. Working days from the return date
            go back to the leave balance.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Days in a locked payroll month stay on the leave until another person approves the
            balance credit. Correct the payslip separately if pay also changes.
          </Typography>
          <DatePicker
            label="Return date *"
            format="DD/MM/YYYY"
            value={values.returnDate}
            minDate={earliestReturn}
            maxDate={lastDay}
            referenceDate={lastDay}
            disabled={isLoading}
            onChange={(value) => setFieldValue('returnDate', value)}
            slotProps={{
              textField: {
                name: 'returnDate',
                fullWidth: true,
                size: 'small',
                onBlur: () => setFieldTouched('returnDate', true),
                error: Boolean(returnDateError),
                helperText: returnDateError || 'First day back at work.',
              },
            }}
          />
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
            helperText={(touched.reason && errors.reason) || 'Saved with the leave record.'}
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
          End leave early
        </LoadingButton>
      </DialogActions>
    </>
  );
};

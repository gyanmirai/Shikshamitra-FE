import type {
  AttendanceMark,
  AttendanceRider,
  AttendanceDetail,
} from 'src/redux/transport/attendance-api';

import * as Yup from 'yup';
import { useState } from 'react';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import SubmitButton from 'src/components/submit-button';
import CustomSelect from 'src/components/custom-select';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { FormBusyRegion } from 'src/components/form-busy-region';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  Box,
  Alert,
  Stack,
  Button,
  Checkbox,
  TextField,
  Typography,
  DialogActions,
  FormControlLabel,
} from '@mui/material';

import { attendanceCounts } from './attendance-model';

type ExceptionValues = { action: AttendanceMark; reason: string };
const exceptionSchema = Yup.object({
  action: Yup.string().required(),
  reason: Yup.string().trim().required('Enter a reason.').max(200, 'Use 200 characters or fewer.'),
});

export function AttendanceExceptionDialog({
  rider,
  boarding,
  initialAction,
  busy,
  onClose,
  onSubmit,
}: {
  rider: AttendanceRider;
  boarding: boolean;
  initialAction?: AttendanceMark;
  busy: boolean;
  onClose: () => void;
  onSubmit: (action: AttendanceMark, reason: string) => Promise<boolean>;
}) {
  const options: { value: AttendanceMark; label: string }[] = [];
  if (boarding && !rider.boardedAt) {
    options.push(
      rider.didNotRideReason
        ? { value: 'UndoDidNotRide', label: 'Undo absence' }
        : { value: 'DidNotRide', label: 'Absent' }
    );
  }
  if (boarding && rider.boardedAt && !rider.droppedAt) {
    options.push({ value: 'UndoBoarding', label: 'Undo boarding' });
  }
  if (!boarding && rider.droppedAt) options.push({ value: 'UndoDropOff', label: 'Undo drop-off' });
  options.push({ value: 'Flag', label: 'Flag for review' });
  if (rider.flagReason) options.push({ value: 'ClearFlag', label: 'Clear flag' });

  const form = useFormik<ExceptionValues>({
    initialValues: {
      action:
        initialAction && options.some((option) => option.value === initialAction)
          ? initialAction
          : rider.flagReason
            ? 'ClearFlag'
            : options[0].value,
      reason: '',
    },
    validationSchema: exceptionSchema.shape({
      action: Yup.string()
        .required('Select an attendance outcome.')
        .oneOf(
          options.map((option) => option.value),
          'Select an outcome available at this stop.'
        ),
    }),
    onSubmit: async ({ action, reason }) => {
      if (await onSubmit(action, reason.trim())) onClose();
    },
  });
  const saving = busy || form.isSubmitting;
  const { confirmation, requestNavigation } = useUnsavedNavigation(form.dirty, {
    blockNavigation: saving,
    guardContextChanges: true,
  });
  const requestClose = () => requestNavigation(onClose);
  const outcomeError = form.touched.action ? form.errors.action : undefined;
  const reasonError = form.touched.reason ? form.errors.reason : undefined;

  return (
    <>
      <CustomDialog
        open
        fullWidth
        title="Attendance Exception"
        titleInfo="Record an absence, flag an issue, or correct an attendance mark."
        handleClose={requestClose}
        disableClose={saving}
        guardUnsavedChanges={false}
        formProps={{
          noValidate: true,
          onSubmit: (event) => {
            event.preventDefault();
            form.handleSubmit();
          },
        }}
      >
        <DialogScrollContent>
          <FormBusyRegion busy={saving} label="Saving attendance exception…" showOverlay={false}>
            <FormSectionCard
              title="Exception Details"
              icon={GlobalIcons.warning}
              descriptionTooltip="Choose an outcome for this student and enter a reason."
              sx={{ p: 1 }}
            >
              <Typography variant="subtitle2">{rider.name}</Typography>
              {rider.didNotRideReason && (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ overflowWrap: 'anywhere' }}
                >
                  Absence reason: {rider.didNotRideReason}
                </Typography>
              )}
              {rider.flagReason && (
                <Alert severity="warning" sx={{ overflowWrap: 'anywhere' }}>
                  Open flag: {rider.flagReason}
                </Alert>
              )}
              <ShakingTextField error={Boolean(outcomeError)}>
                <CustomSelect
                  size="small"
                  label="Outcome"
                  name="action"
                  required
                  fullWidth
                  value={form.values.action}
                  options={options}
                  onChange={(value) => form.setFieldValue('action', value)}
                  onBlur={() => form.setFieldTouched('action')}
                  disabled={saving}
                  error={Boolean(outcomeError)}
                  helperText={outcomeError}
                />
              </ShakingTextField>
              <ShakingTextField error={Boolean(reasonError)}>
                <TextField
                  id="transport-attendance-exception-reason"
                  size="small"
                  label="Reason"
                  name="reason"
                  value={form.values.reason}
                  onChange={form.handleChange}
                  onBlur={form.handleBlur}
                  required
                  fullWidth
                  multiline
                  minRows={2}
                  disabled={saving}
                  slotProps={{ htmlInput: { maxLength: 200 } }}
                  error={Boolean(reasonError)}
                  helperText={reasonError ?? 'Up to 200 characters.'}
                />
              </ShakingTextField>
            </FormSectionCard>
          </FormBusyRegion>
        </DialogScrollContent>
        <DialogActions>
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            disabled={saving}
            onClick={requestClose}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
          >
            Cancel
          </Button>
          <SubmitButton type="submit" buttonText="Submit" loading={saving} />
        </DialogActions>
      </CustomDialog>
      {confirmation}
    </>
  );
}

export function AttendanceCompletionDialog({
  detail,
  busy,
  onClose,
  onComplete,
}: {
  detail: AttendanceDetail;
  busy: boolean;
  onClose: () => void;
  onComplete: () => void;
}) {
  const [busChecked, setBusChecked] = useState(false);
  const counts = attendanceCounts(detail.riders);
  const openTrip = detail.trip.status === 'InProgress' || detail.trip.status === 'Scheduled';
  const pending = Boolean(counts.unmarked || counts.onBoard || counts.flagged);
  const canComplete = openTrip && !pending;

  return (
    <ConfirmDialog
      open
      title="Complete Trip"
      icon="info"
      onClose={onClose}
      disableCancel={busy}
      content={
        <Stack spacing={1}>
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
            Complete attendance for {detail.trip.routeName} · {detail.trip.tripName}. Attendance
            becomes read-only after completion.
          </Typography>
          {!openTrip && <Alert severity="warning">This trip is already completed.</Alert>}
          {pending && (
            <Alert severity="warning">
              <Typography variant="subtitle2">Resolve pending attendance</Typography>
              <Box component="ul" sx={{ pl: 2, my: 0.5 }}>
                {counts.unmarked > 0 && <li>{counts.unmarked} without a boarding outcome</li>}
                {counts.onBoard > 0 && <li>{counts.onBoard} without a drop-off</li>}
                {counts.flagged > 0 && (
                  <li>
                    {counts.flagged} unresolved attendance {counts.flagged === 1 ? 'flag' : 'flags'}
                  </li>
                )}
              </Box>
            </Alert>
          )}
          <FormControlLabel
            required
            label="I checked that everyone has left the bus."
            control={
              <Checkbox
                checked={busChecked && canComplete}
                onChange={(_, checked) => setBusChecked(checked)}
                disabled={!canComplete || busy}
              />
            }
          />
        </Stack>
      }
      action={
        <Button
          size="small"
          variant="contained"
          color="inherit"
          disabled={!canComplete || !busChecked || busy}
          loading={busy}
          startIcon={<Iconify icon={GlobalIcons.approvedIcon} />}
          onClick={onComplete}
        >
          Complete trip
        </Button>
      }
    />
  );
}

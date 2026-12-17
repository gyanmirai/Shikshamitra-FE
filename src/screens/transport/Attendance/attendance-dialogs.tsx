import type {
  AttendanceMark,
  AttendanceRider,
  AttendanceDetail,
} from 'src/redux/transport/attendance-api';

import dayjs from 'dayjs';
import * as Yup from 'yup';
import { useState } from 'react';
import { useFormik } from 'formik';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import SubmitButton from 'src/components/submit-button';
import CustomSelect from 'src/components/custom-select';
import { FormBusyRegion } from 'src/components/form-busy-region';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';
import {
  Box,
  Alert,
  Stack,
  Button,
  Divider,
  Checkbox,
  TextField,
  Typography,
  DialogActions,
  FormControlLabel,
} from '@mui/material';

import { TransportDrawer } from '../components/transport-form-drawer';
import { attendanceCounts, attendanceTripLabels } from './attendance-model';

type ExceptionValues = { action: AttendanceMark; reason: string };
const exceptionSchema = Yup.object({
  action: Yup.string().required(),
  reason: Yup.string().trim().required('Enter a reason.').max(200, 'Use 200 characters or fewer.'),
});

export function AttendanceExceptionDialog({
  rider,
  boarding,
  busy,
  onClose,
  onSubmit,
}: {
  rider: AttendanceRider;
  boarding: boolean;
  busy: boolean;
  onClose: () => void;
  onSubmit: (action: AttendanceMark, reason: string) => Promise<boolean>;
}) {
  const options: { value: AttendanceMark; label: string }[] = [];
  if (boarding && !rider.boardedAt) {
    options.push(
      rider.didNotRideReason
        ? { value: 'UndoDidNotRide', label: 'Undo did not ride' }
        : { value: 'DidNotRide', label: 'Did not ride' }
    );
  }
  if (boarding && rider.boardedAt && !rider.droppedAt) {
    options.push({ value: 'UndoBoarding', label: 'Undo boarding' });
  }
  if (!boarding && rider.droppedAt) options.push({ value: 'UndoDropOff', label: 'Undo drop-off' });
  options.push({ value: 'Flag', label: 'Flag for review' });
  if (rider.flagReason) options.push({ value: 'ClearFlag', label: 'Clear flag' });

  const form = useFormik<ExceptionValues>({
    initialValues: { action: rider.flagReason ? 'ClearFlag' : options[0].value, reason: '' },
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
  const { confirmation, requestNavigation } = useUnsavedNavigation(form.dirty, {
    blockNavigation: busy,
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
        titleInfo="Record a missed ride, flag an issue, or correct an attendance mark."
        handleClose={requestClose}
        disableClose={busy}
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
          <FormBusyRegion busy={busy} label="Saving attendance exception…" showOverlay={false}>
            <FormSectionCard
              title="Exception Details"
              icon={GlobalIcons.warning}
              descriptionTooltip="Choose an outcome for this student and enter a reason."
              sx={{ p: 1 }}
            >
              <Typography variant="subtitle2">{rider.name}</Typography>
              {rider.flagReason && (
                <Alert severity="warning" sx={{ overflowWrap: 'anywhere' }}>
                  {rider.flagReason}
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
                  disabled={busy}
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
                  disabled={busy}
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
            disabled={busy}
            onClick={requestClose}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
          >
            Cancel
          </Button>
          <SubmitButton type="submit" buttonText="Submit" loading={busy} />
        </DialogActions>
      </CustomDialog>
      {confirmation}
    </>
  );
}

export function AttendanceReviewDrawer({
  detail,
  date,
  canClose,
  busy,
  onClose,
  onComplete,
}: {
  detail: AttendanceDetail;
  date?: string;
  canClose: boolean;
  busy: boolean;
  onClose: () => void;
  onComplete: () => void;
}) {
  const [busChecked, setBusChecked] = useState(false);
  const counts = attendanceCounts(detail.riders);
  const complete = detail.trip.status === 'Completed';
  const needsClosure = canClose && !complete;
  const pending = Boolean(counts.unmarked || counts.onBoard || counts.flagged);
  const exceptions = detail.riders.filter((rider) => rider.flagReason || rider.didNotRideReason);

  return (
    <TransportDrawer
      title={`${detail.trip.routeName} · ${detail.trip.tripName}`}
      titleBadge={
        <Label color={complete ? 'success' : 'info'}>
          {attendanceTripLabels[detail.trip.status]}
        </Label>
      }
      subtitle={[
        needsClosure ? 'Review trip' : 'Trip summary',
        date && dayjs(date).format('DD/MM/YYYY'),
      ]
        .filter(Boolean)
        .join(' · ')}
      description={
        needsClosure
          ? 'Check attendance and confirm the bus is empty before closing.'
          : 'View recorded attendance and exceptions for this trip.'
      }
      busy={busy}
      onClose={onClose}
    >
      <Stack
        spacing={2}
        sx={{ px: { xs: 2, sm: 3 }, py: 2, overflow: 'auto', flex: 1, minHeight: 0 }}
      >
        <DetailSection
          title="Attendance Totals"
          icon={GlobalIcons.prerequisites}
          helpText="Riders expected for the trip and the outcomes recorded so far."
          sx={{ p: 1 }}
        >
          <DetailGrid desktopColumns={2}>
            {(
              [
                ['Expected', counts.expected],
                ['Boarded', counts.boarded],
                ['Dropped off', counts.dropped],
                ['Did not ride', counts.skipped],
              ] as const
            ).map(([label, value]) => (
              <DetailField key={label} label={label} value={value} labelAppearance="standard" />
            ))}
          </DetailGrid>
        </DetailSection>
        {needsClosure && pending && (
          <Alert severity="warning">
            <Typography variant="subtitle2">Before You Close</Typography>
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
        {exceptions.length > 0 && (
          <DetailSection
            title="Attendance Exceptions"
            icon={GlobalIcons.warning}
            helpText="Reasons students did not ride and flags still open for review."
            sx={{ p: 1 }}
          >
            <Stack spacing={1} divider={<Divider />}>
              {exceptions.map((rider) => (
                <Box key={rider.memberId}>
                  <Typography variant="subtitle2">{rider.name}</Typography>
                  {rider.flagReason && (
                    <DetailField
                      label="Open flag"
                      value={rider.flagReason}
                      labelAppearance="standard"
                    />
                  )}
                  {rider.didNotRideReason && (
                    <DetailField
                      label="Did not ride"
                      value={rider.didNotRideReason}
                      labelAppearance="standard"
                    />
                  )}
                </Box>
              ))}
            </Stack>
          </DetailSection>
        )}
        {needsClosure && (
          <FormBusyRegion busy={busy} label="Closing trip…" showOverlay={false}>
            <FormSectionCard
              title="Bus Check"
              icon={GlobalIcons.transportVehicle}
              descriptionTooltip="Confirm the bus is empty after all riders have an attendance outcome."
              sx={{ p: 1 }}
            >
              <ShakingTextField>
                <FormControlLabel
                  required
                  label="I checked that everyone has left the bus."
                  control={
                    <Checkbox
                      checked={busChecked && !pending}
                      onChange={(_, checked) => setBusChecked(checked)}
                      disabled={pending || busy}
                    />
                  }
                />
              </ShakingTextField>
            </FormSectionCard>
          </FormBusyRegion>
        )}
      </Stack>
      <Stack
        direction="row"
        spacing={1}
        justifyContent="flex-end"
        sx={{
          px: { xs: 2, sm: 3 },
          py: 1.75,
          borderTop: 1,
          borderColor: 'divider',
          flexShrink: 0,
          bgcolor: 'background.paper',
        }}
      >
        <Button
          size="small"
          variant="outlined"
          color="inherit"
          disabled={busy}
          onClick={onClose}
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          {needsClosure ? 'Back to attendance' : 'Close'}
        </Button>
        {needsClosure && (
          <Button
            size="small"
            variant="contained"
            color="inherit"
            disabled={pending || !busChecked}
            loading={busy}
            startIcon={<Iconify icon={GlobalIcons.approvedIcon} />}
            onClick={onComplete}
          >
            Close trip
          </Button>
        )}
      </Stack>
    </TransportDrawer>
  );
}

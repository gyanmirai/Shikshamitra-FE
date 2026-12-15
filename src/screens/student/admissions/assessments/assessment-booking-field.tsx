import dayjs from 'dayjs';
import { useRef, useEffect } from 'react';
import { Stack, Button } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { EmptyContent } from 'src/components/empty-content';
import ShakingTextField from 'src/components/shaking-text-field';
import { StudentFeedback } from 'src/components/student-feedback';
import { useGetAssessmentSessionsQuery } from 'src/redux/student/admissions/admission-assessment-sessions-api';
import { useGetAssessmentSessionSlotsQuery } from 'src/redux/student/admissions/admission-assessment-planning-api';

import { normalizeAssessmentDateTime } from './assessment-date-time';
import { ADMISSION_DATE_TIME_FORMAT } from '../admission-date-formats';
import { getAvailableAssessmentSessions } from './assessment-session-availability';

type Props = {
  admissionOfferingId: string;
  workflowStageDefinitionId: string;
  value: string;
  slotStartsAt?: string;
  onSlotChange?: (value: string) => void;
  onSlotRequirementChange?: (value: boolean) => void;
  slotError?: string;
  onChange: (value: string) => void;
  error?: string;
  disabled: boolean;
  inlineBooking?: boolean;
};

export function AssessmentBookingField({
  admissionOfferingId,
  workflowStageDefinitionId,
  value,
  slotStartsAt = '',
  onSlotChange,
  onSlotRequirementChange,
  slotError,
  onChange,
  error,
  disabled,
  inlineBooking = false,
}: Props) {
  const sessions = useGetAssessmentSessionsQuery(
    {
      admissionOfferingId,
      workflowStageDefinitionId,
    },
    { refetchOnMountOrArgChange: true }
  );
  const available = getAvailableAssessmentSessions(sessions.currentData ?? []);
  const selected = available.find((session) => session.id === value);
  const isIndividual = selected?.sessionType === 'individualInterview';
  const slotRequirementCallback = useRef(onSlotRequirementChange);
  useEffect(() => {
    slotRequirementCallback.current = onSlotRequirementChange;
  }, [onSlotRequirementChange]);
  useEffect(() => {
    slotRequirementCallback.current?.(isIndividual);
  }, [isIndividual]);
  const slots = useGetAssessmentSessionSlotsQuery(value, {
    skip: !isIndividual || !value,
    refetchOnMountOrArgChange: true,
  });
  return (
    <Stack spacing={1}>
      {sessions.isError && (
        <StudentFeedback
          notificationKey="STU-0250"
          presentation="toast"
          severity="error"
          toastAction={
            <Button size="small" color="inherit" onClick={sessions.refetch}>
              Retry
            </Button>
          }
        >
          Unable to load scheduled slots. Retry before booking.
        </StudentFeedback>
      )}
      <ShakingTextField error={Boolean(error)}>
        <CustomSelect
          label={inlineBooking ? 'Scheduled slot' : 'Slot Name'}
          required
          value={value}
          onChange={(next) => {
            onChange(String(next));
            onSlotChange?.('');
          }}
          disabled={disabled || sessions.isError || sessions.isFetching}
          isLoading={sessions.isLoading}
          error={Boolean(error)}
          helperText={error}
          options={available.map((session) => ({
            value: session.id,
            label: `${session.name} · ${dayjs(normalizeAssessmentDateTime(session.startsAt)).format(ADMISSION_DATE_TIME_FORMAT)} · ${session.location} · ${session.capacity - session.bookedCount} Places`,
          }))}
          noOptionsMessage={
            inlineBooking
              ? 'No scheduled slots available'
              : 'No scheduled slots available. Assign a slot from Admissions → Assessments.'
          }
        />
      </ShakingTextField>
      {inlineBooking && !available.length && !sessions.isFetching && !sessions.isError && (
        <EmptyContent
          title="No scheduled slots available"
          sx={{ py: 5, height: 'auto' }}
          slotProps={{ img: { maxWidth: 64 } }}
          action={
            <Button
              size="small"
              variant="outlined"
              disabled={disabled}
              onClick={sessions.refetch}
              startIcon={<Iconify icon="mdi:refresh" />}
              sx={{ mt: 2 }}
            >
              Refresh
            </Button>
          }
        />
      )}
      {isIndividual && (
        <>
          {slots.isError && (
            <StudentFeedback
              notificationKey="STU-0252"
              presentation="toast"
              severity="error"
              toastAction={
                <Button size="small" color="inherit" onClick={slots.refetch}>
                  Retry
                </Button>
              }
            >
              Unable to load interview slots. Retry before booking.
            </StudentFeedback>
          )}
          <ShakingTextField error={Boolean(slotError)}>
            <CustomSelect
              label="Interview Time Slot"
              required
              error={Boolean(slotError)}
              helperText={slotError}
              value={slotStartsAt}
              isLoading={slots.isLoading}
              disabled={disabled || slots.isFetching || slots.isError}
              onChange={(next) => onSlotChange?.(String(next))}
              options={(slots.currentData ?? []).map((slot) => ({
                value: slot.startsAt,
                label: `${dayjs(slot.startsAt).format(ADMISSION_DATE_TIME_FORMAT)} – ${dayjs(
                  slot.endsAt
                ).format('h:mm A')}`,
              }))}
              noOptionsMessage="No interview times are available. Choose another slot."
            />
          </ShakingTextField>
        </>
      )}
    </Stack>
  );
}

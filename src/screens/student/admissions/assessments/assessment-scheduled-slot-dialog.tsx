'use client';

import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';
import { useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';
import { Alert, Stack, Button, Skeleton, TextField, DialogActions } from '@mui/material';
import {
  useGetAssessmentSessionByIdQuery,
  useGetAssessmentSessionResourcesQuery,
  useUpdateSharedAssessmentSessionMutation,
  useCancelSharedAssessmentSessionMutation,
} from 'src/redux/student/admissions/admission-assessment-planning-api';

import { assessmentErrorMessage } from './assessment-utils';
import { ADMISSION_DATE_FORMAT } from '../admission-date-formats';
import { formatAssessmentSlotName } from './assessment-slot-name';
import { useAdmissionCloseGuard } from '../use-admission-close-guard';
import { useAssessmentPermissions } from './use-assessment-permissions';
import { sessionBookingInput } from './assessment-student-booking-model';
import { formatAssessmentSchedule, assessmentDateTimeTimestamp } from './assessment-date-time';

const clockParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const schoolDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function AssessmentScheduledSlotDialog({
  id,
  onClose,
}: {
  id: string;
  onClose: () => void;
}) {
  const permissions = useAssessmentPermissions();
  const slot = useGetAssessmentSessionByIdQuery(id, { refetchOnMountOrArgChange: true });
  const [updateSlot, updating] = useUpdateSharedAssessmentSessionMutation();
  const [cancelSlot, cancelling] = useCancelSharedAssessmentSessionMutation();
  const [edit, setEdit] = useState<{ date: Dayjs | null; roomId: string; stamp: string } | null>(
    null
  );
  const [cancellation, setCancellation] = useState<{
    reason: string;
    stamp: string;
    bookedCount: number;
  } | null>(null);
  const [error, setError] = useState('');
  const resources = useGetAssessmentSessionResourcesQuery(undefined, {
    skip: !edit || !permissions.manageSessions,
  });
  const detail = slot.isError ? undefined : slot.currentData;
  const busy = updating.isLoading || cancelling.isLoading;
  const canManage =
    permissions.manageSessions &&
    !!detail &&
    detail.canManage !== false &&
    !detail.isCancelled &&
    assessmentDateTimeTimestamp(detail.startsAt) > Date.now();
  const canReschedule =
    canManage && (detail?.sessionType !== 'individualInterview' || detail.bookedCount === 0);
  const canCancel = canManage && permissions.book;
  const schedule = formatAssessmentSchedule(detail?.startsAt, detail?.endsAt);
  const slotDate =
    detail && schedule ? schoolDate.format(assessmentDateTimeTimestamp(detail.startsAt)) : '';
  const dirty =
    !!edit &&
    (edit.date?.format('YYYY-MM-DD') !== slotDate || edit.roomId !== (detail?.roomId ?? ''));
  const guard = useAdmissionCloseGuard(dirty, busy, !!edit);
  const room = resources.currentData?.rooms.find((item) => item.id === edit?.roomId);
  const close = () =>
    guard.requestNavigation(() => {
      if (busy) return;
      if (edit) {
        setEdit(null);
        setError('');
      } else onClose();
    });
  const reschedule = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canReschedule || !detail || !edit?.date?.isValid() || !room || busy) return;
    const date = edit.date.format('YYYY-MM-DD');
    const atSchoolTime = (value: string) =>
      `${date}T${clockParts.format(assessmentDateTimeTimestamp(value))}:00+05:30`;
    const startsAt = atSchoolTime(detail.startsAt);
    if (Date.parse(startsAt) <= Date.now()) {
      setError('Choose a future date for this slot.');
      return;
    }
    const capacity =
      detail.sessionType === 'individualInterview'
        ? detail.capacity
        : Math.min(room.capacity, detail.slotTemplateId ? 10000 : detail.capacity);
    if (capacity < detail.bookedCount) {
      setError('Choose a room with enough seats for the booked students.');
      return;
    }
    setError('');
    try {
      await updateSlot({
        id,
        body: {
          ...sessionBookingInput(detail),
          startsAt,
          endsAt: atSchoolTime(detail.endsAt),
          roomId: room.id,
          capacity,
          concurrencyStamp: edit.stamp,
        },
      }).unwrap();
      setEdit(null);
      shikshaMitraToast.success({ message: 'Slot rescheduled' });
    } catch (failure) {
      setError(assessmentErrorMessage(failure, 'Unable to reschedule this slot.'));
    }
  };
  const cancel = async () => {
    if (!canManage || !permissions.book || !cancellation?.reason.trim() || busy) return;
    setError('');
    try {
      await cancelSlot({
        id,
        concurrencyStamp: cancellation.stamp,
        notes: cancellation.reason.trim(),
        cancelPendingBookings: true,
      }).unwrap();
      shikshaMitraToast.success({ message: 'Slot cancelled and room released' });
      onClose();
    } catch (failure) {
      setError(assessmentErrorMessage(failure, 'Unable to cancel this slot.'));
    }
  };

  return (
    <>
      <CustomDialog
        open
        fullWidth
        maxWidth="sm"
        title={edit ? 'Reschedule Slot' : 'Scheduled Slot'}
        titleInfo={
          edit
            ? 'The new date or room applies to every booking in this slot.'
            : 'This schedule is shared by the students booked into this slot.'
        }
        titleInfoPlacement="right"
        handleClose={close}
        hasForm={!!edit}
        guardUnsavedChanges={false}
        disableClose={busy}
        formProps={edit ? { onSubmit: reschedule } : undefined}
        titleStatus={
          detail?.isCancelled ? (
            <Label color="error">Cancelled</Label>
          ) : detail?.roomReservationStatus === 2 ? (
            <Label color="warning">Room Approval Pending</Label>
          ) : detail?.roomReservationStatus === 8 ? (
            <Label color="error">Room Rejected</Label>
          ) : undefined
        }
      >
        <DialogScrollContent>
          <Stack spacing={1}>
            {slot.isError ? (
              <Alert
                severity="error"
                action={
                  <Button size="small" onClick={slot.refetch}>
                    Retry
                  </Button>
                }
              >
                Unable to load this slot.
              </Alert>
            ) : !detail ? (
              <Skeleton variant="rounded" height={110} aria-label="Loading scheduled slot" />
            ) : (
              <DetailSection
                title="Schedule"
                icon={GlobalIcons.calendar}
                helpText="Times use the school time zone. Capacity is the maximum number of bookings."
              >
                <DetailGrid>
                  <DetailField
                    label="Slot name"
                    labelAppearance="standard"
                    value={
                      detail.slotTemplateId ? detail.name : formatAssessmentSlotName(detail.name)
                    }
                  />
                  <DetailField label="Date" labelAppearance="standard" value={schedule?.date} />
                  <DetailField label="Time" labelAppearance="standard" value={schedule?.time} />
                  <DetailField label="Room" labelAppearance="standard" value={detail.location} />
                  <DetailField
                    label="Booked / capacity"
                    labelAppearance="standard"
                    value={`${detail.bookedCount} / ${detail.capacity}`}
                  />
                  {detail.interviewerName && (
                    <DetailField
                      label="Interviewer"
                      labelAppearance="standard"
                      value={detail.interviewerName}
                    />
                  )}
                </DetailGrid>
              </DetailSection>
            )}
            {edit && (
              <Stack spacing={1}>
                <DatePicker
                  label="New Date"
                  format={ADMISSION_DATE_FORMAT}
                  value={edit.date}
                  onChange={(date) => setEdit({ ...edit, date })}
                  minDate={dayjs(schoolDate.format(Date.now()))}
                  disabled={busy}
                  slotProps={{ textField: { size: 'small', fullWidth: true, required: true } }}
                />
                <CustomSelect
                  size="small"
                  label="Institute Room"
                  isSearch
                  required
                  isLoading={resources.isLoading}
                  disabled={busy || resources.isError}
                  value={edit.roomId}
                  options={(resources.currentData?.rooms ?? []).map((item) => ({
                    label: `${item.roomName} · ${item.buildingName}`,
                    value: item.id,
                  }))}
                  onChange={(value) => setEdit({ ...edit, roomId: String(value) })}
                />
                {resources.isError && (
                  <Alert
                    severity="error"
                    action={
                      <Button size="small" onClick={resources.refetch}>
                        Retry
                      </Button>
                    }
                  >
                    Unable to load Institute rooms.
                  </Alert>
                )}
              </Stack>
            )}
            {!cancellation && error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogScrollContent>
        {(edit || canCancel || canReschedule) && (
          <DialogActions>
            {edit ? (
              <>
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  onClick={close}
                  disabled={busy}
                  startIcon={<Iconify icon="mdi:arrow-left" />}
                >
                  Back
                </Button>
                <Button
                  size="small"
                  type="submit"
                  variant="contained"
                  color="inherit"
                  disabled={busy || !canReschedule || !room || !edit.date?.isValid()}
                  startIcon={<Iconify icon={GlobalIcons.submit} />}
                >
                  Save
                </Button>
              </>
            ) : (
              <>
                {canCancel && detail && (
                  <Button
                    size="small"
                    color="error"
                    startIcon={<Iconify icon="mdi:calendar-remove-outline" />}
                    onClick={() =>
                      setCancellation({
                        reason: '',
                        stamp: detail.concurrencyStamp,
                        bookedCount: detail.bookedCount,
                      })
                    }
                  >
                    Cancel slot
                  </Button>
                )}
                {canReschedule && detail && (
                  <Button
                    size="small"
                    variant="contained"
                    color="inherit"
                    startIcon={<Iconify icon="mdi:calendar-edit-outline" />}
                    onClick={() =>
                      setEdit({
                        date: dayjs(slotDate),
                        roomId: detail.roomId ?? '',
                        stamp: detail.concurrencyStamp,
                      })
                    }
                  >
                    Reschedule
                  </Button>
                )}
              </>
            )}
          </DialogActions>
        )}
      </CustomDialog>
      {cancellation && (
        <ConfirmDialog
          open
          title="Cancel Scheduled Slot?"
          icon="warning"
          disableCancel={busy}
          disableEscapeKeyDown={busy}
          disableBackdropClick={busy}
          onClose={() => {
            if (!busy) {
              setCancellation(null);
              setError('');
            }
          }}
          content={
            <Stack spacing={1}>
              <Alert severity="warning">
                This releases the room and cancels {cancellation.bookedCount} student bookings.
              </Alert>
              <TextField
                size="small"
                label="Cancellation Reason"
                value={cancellation.reason}
                onChange={(event) =>
                  setCancellation({ ...cancellation, reason: event.target.value })
                }
                required
                disabled={busy}
                slotProps={{ htmlInput: { maxLength: 1024 } }}
              />
              {error && <Alert severity="error">{error}</Alert>}
            </Stack>
          }
          action={
            <Button
              size="small"
              variant="contained"
              color="error"
              onClick={cancel}
              disabled={busy || !cancellation.reason.trim() || !canManage}
            >
              Cancel Slot
            </Button>
          }
        />
      )}
      {guard.confirmation}
    </>
  );
}

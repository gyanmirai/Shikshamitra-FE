'use client';

import type { Dayjs } from 'dayjs';
import type { AssessmentSlot } from 'src/redux/student/admissions/admission-assessment-slots-api';
import type { AssessmentRosterItem } from 'src/redux/student/admissions/admission-assessment-roster-api';
import type { ConfirmAssessmentSlotAssignment } from 'src/redux/student/admissions/admission-assessment-slot-assignments-api';
import type {
  AssessmentSessionStaff,
  AssessmentBookingPreview,
} from 'src/redux/student/admissions/admission-assessment-types';

import dayjs from 'dayjs';
import { useFormik } from 'formik';
import { mixed, object, string } from 'yup';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { DatePicker } from '@mui/x-date-pickers';
import { useRef, useMemo, useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { LoadingButton } from 'src/components/loading-button';
import ShakingTextField from 'src/components/shaking-text-field';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { GroupedRoomSelector } from 'src/components/room-selection/GroupedRoomSelector';
import { sortRoomOptions, createRoomOption } from 'src/components/room-selection/roomOptions';
import { Box, Stack, Button, Divider, Skeleton, Typography, DialogActions } from '@mui/material';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';
import { useLazyGetAssessmentSlotsQuery } from 'src/redux/student/admissions/admission-assessment-slots-api';
import { useGetAssessmentSessionResourcesQuery } from 'src/redux/student/admissions/admission-assessment-planning-api';
import {
  useGetAssessmentSlotOccupancyQuery,
  useConfirmAssessmentSlotAssignmentMutation,
  usePreviewAssessmentSlotAssignmentMutation,
} from 'src/redux/student/admissions/admission-assessment-slot-assignments-api';

import { assessmentErrorMessage } from './assessment-utils';
import { formatAssessmentSchedule } from './assessment-date-time';
import { ADMISSION_DATE_FORMAT } from '../admission-date-formats';
import { formatAssessmentSlotTime } from './assessment-slot-format';
import {
  reviewSlotAssignment,
  assessmentSlotPageSize,
  isDefinitiveSlotAssignmentFailure,
} from './assessment-slot-assignment-model';

type Props = {
  rows: Pick<AssessmentRosterItem, 'applicationId' | 'stageInstanceId' | 'applicantName'>[];
  initialSlot?: AssessmentSlot;
  onClose: () => void;
  onSaved: () => void;
};

type AssignmentForm = {
  slot: AssessmentSlot | null;
  date: Dayjs | null;
  roomId: string;
  interviewerId: string;
};

const schoolDateFormatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const slotLabel = (slot: AssessmentSlot) =>
  `${slot.name} · ${formatAssessmentSlotTime(slot.startsAt)}–${formatAssessmentSlotTime(slot.endsAt)}`;
const needsInterviewer = (slot: AssessmentSlot | null) =>
  Boolean(slot && slot.assessmentType !== 'exam');
const staffOption = (staff: AssessmentSessionStaff) => ({ label: staff.name, value: staff.id });

function assignmentErrorMessage(failure: unknown, fallback: string) {
  const message = assessmentErrorMessage(failure, fallback);
  return message === 'Choose a name and future assessment time.'
    ? 'Choose a future date or a slot that starts later.'
    : message;
}

const schema = object({
  slot: mixed<AssessmentSlot>().nullable().required('Select a slot'),
  date: mixed<Dayjs>()
    .nullable()
    .required('Select a date')
    .test('current-school-date', 'Select today or a later date', (value) =>
      Boolean(
        value?.isValid() && value.format('YYYY-MM-DD') >= schoolDateFormatter.format(new Date())
      )
    ),
  roomId: string().required('Select a room'),
  interviewerId: string().when('slot', {
    is: needsInterviewer,
    then: (field) => field.required('Select an interviewer'),
  }),
});

export function AssessmentSlotAssignmentDialog({ rows, initialSlot, onClose, onSaved }: Props) {
  const resources = useGetAssessmentSessionResourcesQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const [getSlots] = useLazyGetAssessmentSlotsQuery();
  const [previewAssignment] = usePreviewAssessmentSlotAssignmentMutation();
  const [confirmAssignment, confirmState] = useConfirmAssessmentSlotAssignmentMutation();
  const [preview, setPreview] = useState<AssessmentBookingPreview | null>(null);
  const [confirmation, setConfirmation] = useState<ConfirmAssessmentSlotAssignment | null>(null);
  const [discard, setDiscard] = useState(false);
  const confirming = useRef(false);
  const stageInstanceIds = rows.map((row) => row.stageInstanceId);

  const submitConfirmation = async (command: ConfirmAssessmentSlotAssignment) => {
    if (confirming.current) return;
    confirming.current = true;
    setConfirmation(command);
    try {
      const result = await confirmAssignment(command).unwrap();
      shikshaMitraToast.success({
        message: `Slot assigned to ${result.bookedCount} ${result.bookedCount === 1 ? 'student' : 'students'}${result.session.roomReservationStatus === 2 ? ' · Room approval pending' : ''}`,
      });
      onSaved();
    } catch (failure) {
      shikshaMitraToast.error({
        message: assignmentErrorMessage(failure, 'Could not confirm the assignment. Try again.'),
      });
      if (isDefinitiveSlotAssignmentFailure(failure)) {
        setConfirmation(null);
        setPreview(null);
      }
    } finally {
      confirming.current = false;
    }
  };

  const formik = useFormik<AssignmentForm>({
    initialValues: { slot: initialSlot ?? null, date: null, roomId: '', interviewerId: '' },
    validationSchema: schema,
    onSubmit: async ({ slot, date, roomId, interviewerId }) => {
      if (!slot || !date?.isValid() || !rows.length || confirmation || resources.isError) return;
      const input = {
        slotId: slot.id,
        date: date.format('YYYY-MM-DD'),
        roomId,
        ...(needsInterviewer(slot) && { interviewerId }),
      };
      const review = preview && reviewSlotAssignment(rows, preview, slot.assessmentType);
      if (preview && review?.bookings.length) {
        await submitConfirmation({
          ...input,
          previewFingerprint: preview.previewFingerprint,
          bookings: review.bookings,
          idempotencyKey: crypto.randomUUID(),
        });
        return;
      }
      setPreview(null);
      try {
        const result = await previewAssignment({
          ...input,
          stageInstanceIds,
        }).unwrap();
        const resultReview = reviewSlotAssignment(rows, result, slot.assessmentType);
        if (resultReview.error) {
          shikshaMitraToast.error({ message: resultReview.error });
          return;
        }
        setPreview(result);
      } catch (failure) {
        shikshaMitraToast.error({
          message: assignmentErrorMessage(failure, 'Could not check availability. Try again.'),
        });
      }
    },
  });

  const { slot, date, roomId, interviewerId } = formik.values;
  const review = slot && preview ? reviewSlotAssignment(rows, preview, slot.assessmentType) : null;
  const busy = formik.isSubmitting || confirmState.isLoading;
  const locked = busy || Boolean(confirmation);
  const resourceRooms = resources.currentData?.rooms;
  const rooms = useMemo(
    () =>
      sortRoomOptions((resourceRooms ?? []).filter((room) => room.capacity > 0).map(createRoomOption)),
    [resourceRooms]
  );
  const selectedRoom = rooms.find((room) => room.id === roomId) ?? null;
  const slotDate = date?.isValid() ? date.format('YYYY-MM-DD') : '';
  const occupancyInput =
    slot &&
    selectedRoom &&
    !resources.isError &&
    slotDate >= schoolDateFormatter.format(new Date()) &&
    stageInstanceIds.length
      ? { slotId: slot.id, date: slotDate, roomId, stageInstanceIds }
      : skipToken;
  const occupancy = useGetAssessmentSlotOccupancyQuery(occupancyInput, {
    refetchOnMountOrArgChange: true,
  });
  const assignedCount = occupancy.isError ? 'Unavailable' : (occupancy.currentData?.bookedCount ?? '—');
  const interviewers = (resources.currentData?.interviewers ?? []).map(staffOption);
  const feedback = (field: keyof AssignmentForm) => {
    const message = formik.touched[field] && formik.errors[field];
    return { error: Boolean(message), helperText: message || undefined };
  };
  const update = <K extends keyof AssignmentForm>(field: K, value: AssignmentForm[K]) => {
    setPreview(null);
    formik.setValues({
      ...formik.values,
      [field]: value,
      ...(field === 'slot' && { interviewerId: '' }),
    });
  };
  const requestClose = () => {
    if (busy || confirming.current) return;
    if (formik.dirty || confirmation) setDiscard(true);
    else onClose();
  };

  return (
    <>
      <CustomDialog
        open
        title="Assign Assessment Slot"
        titleInfo="Check availability for the selected students before confirming their booking."
        handleClose={requestClose}
        guardUnsavedChanges={false}
        disableClose={busy}
        maxWidth="sm"
        formProps={{
          noValidate: true,
          onSubmit: (event) => {
            event.preventDefault();
            formik.handleSubmit();
          },
        }}
      >
        <DialogScrollContent>
          <Stack spacing={2}>
            {resources.isError && (
              <StudentFeedback
                notificationKey="STU-1056"
                presentation="inline"
                severity="error"
                role="alert"
                action={
                  <Button size="small" onClick={() => resources.refetch()}>
                    Retry
                  </Button>
                }
              >
                Could not load rooms and interviewers.
              </StudentFeedback>
            )}
            {confirmation && !busy && (
              <StudentFeedback notificationKey="STU-1058" presentation="inline" severity="warning">
                The booking outcome is unknown. Retry confirmation to check this same booking.
              </StudentFeedback>
            )}
            <FormSectionCard
              title="Assignment Details"
              icon={GlobalIcons.calendar}
              titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
            >
              <Stack spacing={2}>
                <ShakingTextField error={feedback('slot').error}>
                  <PaginatedSearchSelect<AssessmentSlot>
                    label="Slot"
                    name="slot"
                    size="small"
                    required
                    fullWidth
                    minChars={0}
                    disabled={locked}
                    value={slot}
                    getOptionLabel={slotLabel}
                    isOptionEqualToValue={(option, selected) => option.id === selected.id}
                    filterOptions={(options) => options}
                    onChange={(_, option) => update('slot', option)}
                    onBlur={formik.handleBlur}
                    fetchOptions={async (query, page) => {
                      const search =
                        query && (!slot || query !== slotLabel(slot)) ? query : undefined;
                      const data = await getSlots(
                        {
                          search,
                          skipCount: (page - 1) * assessmentSlotPageSize,
                          maxResultCount: assessmentSlotPageSize,
                        },
                        true
                      ).unwrap();
                      return {
                        data: data.items,
                        hasMore: page * assessmentSlotPageSize < data.totalCount,
                      };
                    }}
                    noOptionsText="No assessment slots found"
                    {...feedback('slot')}
                  />
                </ShakingTextField>
                <ShakingTextField error={feedback('date').error}>
                  <DatePicker
                    label="Date"
                    name="date"
                    format={ADMISSION_DATE_FORMAT}
                    value={date}
                    minDate={dayjs(schoolDateFormatter.format(new Date()))}
                    disabled={locked}
                    onChange={(value) => update('date', value)}
                    slotProps={{
                      textField: {
                        size: 'small',
                        fullWidth: true,
                        required: true,
                        onBlur: formik.handleBlur,
                        ...feedback('date'),
                      },
                    }}
                  />
                </ShakingTextField>
                <ShakingTextField error={feedback('roomId').error}>
                  <GroupedRoomSelector
                    required
                    showRoomNameOnly
                    label="Institute room"
                    name="roomId"
                    value={selectedRoom}
                    options={rooms}
                    onChange={(room) => update('roomId', Array.isArray(room) ? '' : (room?.id ?? ''))}
                    onBlur={formik.handleBlur}
                    loading={resources.isLoading}
                    disabled={locked || resources.isError}
                    noOptionsText="No rooms with usable capacity"
                    {...feedback('roomId')}
                  />
                </ShakingTextField>
                {needsInterviewer(slot) && (
                  <ShakingTextField error={feedback('interviewerId').error}>
                    <CustomSelect
                      required
                      isSearch
                      label="Interviewer"
                      name="interviewerId"
                      size="small"
                      value={interviewerId}
                      options={interviewers}
                      onChange={(id) => update('interviewerId', String(id))}
                      onBlur={formik.handleBlur}
                      isLoading={resources.isLoading}
                      disabled={locked || resources.isError}
                      noOptionsMessage="No available interviewers"
                      {...feedback('interviewerId')}
                    />
                  </ShakingTextField>
                )}
                <Stack spacing={1}>
                  <Divider />
                  <Stack
                    direction="row"
                    spacing={2}
                    divider={<Divider orientation="vertical" flexItem />}
                  >
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="caption" color="text.secondary">
                        Room capacity
                      </Typography>
                      <Typography variant="subtitle2">{selectedRoom?.capacity ?? '—'}</Typography>
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="caption" color="text.secondary">
                        Students already assigned
                      </Typography>
                      <Typography
                        component="div"
                        variant="subtitle2"
                        aria-live="polite"
                        aria-busy={occupancy.isFetching}
                      >
                        {occupancy.isFetching && !occupancy.currentData ? (
                          <Skeleton width={24} aria-label="Loading assigned student count" />
                        ) : assignedCount}
                      </Typography>
                    </Box>
                  </Stack>
                </Stack>
              </Stack>
            </FormSectionCard>
            {preview && (
              <Stack spacing={1}>
                {(preview.requiresRoomApproval || preview.warnings.length > 0) && (
                  <StudentFeedback
                    notificationKey="STU-1059"
                    presentation="inline"
                    severity="warning"
                  >
                    <Stack spacing={0.5}>
                      {preview.requiresRoomApproval && <span>Room approval is required.</span>}
                      {preview.warnings.map((warning) => (
                        <span key={warning}>{warning}</span>
                      ))}
                    </Stack>
                  </StudentFeedback>
                )}
                {slot?.assessmentType === 'individualInterview' &&
                  Boolean(review?.bookings.length) && (
                    <Box component="ul" sx={{ m: 0, pl: 3, typography: 'body2' }}>
                      {review?.bookings.map((booking) => {
                        const student = rows.find(
                          (row) => row.stageInstanceId === booking.stageInstanceId
                        );
                        const time = formatAssessmentSchedule(booking.slotStartsAt)?.time;
                        return (
                          <li key={booking.stageInstanceId}>
                            {student?.applicantName} · {time}
                          </li>
                        );
                      })}
                    </Box>
                  )}
              </Stack>
            )}
          </Stack>
        </DialogScrollContent>
        <DialogActions>
          <Button
            size="small"
            variant="outlined"
            onClick={requestClose}
            disabled={busy}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
          >
            Cancel
          </Button>
          <LoadingButton
            size="small"
            variant="contained"
            type={confirmation ? 'button' : 'submit'}
            onClick={confirmation ? () => submitConfirmation(confirmation) : undefined}
            loading={busy}
            disabled={!confirmation && (!rows.length || resources.isLoading || resources.isError)}
            startIcon={<Iconify icon={GlobalIcons.submit} />}
          >
            {confirmation
              ? 'Retry confirmation'
              : review?.bookings.length
                ? 'Assign slot'
                : 'Submit'}
          </LoadingButton>
        </DialogActions>
      </CustomDialog>
      {discard &&
        renderUnsavedConfirmation(
          () => setDiscard(false),
          onClose,
          confirmation
            ? {
                title: 'Close Assignment?',
                description:
                  'The booking may have been saved. Check the student’s assessment before assigning again.',
                discardLabel: 'Close assignment',
              }
            : undefined
        )}
    </>
  );
}

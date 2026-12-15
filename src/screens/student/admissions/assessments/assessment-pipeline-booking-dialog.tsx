import type { AssessmentSlot } from 'src/redux/student/admissions/admission-assessment-slots-api';
import type { AdmissionApplicationStage } from 'src/redux/student/admissions/admission-applications-api';
import type { ManagedApplicationAssessment } from 'src/redux/student/admissions/admission-assessment-types';

import { useFormik } from 'formik';
import { useRef, useState } from 'react';
import { object, string, boolean } from 'yup';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { EmptyContent } from 'src/components/empty-content';
import { LoadingButton } from 'src/components/loading-button';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Box, Alert, Stack, Button, Skeleton, Typography, DialogActions } from '@mui/material';
import { useGetAdmissionApplicationQuery } from 'src/redux/student/admissions/admission-applications-api';
import { useGetAssessmentSessionsQuery } from 'src/redux/student/admissions/admission-assessment-sessions-api';
import {
  useGetAssessmentSlotsQuery,
  useCreateAssessmentSlotMutation,
} from 'src/redux/student/admissions/admission-assessment-slots-api';

import { assessmentErrorMessage } from './assessment-utils';
import { useAssessmentActions } from './use-assessment-actions';
import { AssessmentBookingField } from './assessment-booking-field';
import { AssessmentSlotEditorDialog } from './assessment-slot-dialog';
import { useAdmissionDraftGuard } from '../use-admission-draft-guard';
import { useAssessmentPermissions } from './use-assessment-permissions';
import { assessmentSlotPageSize } from './assessment-slot-assignment-model';
import { getAvailableAssessmentSessions } from './assessment-session-availability';
import { AssessmentSlotAssignmentDialog } from './assessment-slot-assignment-dialog';

import type { AssessmentActionValues } from './assessment-action-model';

type Props = {
  assessment: ManagedApplicationAssessment;
  admissionOfferingId: string;
  stage: AdmissionApplicationStage;
  disabled: boolean;
  onClose: () => void;
};

type SavedSlotStep = { mode: 'pick' | 'create' } | { mode: 'assign'; slot: AssessmentSlot };

const bookingSchema = object({
  sessionId: string().required('Choose a slot'),
  requiresSlot: boolean(),
  slotStartsAt: string().when('requiresSlot', {
    is: true,
    then: (schema) => schema.required('Choose an interview time slot'),
  }),
});

export function AssessmentPipelineBookingDialog({
  preferSavedSlots = true,
  disabled,
  ...props
}: Props & { preferSavedSlots?: boolean }) {
  const { view, book, manageSessions } = useAssessmentPermissions();
  const { assessment, stage, onClose } = props;
  const canBook = view && book && assessment.canBook && !disabled;

  return preferSavedSlots && view && book && manageSessions ? (
    <SavedSlotBookingDialog
      assessment={assessment}
      stage={stage}
      disabled={!canBook}
      onClose={onClose}
    />
  ) : (
    <ScheduledSlotBookingDialog {...props} canBook={canBook} />
  );
}

function SavedSlotBookingDialog({
  assessment,
  stage,
  disabled,
  onClose,
}: Omit<Props, 'admissionOfferingId'>) {
  const [step, setStep] = useState<SavedSlotStep>({ mode: 'pick' });
  const application = useGetAdmissionApplicationQuery(assessment.applicationId);
  const slots = useGetAssessmentSlotsQuery(
    { skipCount: 0, maxResultCount: assessmentSlotPageSize },
    { refetchOnMountOrArgChange: true }
  );
  const [createSlot] = useCreateAssessmentSlotMutation();
  const canCreate = !slots.isFetching && !slots.isError && slots.currentData?.totalCount === 0;

  if (step.mode === 'create') {
    return (
      <AssessmentSlotEditorDialog
        initialName={[application.currentData?.standardName, stage.name].filter(Boolean).join(' · ')}
        onClose={() => setStep((current) => (current.mode === 'create' ? { mode: 'pick' } : current))}
        onSave={async (input) => {
          const slot = await createSlot(input).unwrap();
          shikshaMitraToast.success({ message: 'Assessment slot created' });
          setStep({ mode: 'assign', slot });
        }}
      />
    );
  }

  if (step.mode === 'assign' || slots.currentData?.totalCount) {
    return (
      <AssessmentSlotAssignmentDialog
        rows={[
          {
            applicationId: assessment.applicationId,
            stageInstanceId: assessment.stageInstanceId,
            applicantName: application.currentData?.applicantName || 'Student',
          },
        ]}
        initialSlot={step.mode === 'assign' ? step.slot : undefined}
        onClose={onClose}
        onSaved={onClose}
      />
    );
  }

  return (
    <CustomDialog
      open
      title="Book Assessment Slot"
      titleInfo="Use a saved assessment slot to choose a booking date and room."
      maxWidth="sm"
      handleClose={onClose}
      guardUnsavedChanges={false}
      hasForm={false}
    >
      <DialogScrollContent>
        {slots.isError ? (
          <Alert
            severity="error"
            action={
              <Button size="small" color="inherit" onClick={slots.refetch}>
                Retry
              </Button>
            }
          >
            Could not load assessment slots.
          </Alert>
        ) : canCreate ? (
          <EmptyContent
            title="No assessment slots saved"
            sx={{ py: 3, height: 'auto' }}
            slotProps={{ img: { maxWidth: 80 } }}
          />
        ) : (
          <Box role="status" aria-label="Loading assessment slots">
            <Skeleton variant="rounded" height={80} />
          </Box>
        )}
      </DialogScrollContent>
      <DialogActions>
        <Button
          size="small"
          color="inherit"
          variant="outlined"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          onClick={onClose}
        >
          Cancel
        </Button>
        {canCreate && (
          <Button
            size="small"
            color="inherit"
            variant="contained"
            startIcon={<Iconify icon="mdi:plus" />}
            disabled={disabled}
            onClick={() => setStep({ mode: 'create' })}
          >
            Create slot
          </Button>
        )}
      </DialogActions>
    </CustomDialog>
  );
}

function ScheduledSlotBookingDialog({
  assessment,
  admissionOfferingId,
  stage,
  canBook,
  onClose,
}: Omit<Props, 'disabled'> & { canBook: boolean }) {
  const [snapshot] = useState(assessment);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const application = useGetAdmissionApplicationQuery(assessment.applicationId);
  const scopeKey = { admissionOfferingId, workflowStageDefinitionId: stage.definitionStageId };
  const sessions = useGetAssessmentSessionsQuery(scopeKey);
  const run = useAssessmentActions(snapshot);
  const applicantName = application.currentData?.applicantName || 'Student';
  const classAndStage = [application.currentData?.standardName, stage.name]
    .filter(Boolean)
    .join(' · ');

  const booking = useFormik<AssessmentActionValues>({
    initialValues: {
      sessionId: '',
      slotStartsAt: '',
      requiresSlot: false,
      attendance: 'present',
      outcome: '',
      approved: true,
      marks: '',
      notes: '',
    },
    validationSchema: bookingSchema,
    onSubmit: async (values) => {
      if (!canBook || !bookingReady || submitting.current) return;
      submitting.current = true;
      setError('');
      try {
        await run('book', values);
        shikshaMitraToast.success({ message: 'Assessment slot booked' });
        onClose();
      } catch (failure) {
        setError(assessmentErrorMessage(failure));
      } finally {
        submitting.current = false;
      }
    },
  });
  const busy = booking.isSubmitting;
  const guard = useAdmissionDraftGuard({
    dirty: booking.dirty,
    busy,
    reset: booking.resetForm,
  });
  const close = () => guard.requestNavigation(onClose);
  const selectedSession = getAvailableAssessmentSessions(sessions.currentData ?? []).find(
    (item) => item.id === booking.values.sessionId
  );
  const bookingReady =
    !!selectedSession &&
    !sessions.isFetching &&
    !sessions.isError &&
    (!booking.values.requiresSlot || !!booking.values.slotStartsAt);

  return (
    <>
      <CustomDialog
        open
        title="Book Assessment Slot"
        titleInfo="Choose an available scheduled slot for this applicant."
        maxWidth="sm"
        handleClose={close}
        guardUnsavedChanges={false}
        disableClose={busy}
        formProps={{
          noValidate: true,
          onSubmit: (event) => {
            event.preventDefault();
            booking.handleSubmit();
          },
        }}
      >
        <DialogScrollContent>
          <FormBusyRegion busy={busy} label="Booking assessment slot…">
            <Stack spacing={2}>
              <Box sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                {application.isLoading ? (
                  <Skeleton />
                ) : (
                  <Typography variant="subtitle2">{applicantName}</Typography>
                )}
                <Typography variant="body2" color="text.secondary">
                  {classAndStage}
                </Typography>
              </Box>
              {error && (
                <StudentFeedback notificationKey="STU-0263" presentation="persistent" severity="error">
                  {error}
                </StudentFeedback>
              )}
              <AssessmentBookingField
                {...scopeKey}
                value={booking.values.sessionId}
                slotStartsAt={booking.values.slotStartsAt}
                onChange={(value) => booking.setFieldValue('sessionId', value)}
                onSlotChange={(value) => booking.setFieldValue('slotStartsAt', value)}
                onSlotRequirementChange={(value) =>
                  booking.setFieldValue('requiresSlot', value, false)
                }
                error={booking.touched.sessionId ? booking.errors.sessionId : undefined}
                slotError={
                  booking.touched.slotStartsAt ? booking.errors.slotStartsAt : undefined
                }
                disabled={busy || !canBook}
                inlineBooking
              />
            </Stack>
          </FormBusyRegion>
        </DialogScrollContent>
        <DialogActions>
          <Button
            type="button"
            size="small"
            color="inherit"
            variant="outlined"
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            disabled={busy}
            onClick={close}
          >
            Cancel
          </Button>
          <LoadingButton
            size="small"
            color="inherit"
            variant="contained"
            type="submit"
            startIcon={<Iconify icon={GlobalIcons.calendar} />}
            loading={busy}
            disabled={!canBook || !bookingReady}
          >
            Book slot
          </LoadingButton>
        </DialogActions>
      </CustomDialog>
      {guard.confirmation}
    </>
  );
}

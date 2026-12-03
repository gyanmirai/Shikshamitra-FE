import type { RecordChange } from 'src/redux/student/records/student-record-changes-api';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useRouter } from 'next/navigation';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { useRef, useState, useEffect } from 'react';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { studentPaths } from 'src/constants/student-menu';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';
import {
  Box,
  Alert,
  Stack,
  Button,
  Skeleton,
  TextField,
  Typography,
  DialogActions,
} from '@mui/material';
import {
  useCreateStudentDivisionChangeMutation,
  useGetStudentDivisionChangeOptionsQuery,
} from 'src/redux/student/records/student-record-changes-api';

const reasonLimit = 2000;
const divisionDraftSchema = Yup.object({
  divisionId: Yup.string().required('Choose a division.'),
  reason: Yup.string()
    .trim()
    .min(3, 'Explain the requested change.')
    .max(reasonLimit)
    .required('Enter a reason.'),
});

const divisionTargetErrors: Record<string, string> = {
  'Students:Records:DivisionChangeTargetInvalid':
    'This division is no longer available. Refresh the options and choose a division.',
  'Students:Records:DivisionChangeRollConflict':
    'This roll number is already in use in the selected division. Choose a different division.',
  'Students:Records:DivisionChangeDivisionFull':
    'The selected division is full. Choose a different division.',
  'Students:Records:NoChanges': 'Choose a division different from the current division.',
};
const placementChanged =
  'The student’s placement changed. Refresh the options and review the new placement.';
const placementUnavailable = 'Division changes require an active, editable student enrollment.';

export function StudentDivisionChangeAction({
  studentId,
  academicYearId,
}: {
  studentId: string;
  academicYearId: string;
}) {
  const [open, setOpen] = useState(false);
  const [submittedRequest, setSubmittedRequest] = useState<RecordChange>();

  return (
    <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap">
      <Button
        size="small"
        aria-haspopup="dialog"
        startIcon={<Iconify icon={GlobalIcons.edit} />}
        onClick={() => setOpen(true)}
      >
        Change division
      </Button>
      {submittedRequest && submittedRequest.status !== 'Applied' && (
        <Button
          size="small"
          component={RouterLink}
          href={`${studentPaths.records.changes}?student=${encodeURIComponent(
            studentId
          )}&request=${encodeURIComponent(submittedRequest.id)}`}
        >
          View division change request
        </Button>
      )}
      {open && (
        <StudentDivisionChangeDialog
          studentId={studentId}
          academicYearId={academicYearId}
          onClose={() => setOpen(false)}
          onSubmitted={(change) => {
            setSubmittedRequest(change);
            setOpen(false);
          }}
        />
      )}
    </Stack>
  );
}

export function StudentDivisionChangeDialog({
  studentId,
  academicYearId,
  onClose,
  onSubmitted,
}: {
  studentId: string;
  academicYearId: string;
  onClose: () => void;
  onSubmitted: (change: RecordChange) => void;
}) {
  const router = useRouter();
  const options = useGetStudentDivisionChangeOptionsQuery(studentId, {
    refetchOnMountOrArgChange: true,
  });
  const [create, request] = useCreateStudentDivisionChangeMutation();
  const [selectedSnapshot, setSelectedSnapshot] = useState<string>();
  const [failure, setFailure] = useState<{ message: string; action?: 'refresh' | 'close' }>();
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const submitting = useRef(false);
  const formBody = useRef<HTMLDivElement>(null);
  const lastValidation = useRef(0);
  const announcedNoDivisions = useRef(false);
  const current = options.currentData;
  const matchesYear = current?.academicYearId === academicYearId;
  const divisions = (current?.divisions ?? []).filter(
    (division) => division.id !== current?.divisionId
  );
  const noAlternateDivisions = Boolean(
    current && matchesYear && !options.isError && !divisions.length
  );
  useEffect(() => {
    if (!noAlternateDivisions || options.isFetching || announcedNoDivisions.current) return;
    announcedNoDivisions.current = true;
    shikshaMitraToast.info({ message: 'There are no other divisions available in this class.' });
  }, [noAlternateDivisions, options.isFetching]);
  const selectionChanged = Boolean(selectedSnapshot && selectedSnapshot !== current?.snapshot);
  const ready =
    current &&
    matchesYear &&
    !options.isFetching &&
    !options.isError &&
    !selectionChanged &&
    !failure?.action &&
    divisions.length > 0;

  const form = useFormik({
    initialValues: { divisionId: '', reason: '' },
    validationSchema: divisionDraftSchema,
    onSubmit: async ({ divisionId, reason }, helpers) => {
      if (!ready || selectedSnapshot !== current.snapshot || submitting.current) return;
      if (!divisions.some((item) => item.id === divisionId)) {
        helpers.setFieldError(
          'divisionId',
          'This division is no longer available. Choose another.'
        );
        return;
      }

      const input = {
        studentId,
        divisionId,
        reason: reason.trim(),
        expectedSnapshot: selectedSnapshot,
      };
      const fingerprint = JSON.stringify(input);
      const clientKey =
        attempt.current?.fingerprint === fingerprint ? attempt.current.key : crypto.randomUUID();
      attempt.current = { fingerprint, key: clientKey };
      submitting.current = true;
      setFailure(undefined);
      try {
        const change = await create({ ...input, clientKey }).unwrap();
        if (change.status === 'Applied') {
          shikshaMitraToast.success({ message: 'Division changed.' });
        } else if (change.status === 'Pending') {
          shikshaMitraToast.success({ message: 'Division change submitted for approval.' });
        } else {
          shikshaMitraToast.warning({
            message: 'Open the division change request to review its status.',
          });
        }
        onSubmitted(change);
      } catch (error) {
        const { errorCode } = parseApiProblemDetail(error);
        if (
          errorCode === 'Students:Records:StaleSnapshot' ||
          errorCode === 'Students:Records:ConcurrencyConflict'
        ) {
          setFailure({ message: placementChanged, action: 'refresh' });
        } else if (errorCode === 'Students:Records:DivisionChangeTargetInvalid') {
          setFailure({ message: divisionTargetErrors[errorCode], action: 'refresh' });
        } else if (isPlacementUnavailable(error, errorCode)) {
          setFailure({ message: placementUnavailable, action: 'close' });
        } else if (errorCode && divisionTargetErrors[errorCode]) {
          helpers.setFieldError('divisionId', divisionTargetErrors[errorCode]);
        } else {
          setFailure({
            message:
              'The division change could not be submitted. Your draft is available to retry.',
          });
        }
      } finally {
        submitting.current = false;
      }
    },
  });

  const busy = form.isSubmitting || request.isLoading;
  useEffect(() => {
    if (form.submitCount <= lastValidation.current || form.isValidating) return;
    lastValidation.current = form.submitCount;
    formBody.current
      ?.querySelector<HTMLElement>(
        '[aria-invalid="true"]:not([aria-disabled="true"]):not(:disabled)'
      )
      ?.focus();
  }, [form.isValidating, form.submitCount]);

  const locked = busy || options.isFetching;
  const guard = useUnsavedNavigation(form.dirty, {
    push: router.push,
    blockNavigation: locked,
    guardContextChanges: true,
    renderConfirmation: (keep, discard) =>
      renderUnsavedConfirmation(keep, discard, {
        description: 'Your unsaved division change will be discarded.',
        busy: locked,
      }),
  });
  const close = () => guard.requestNavigation(onClose);
  const refresh = async () => {
    const updated = await options.refetch();
    if (!updated.isSuccess) return;
    setSelectedSnapshot(undefined);
    setFailure(undefined);
    form.setFieldValue('divisionId', '', false);
    form.setFieldTouched('divisionId', false, false);
    form.setFieldError('divisionId', undefined);
  };
  const loadAccessDenied = isPlacementUnavailable(
    options.error,
    parseApiProblemDetail(options.error).errorCode
  );
  const divisionError = form.touched.divisionId ? form.errors.divisionId : undefined;
  const reasonError = form.touched.reason ? form.errors.reason : undefined;
  const refreshRequired = selectionChanged || failure?.action === 'refresh';
  const warning = failure?.message ?? (selectionChanged ? placementChanged : undefined);

  return (
    <>
      <CustomDialog
        open
        title="Change Division"
        titleInfo="Choose another division in the student’s current academic year."
        titleInfoPlacement="right"
        handleClose={close}
        disableClose={locked}
        closeOnBackdropClick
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
          {options.isFetching && !current ? (
            <Stack spacing={1} role="status" aria-label="Loading division options">
              <Skeleton width="40%" />
              <Skeleton variant="rounded" height={40} />
            </Stack>
          ) : options.isError || !current ? (
            <Alert
              severity={loadAccessDenied ? 'info' : 'error'}
              action={
                !loadAccessDenied && (
                  <Button size="small" color="inherit" onClick={refresh} disabled={locked}>
                    Retry
                  </Button>
                )
              }
            >
              {loadAccessDenied ? placementUnavailable : 'Division options could not be loaded.'}
            </Alert>
          ) : !matchesYear ? (
            <Alert severity="info">
              Open the student profile in the current enrollment year to change division.
            </Alert>
          ) : (
            <FormSectionCard
              icon={GlobalIcons.studentProfile}
              title="Placement"
              descriptionTooltip="The student keeps the same class and roll number in the new division."
            >
              <Stack
                component="dl"
                direction="row"
                spacing={3}
                useFlexGap
                flexWrap="wrap"
                sx={{ m: 0 }}
              >
                <Box>
                  <Typography component="dt" variant="caption" color="text.secondary">
                    Class
                  </Typography>
                  <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                    {current.standardName}
                  </Typography>
                </Box>
                <Box>
                  <Typography component="dt" variant="caption" color="text.secondary">
                    Roll number
                  </Typography>
                  <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                    {current.rollNumber ?? 'Unassigned'}
                  </Typography>
                </Box>
              </Stack>
              {warning && (
                <Alert
                  severity="warning"
                  action={
                    refreshRequired && (
                      <Button size="small" color="inherit" onClick={refresh} disabled={locked}>
                        Refresh options
                      </Button>
                    )
                  }
                >
                  {warning}
                </Alert>
              )}
              {!noAlternateDivisions && (
                <Stack ref={formBody} spacing={2}>
                  <ShakingTextField error={Boolean(divisionError)}>
                    <CustomSelect
                      label="New division"
                      name="divisionId"
                      options={divisions}
                      labelKey="name"
                      valueKey="id"
                      required
                      size="small"
                      value={
                        divisions.some((division) => division.id === form.values.divisionId)
                          ? form.values.divisionId
                          : ''
                      }
                      disabled={locked || !ready}
                      onChange={(value) => {
                        setSelectedSnapshot(current.snapshot);
                        form.setFieldValue('divisionId', String(value));
                      }}
                      onBlur={() => form.setFieldTouched('divisionId')}
                      error={Boolean(divisionError)}
                      helperText={divisionError}
                    />
                  </ShakingTextField>
                  <ShakingTextField error={Boolean(reasonError)}>
                    <TextField
                      {...form.getFieldProps('reason')}
                      label="Reason for change"
                      required
                      fullWidth
                      size="small"
                      multiline
                      minRows={2}
                      disabled={locked || !ready}
                      error={Boolean(reasonError)}
                      helperText={reasonError}
                      slotProps={{
                        htmlInput: { maxLength: reasonLimit },
                        inputLabel: { shrink: true },
                      }}
                    />
                  </ShakingTextField>
                </Stack>
              )}
            </FormSectionCard>
          )}
        </DialogScrollContent>
        <DialogActions>
          <Button
            type="button"
            size="small"
            variant="outlined"
            onClick={close}
            disabled={locked}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
          >
            {noAlternateDivisions ? 'Close' : 'Cancel'}
          </Button>
          {!noAlternateDivisions && (
            <Button
              type="submit"
              size="small"
              variant="contained"
              disabled={!ready || locked}
              loading={busy}
              startIcon={<Iconify icon={GlobalIcons.submit} />}
            >
              Submit
            </Button>
          )}
        </DialogActions>
      </CustomDialog>
      {guard.confirmation}
    </>
  );
}

function isPlacementUnavailable(error: unknown, code: string | undefined) {
  const status = error && typeof error === 'object' && 'status' in error ? error.status : undefined;
  return (
    status === 401 ||
    status === 403 ||
    code === 'Students:Records:DivisionChangeRequiresActiveEnrollment' ||
    code === 'Students:Records:RestrictedFields' ||
    code === 'Students:Records:ReadOnly' ||
    code === 'Students:Records:OnboardingIncomplete'
  );
}

'use client';

import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';
import type { RecordsOutcome } from 'src/redux/student/records/student-records-types';
import type { TransitionRow, StudentTransition } from 'src/redux/student/records/student-record-transitions-api';

import dayjs from 'dayjs';
import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatStr } from 'src/utils/format-time';
import CustomSelect from 'src/components/custom-select';
import { formatNumber } from 'src/utils/formate_number';
import { shikshaMitraToast } from 'src/components/toast';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { hasGrantedPermission } from 'src/utils/permissions';
import CustomAccordion from 'src/components/custom-accordian';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { toDateOnly, formatDateOnly } from 'src/utils/date-only';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import DatePickerCalendarHeader from 'src/components/date-picker-calendar-header';
import { Box, Stack, Alert, Button, Skeleton, TextField, Typography, AccordionSummary } from '@mui/material';
import {
  useGetSchoolExitSummaryQuery,
  useGetStudentRecordTransitionQuery,
  useDecideStudentRecordTransitionMutation,
  useSubmitStudentRecordTransitionsMutation,
  usePreviewStudentRecordTransitionsMutation,
} from 'src/redux/student/records/student-record-transitions-api';

import StudentIdentityCard from '../components/student-identity-card';
import { useStudentDrawerExit } from '../components/use-student-drawer-exit';
import StudentAssignmentDrawer from '../onboarding/student-setup/student-assignment-drawer';

const exitTypes = [
  { value: 'Withdraw', label: 'Withdrawal' },
  { value: 'Transfer', label: 'Transfer' },
  { value: 'Graduate', label: 'Graduation' },
];
const schema = Yup.object({
  outcome: Yup.string().oneOf(exitTypes.map((x) => x.value)).required('Choose an exit type.'),
  date: Yup.string().required('Choose a leaving date.').test('date', 'Choose a valid leaving date.', (value) => Boolean(value && dayjs(value).isValid())),
  reason: Yup.string().trim().min(3, 'Explain the exit.').max(1000).required('Enter a reason.'),
});
const isRejectedRequest = (error: unknown) => {
  const status = error && typeof error === 'object' && 'status' in error ? error.status : undefined;
  return typeof status === 'number' && [400, 401, 403, 404, 409, 422].includes(status);
};
type Submission = { academicYearId: string; idempotencyKey: string; items: TransitionRow[] };
type Props = {
  studentId: string;
  academicYearId: string;
  studentName?: string;
  grNumber?: string;
  className?: string;
  transition?: StudentTransition;
  onClose: () => void;
  onSaved?: () => void;
};

export default function SchoolExitDrawer({ studentId, academicYearId, studentName, grNumber, className, transition: suppliedTransition, onClose, onSaved }: Props) {
  const exit = useStudentDrawerExit();
  const router = useRouter();
  const currentYear = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canView = hasGrantedPermission(permissions, 'Students.Records.Transitions.View');
  const canWrite = canView && hasGrantedPermission(permissions, 'Students.Records.Transitions.Add');
  const initialYear = useRef(currentYear);
  const yearChanged = currentYear !== initialYear.current;
  const [discard, setDiscard] = useState(false);
  const [confirmDirect, setConfirmDirect] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<StudentTransition | null>(null);
  const transition = suppliedTransition ?? selectedRequest;
  const [approvalReason, setApprovalReason] = useState('');
  const [approvalTouched, setApprovalTouched] = useState(false);
  const [rejectReasonRequired, setRejectReasonRequired] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [uncertain, setUncertain] = useState<Submission | null>(null);
  const key = useRef(crypto.randomUUID());
  const inFlight = useRef(false);
  const [preview, previewState] = usePreviewStudentRecordTransitionsMutation();
  const [submit, submitState] = useSubmitStudentRecordTransitionsMutation();
  const [decide, decideState] = useDecideStudentRecordTransitionMutation();
  const form = useFormik({ initialValues: { outcome: 'Withdraw', date: dayjs().format('YYYY-MM-DD'), reason: '' }, validationSchema: schema, onSubmit: async () => {
    if (direct) setConfirmDirect(true);
    else await requestExit();
  } });
  const [leavingDate, setLeavingDate] = useState<Dayjs | null>(() => dayjs(form.initialValues.date));
  const read = useGetStudentRecordTransitionQuery(transition?.id ?? '', { skip: !transition || !canView || yearChanged, refetchOnMountOrArgChange: true });
  // Never use the captured table row as current decision authority.
  const saved = transition && canView && !read.isError ? read.currentData : undefined;
  const blockedReadiness = Boolean(saved?.readinessIssues?.length);
  const outcome = saved?.outcome ?? transition?.outcome ?? form.values.outcome as RecordsOutcome;
  const selectedDate =
    form.values.date && dayjs(form.values.date).isValid() ? form.values.date : undefined;
  const effectiveDate =
    toDateOnly(saved?.effectiveDate ?? transition?.effectiveDate ?? selectedDate) || undefined;
  const summary = useGetSchoolExitSummaryQuery({ studentId, academicYearId, outcome, effectiveDate }, { skip: yearChanged || !academicYearId || !canView || !effectiveDate, refetchOnMountOrArgChange: true });
  const data = canView ? summary.currentData : undefined;
  const pending = !transition && Boolean(data?.pendingTransitions.length);
  const direct = data?.canExitDirectly === true;
  const busy = previewState.isLoading || submitState.isLoading || decideState.isLoading || form.isSubmitting;
  const loading = summary.isFetching || Boolean(transition && read.isFetching);
  const missing = !data || Boolean(transition && !saved);
  const requiresReason = Boolean(saved?.outstandingOverrideRequired || data?.fees.status === 'Pending' || data?.library.status === 'Pending');
  const approvalError = approvalTouched && (requiresReason || rejectReasonRequired) && approvalReason.trim().length < 3;
  const failedRead = summary.isError || Boolean(transition && read.isError);
  const verifiedIdentity = canView && !failedRead && Boolean(data?.studentName);
  const locked = busy || yearChanged || loading || missing || failedRead || !canWrite || Boolean(uncertain);
  const editLocked = busy || yearChanged || !canWrite || Boolean(uncertain);
  const navigation = useUnsavedNavigation(
    !exit.closing && Boolean(form.dirty || approvalReason || uncertain),
    { push: router.push, blockNavigation: busy }
  );
  const currentAuthority = useRef({ canWrite, yearChanged });
  currentAuthority.current = { canWrite, yearChanged };
  const dismiss = () => exit.closeAfterExit(onClose);
  const close = () => {
    if (busy) return;
    if (form.dirty || approvalReason || uncertain) setDiscard(true);
    else dismiss();
  };
  const success = (message: string) => {
    shikshaMitraToast.success({ message });
    exit.closeAfterExit(() => {
      onSaved?.();
      onClose();
    });
  };
  async function requestExit() {
    if (inFlight.current || !data?.canSubmit || !canWrite || failedRead || loading || !selectedDate || yearChanged || pending || transition) return;
    inFlight.current = true;
    setFailure(null);
    let body = uncertain;
    try {
      if (!body) {
        const row: TransitionRow = {
          studentId,
          outcome: form.values.outcome as RecordsOutcome,
          effectiveDate: selectedDate,
          reason: form.values.reason.trim(),
          studentConcurrencyStamp: data.studentConcurrencyStamp,
          enrollmentConcurrencyStamp: data.enrollmentConcurrencyStamp,
        };
        const result = await preview({ academicYearId, items: [row] }).unwrap();
        if (!result.canSubmit || !result.items[0]?.ready || result.items[0]?.issues.length) {
          setFailure(result.items[0]?.issues.map((issue) => issue.message).join(' ') || 'This exit cannot be submitted. Refresh the summary and review the school rules.');
          return;
        }
        if (!currentAuthority.current.canWrite || currentAuthority.current.yearChanged) return;
        body = { academicYearId, idempotencyKey: key.current, items: [{ ...row, studentConcurrencyStamp: result.items[0].studentConcurrencyStamp, enrollmentConcurrencyStamp: result.items[0].enrollmentConcurrencyStamp }] };
        setUncertain(body);
      }
      const result = await submit(body).unwrap();
      if (!result.items.length) { setUncertain(null); key.current = crypto.randomUUID(); setFailure(result.exceptions.flatMap((item) => item.issues.map((issue) => issue.message)).join(' ') || 'The exit was not submitted. Refresh and retry.'); return; }
      const { status } = result.items[0];
      if (status === 'Exception' || status === 'Held') {
        setUncertain(null);
        form.resetForm();
        setSelectedRequest(result.items[0]);
        setFailure('The exit was recorded but could not be completed. Review the current request details.');
        return;
      }
      success(status === 'Applied' ? 'School exit completed.' : status === 'Scheduled' ? 'School exit scheduled.' : 'School exit submitted for approval.');
    } catch (error) {
      if (!body || (!uncertain && isRejectedRequest(error))) {
        setUncertain(null);
        key.current = crypto.randomUUID();
        setFailure(isRejectedRequest(error) ? parseApiProblemDetail(error).detail : 'The exit preview could not be loaded. Your details are kept. Please retry.');
      } else {
        setFailure('The request could not be confirmed. Your details are kept. Retry the same submission to safely check its result.');
      }
    } finally {
      inFlight.current = false;
    }
  }
  const canRetryApply = Boolean(saved?.canApply && saved.status !== 'Scheduled' && !blockedReadiness);
  const decision = async (command: 'approve' | 'reject' | 'cancel' | 'apply') => {
    const allowed = command === 'cancel' ? saved?.canCancel : command === 'apply' ? canRetryApply : saved?.canApprove;
    if (inFlight.current || !saved || !allowed || locked || (command === 'approve' && blockedReadiness)) return;
    setApprovalTouched(true);
    setRejectReasonRequired(command === 'reject' || command === 'cancel');
    if ((command === 'reject' || command === 'cancel' || (command === 'approve' && requiresReason)) && approvalReason.trim().length < 3) return;
    inFlight.current = true;
    setFailure(null);
    try {
      const result = await decide({ id: saved.id, command, concurrencyStamp: saved.concurrencyStamp, remarks: approvalReason.trim(), ...(command === 'approve' ? { outstandingReason: approvalReason.trim() } : {}) }).unwrap();
      if (result.status === 'Exception' || result.status === 'Held') {
        setApprovalReason('');
        setFailure('The decision was recorded but the exit could not be completed. Review the current request details.');
        read.refetch();
        summary.refetch();
        return;
      }
      success(result.status === 'Applied' ? 'School exit completed.' : result.status === 'Scheduled' ? 'School exit scheduled.' : command === 'reject' ? 'School exit rejected.' : command === 'cancel' ? 'School exit request cancelled.' : 'School exit decision recorded.');
    } catch (error) {
      setFailure(isRejectedRequest(error) ? parseApiProblemDetail(error).detail : 'The decision could not be confirmed. Your reason is kept. Refresh to check the current stage before retrying.');
    } finally {
      inFlight.current = false;
    }
  };
  const errorFor = (name: keyof typeof form.values) => Boolean(form.touched[name] && form.errors[name]);
  return (
    <>
      <StudentAssignmentDrawer
        open={!exit.closing}
        onExited={exit.onExited}
        title="School Exit"
        titleInfo="Request or independently review a school exit. Attendance, financial, library and document history is retained."
        busy={busy}
        onClose={close}
        actions={<Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ p: 2 }}>
          <Button size="small" variant="outlined" color="inherit" disabled={busy} startIcon={<Iconify icon={GlobalIcons.cancel} />} onClick={close}>{transition || pending ? 'Close' : 'Cancel'}</Button>
          {transition && canWrite && saved?.canCancel && <Button size="small" color="error" disabled={locked} onClick={() => decision('cancel')}>Cancel request</Button>}
          {transition && canWrite && saved?.canApprove && <Button size="small" color="error" disabled={locked} onClick={() => decision('reject')}>Reject</Button>}
          {transition && canWrite && canRetryApply && <Button size="small" variant="contained" color="inherit" disabled={locked} onClick={() => decision('apply')}>Apply Exit</Button>}
          {transition ? canWrite && saved?.canApprove && !blockedReadiness && <Button size="small" variant="contained" color="inherit" disabled={locked} startIcon={<Iconify icon={GlobalIcons.approveDecision} />} onClick={() => decision('approve')}>Approve Exit</Button> : !pending && <Button size="small" variant="contained" color="inherit" disabled={busy || yearChanged || loading || missing || failedRead || !canWrite || !selectedDate || !data?.canSubmit} startIcon={<Iconify icon={GlobalIcons.submit} />} onClick={() => uncertain ? requestExit() : form.submitForm()}>{uncertain ? 'Retry Submission' : direct ? 'Confirm Exit' : 'Submit for Approval'}</Button>}
        </Stack>}>
        <FormBusyRegion busy={busy} label="Saving school exit…">
          <Stack spacing={2}>
            <StudentIdentityCard
              name={!canView ? 'Restricted student identity' : failedRead ? 'Unverified student identity' : data ? data.studentName ?? 'Restricted student identity' : studentName ?? 'Student'}
              studentId={verifiedIdentity ? studentId : undefined}
              avatarFallback={verifiedIdentity ? undefined : '—'}
              metadata={verifiedIdentity ? [grNumber, className].filter(Boolean).join(' · ') : undefined}
              titleAction={<Label color="warning">{saved?.status === 'Submitted' ? 'Pending Approval' : saved?.status ?? (transition ? 'Loading request' : pending ? 'Existing Request' : 'New Request')}</Label>}
            />
            {!canView && <Alert severity="warning">You no longer have permission to view school exits.</Alert>}
            {blockedReadiness && <Alert severity="warning">{saved?.readinessIssues?.map((issue) => issue.message).join(' ')}</Alert>}
            {saved?.status === 'Exception' && !blockedReadiness && <Alert severity="warning" variant="outlined">The exit could not be applied. Review the current clearance and request details before retrying.</Alert>}
            {yearChanged && <Alert severity="warning">Academic year changed. Close and reopen School Exit in the required year.</Alert>}
            {(summary.isError || read.isError) && <Alert severity="error" action={canView && !yearChanged && effectiveDate ? <Button color="inherit" onClick={() => { summary.refetch(); if (transition) read.refetch(); }}>Retry</Button> : undefined}>School exit information could not be loaded. Clearance is unverified.</Alert>}
            {loading && <Stack spacing={1}><Skeleton height={60} /><Skeleton height={60} /><Skeleton height={60} /></Stack>}
            {data && canView && !summary.isError && !pending && <FormSectionCard title="Exit Summary" icon={GlobalIcons.admissionDetails} descriptionTooltip="Current owner-backed evidence for the chosen exit type and leaving date. Expanding a row shows its available details." contentSpacing={1}>
              {[
                { title: 'Fees', icon: GlobalIcons.receiptIcon, status: data.fees.status === 'Clear' ? 'Clear' : data.fees.outstandingAmount !== null ? `${formatNumber(data.fees.outstandingAmount, 'INR')} outstanding` : data.fees.status, detail: data.fees.detail },
                { title: 'Library', icon: GlobalIcons.issueBook, status: data.library.pendingCount > 0 ? `${data.library.pendingCount} books pending` : data.library.status, detail: data.library.detail },
                { title: 'Documents', icon: GlobalIcons.documentIcon, status: data.documents.status === 'NotApplicable' ? 'No uploaded documents' : data.documents.status, detail: data.documents.detail },
              ].map((item) => {
                const summaryId = `school-exit-${studentId}-${item.title.toLowerCase()}`;
                return (
                  <CustomAccordion
                    key={item.title}
                    title={item.title}
                    summary={
                      <AccordionSummary
                        id={summaryId}
                        aria-controls={`${summaryId}-details`}
                        aria-label={`${item.title}: ${item.status}`}
                        expandIcon={<ExpandMoreIcon sx={{ fontSize: 18 }} />}
                        sx={{ borderBottom: 1, borderColor: 'divider' }}
                      >
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ width: 1, minWidth: 0 }}>
                          <Iconify icon={item.icon} />
                          <Typography variant="subtitle2" sx={{ flex: 1 }}>{item.title}</Typography>
                          <Label color={item.status === 'Clear' ? 'success' : /pending|outstanding/i.test(item.status) ? 'warning' : 'default'}>{item.status}</Label>
                        </Stack>
                      </AccordionSummary>
                    }
                    content={
                      <>
                        <Typography variant="body2">{item.detail}</Typography>
                        {item.title === 'Documents' && data.documents.items.map((doc, i) => <Typography key={`${doc.name}-${i}`} variant="body2">{doc.name}: {doc.status}</Typography>)}
                      </>
                    }
                  />
                );
              })}
            </FormSectionCard>}
            {pending && <FormSectionCard title="Existing Exit Requests" icon={GlobalIcons.transfer}>
              {data?.pendingTransitions.map((request) => <Stack key={request.id} direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                <Stack spacing={0.5}>
                  <Typography variant="subtitle2">{exitTypes.find((type) => type.value === request.outcome)?.label}</Typography>
                  <Typography variant="body2" color="text.secondary">{formatDateOnly(request.effectiveDate, formatStr.split.date)} · {request.status === 'Submitted' ? 'Pending Approval' : request.status}</Typography>
                </Stack>
                <Button size="small" variant="outlined" color="inherit" disabled={busy || yearChanged || failedRead || loading} onClick={() => { form.resetForm(); setUncertain(null); setFailure(null); setSelectedRequest(request); }}>Review request</Button>
              </Stack>)}
            </FormSectionCard>}
            {!pending && <FormSectionCard title="Exit Details" icon={GlobalIcons.transfer} descriptionTooltip="The submitted exit type, leaving date and reason are reviewed under the school's transition rules.">
              {transition ? <Stack spacing={1}><Typography variant="body2">Exit type: {exitTypes.find((x) => x.value === outcome)?.label ?? outcome}</Typography><Typography variant="body2">Leaving date: {effectiveDate && formatDateOnly(effectiveDate, formatStr.split.date)}</Typography><Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>Reason: {saved?.reason ?? 'Loading submitted reason…'}</Typography></Stack> : <Stack spacing={2}>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                  <ShakingTextField error={errorFor('outcome')}><CustomSelect label="Exit type" required value={form.values.outcome} options={exitTypes} onChange={(value) => form.setFieldValue('outcome', value)} disabled={editLocked} error={errorFor('outcome')} helperText={form.touched.outcome ? form.errors.outcome : undefined} /></ShakingTextField>
                  <ShakingTextField error={errorFor('date')}>
                    <DatePicker
                      label="Leaving date"
                      format="DD/MM/YYYY"
                      value={leavingDate}
                      disabled={editLocked}
                      slots={{ calendarHeader: DatePickerCalendarHeader }}
                      onChange={(value) => {
                        setLeavingDate(value);
                        if (!value) form.setFieldTouched('date', true, false);
                        form.setFieldValue('date', value ? value.format('YYYY-MM-DD') : '');
                      }}
                      slotProps={{ field: { clearable: true }, textField: {
                        name: 'date',
                        size: 'small',
                        fullWidth: true,
                        required: true,
                        onBlur: () => form.setFieldTouched('date', true),
                        error: errorFor('date'),
                        helperText: form.touched.date ? form.errors.date : undefined,
                      } }}
                    />
                  </ShakingTextField>
                </Box>
                <ShakingTextField error={errorFor('reason')}><TextField fullWidth size="small" required multiline minRows={3} name="reason" label="Reason" value={form.values.reason} onChange={form.handleChange} onBlur={form.handleBlur} disabled={editLocked} error={errorFor('reason')} helperText={form.touched.reason ? form.errors.reason : undefined} /></ShakingTextField>
              </Stack>}
            </FormSectionCard>}
            {transition && (saved?.canApprove || saved?.canCancel) && <FormSectionCard title={saved.canApprove ? 'Approval' : 'Request Actions'} icon={GlobalIcons.approveDecision} descriptionTooltip="Only the current authorized independent approval stage can decide this request. Pending fees and books require a recorded reason.">
              {saved.canApprove && requiresReason && <Alert severity="warning">Pending fees or books need an approval reason.</Alert>}
              
              <ShakingTextField error={approvalError}><TextField fullWidth size="small" multiline minRows={2} label={saved.canApprove ? 'Approval reason' : 'Cancellation reason'} required={!saved.canApprove || requiresReason || rejectReasonRequired} value={approvalReason} onChange={(event) => setApprovalReason(event.target.value)} disabled={locked} error={approvalError} helperText={approvalError ? saved.canApprove ? 'Enter an approval reason for pending fees or books.' : 'Enter a cancellation reason.' : saved.canApprove ? 'A reason is also required when rejecting the exit.' : 'A reason is required to cancel this request.'} /></ShakingTextField>
            </FormSectionCard>}
            {!transition && !pending && requiresReason && <Alert severity="warning" variant="outlined" sx={{ bgcolor: 'background.paper', borderColor: 'divider', color: 'text.primary' }}>{direct ? 'Confirming this exit records your reason and outstanding obligations.' : 'Pending items need independent approval.'}</Alert>}
            {failure && <Alert severity="error" action={canView && !yearChanged && effectiveDate ? <Button color="inherit" onClick={() => { if (transition) read.refetch(); summary.refetch(); }}>Refresh</Button> : undefined}>{failure}</Alert>}
          </Stack>
        </FormBusyRegion>
      </StudentAssignmentDrawer>
      <ConfirmDialog
        open={confirmDirect && !exit.closing}
        onClose={() => setConfirmDirect(false)}
        title="Confirm School Exit"
        content={`Confirm the ${exitTypes.find((type) => type.value === form.values.outcome)?.label.toLowerCase()} for ${data?.studentName ?? 'this student'} with leaving date ${selectedDate ? formatDateOnly(selectedDate, formatStr.split.date) : ''}. The school's roster removal policy applies.`}
        action={<Button variant="contained" color="inherit" disabled={locked || !direct || pending} onClick={() => { setConfirmDirect(false); requestExit(); }}>Confirm Exit</Button>}
      />
      <ConfirmDialog
        open={discard && !exit.closing}
        onClose={() => setDiscard(false)}
        title="Discard Unsaved Changes?"
        content={uncertain ? 'A submission may already be recorded. Reopen this School Exit drawer to check its status.' : 'Your unsaved school exit details will be discarded.'}
        cancelText="Keep editing"
        action={<Button color="error" variant="contained" onClick={dismiss}>Discard changes</Button>}
      />
      {navigation.confirmation}
    </>
  );
}

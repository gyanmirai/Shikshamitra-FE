import type {
  PayslipDocument,
  PayslipCorrection,
  PayslipCorrectionAttendance,
} from 'src/redux/hr/payslip-api';

import dayjs from 'dayjs';
import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useRouter } from 'src/routes/hooks';
import { useRef, useState, useEffect } from 'react';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import { focusFirstFormikError } from 'src/components/custom-stepper/formik-validation';
import {
  useGetPayslipCorrectionsQuery,
  useStartPayslipCorrectionMutation,
  useApplyPayslipCorrectionMutation,
  useReviewPayslipCorrectionMutation,
  useCancelPayslipCorrectionMutation,
  useCalculatePayslipCorrectionMutation,
} from 'src/redux/hr/payslip-api';

import { payslipActionError } from './payslip-action-error';
import { correctionApprovalMessage } from './correction-approval-message';
import { correctionLineDrafts, correctionLinesPayload } from './payslip-correction-lines';
import {
  correctionAttendanceDraft,
  correctionAttendancePayload,
  frozenCorrectionAttendanceEdits,
} from './payslip-correction-attendance';

import type { CorrectionLineDraft } from './payslip-correction-lines';
import type { CorrectionAttendanceDraft } from './payslip-correction-attendance';

export type PayslipCorrectionProps = {
  document: PayslipDocument;
  canEdit: boolean;
  canReview: boolean;
  canApply: boolean;
  disabledReason?: string | null;
  onRetry?: () => void;
  onClose: () => void;
};
type Values = { reason: string; attendance: CorrectionAttendanceDraft[]; lines: CorrectionLineDraft[] };
const empty: Values = { reason: '', attendance: [], lines: [] };
const savedValues = (correction: PayslipCorrection): Values => ({
  reason: correction.reason,
  attendance: correctionAttendanceDraft(correction.attendance),
  lines: correctionLineDrafts(correction.adjustments),
});
const activeStatuses = ['DRAFT', 'CALCULATED', 'REVIEWED'];
export function usePayslipCorrection({
  document,
  canEdit,
  canReview,
  canApply,
  disabledReason,
  onClose,
}: PayslipCorrectionProps) {
  const router = useRouter();
  const history = useGetPayslipCorrectionsQuery(document.id);
  const [start] = useStartPayslipCorrectionMutation();
  const [calculate] = useCalculatePayslipCorrectionMutation();
  const [review] = useReviewPayslipCorrectionMutation();
  const [cancel] = useCancelPayslipCorrectionMutation();
  const [apply] = useApplyPayslipCorrectionMutation();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [settlementBusy, setSettlementBusy] = useState(false);
  const [settlementDirty, setSettlementDirty] = useState(false);
  const paid = document.paymentStatus === 'Paid';
  const [newDate, setNewDate] = useState('');
  const [newStatus, setNewStatus] = useState<'' | PayslipCorrectionAttendance['status']>('');
  const [tab, setTab] = useState<'attendance' | 'amounts'>('attendance');
  const [pendingLine, setPendingLine] = useState(false);
  const [saved, setSaved] = useState<PayslipCorrection | null>(null);
  const observed = useRef<PayslipCorrection[] | undefined>(undefined);
  const latestHistory = useRef(history.currentData);
  latestHistory.current = history.currentData;
  const latestReadRequestId = useRef(history.requestId);
  latestReadRequestId.current = history.requestId;
  const ignoredReadRequestId = useRef<string | undefined>(undefined);
  const request = useRef<{ payload: string; key: string } | null>(null);
  const baseline = useRef<Values>(empty);
  const focusedSubmit = useRef(0);
  const current = history.currentData?.find((item) => activeStatuses.includes(item.status));
  const correction = saved && (!current || saved.id === current.id) ? saved : current;
  const approval = correction?.status === 'REVIEWED' ? correction.approval : undefined;
  // The server decides who completes a correction when the school requires payroll approval.
  const canComplete = canApply && (approval?.canComplete ?? canEdit);
  const usesFrozenAttendance = correction?.attendanceEvidenceVersion === 2;
  const clockPattern = usesFrozenAttendance
    ? /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?$/
    : /^([01]\d|2[0-3]):[0-5]\d$/;
  const form = useFormik<Values>({
    initialValues: empty,
    validationSchema: Yup.object({
      reason: Yup.string().trim().required('Enter a correction reason.').max(1000),
      attendance: Yup.array().of(
        Yup.object({
          timeIn: Yup.string().matches(clockPattern, {
            message: 'Enter a valid time.',
            excludeEmptyString: true,
          }),
          timeOut: Yup.string()
            .matches(clockPattern, {
              message: 'Enter a valid time.',
              excludeEmptyString: true,
            })
            .test('after-time-in', 'Time out must be after time in.', (value, context) => {
              if (usesFrozenAttendance) return true;
              const { timeIn, status } = context.parent;
              if (!value || !timeIn || (status === 2 && value === '00:00' && timeIn === '00:00'))
                return true;
              const punches = correctionAttendancePayload(
                [context.parent],
                correction?.attendance ?? []
              )[0];
              return dayjs(punches.timeOut).isAfter(dayjs(punches.timeIn));
            }),
        })
      ),
    }),
    onSubmit: async (values) => {
      if (!canEdit || disabledReason) return;
      setError(null);
      if (newDate || newStatus !== '') {
        setError('Add or clear the new attendance entry before recalculating.');
        return;
      }
      if (pendingLine) {
        setError('Save or cancel the open amount before recalculating.');
        return;
      }
      try {
        let result: PayslipCorrection;
        if (correction)
          result = await calculate({
            id: correction.id,
            concurrencyStamp: correction.concurrencyStamp,
            ...correctionLinesPayload(values.lines, correction.adjustments),
            ...(usesFrozenAttendance
              ? {
                  attendanceEdits: frozenCorrectionAttendanceEdits(
                    values.attendance,
                    correction.attendance
                  ),
                }
              : {
                  attendance: correctionAttendancePayload(values.attendance, correction.attendance),
                }),
          }).unwrap();
        else {
          const payload = JSON.stringify({ documentId: document.id, reason: values.reason.trim() });
          if (request.current?.payload !== payload)
            request.current = { payload, key: crypto.randomUUID() };
          result = await start({
            documentId: document.id,
            reason: values.reason.trim(),
            idempotencyKey: request.current.key,
          }).unwrap();
        }
        accept(result);
      } catch (problem) {
        setError(payslipActionError(problem, 'The correction could not be saved.'));
      }
    },
  });
  function accept(result: PayslipCorrection) {
    setSaved(result);
    observed.current = latestHistory.current;
    ignoredReadRequestId.current = latestReadRequestId.current;
    baseline.current = savedValues(result);
    form.resetForm({ values: baseline.current });
  }
  const { isSubmitting, dirty, resetForm } = form;
  useEffect(() => {
    if (!form.submitCount) focusedSubmit.current = 0;
    else if (!isSubmitting && !form.isValidating && form.submitCount > focusedSubmit.current) {
      // A hidden field cannot take focus.
      if (form.errors.attendance && tab !== 'attendance') {
        setTab('attendance');
        return;
      }
      focusedSubmit.current = form.submitCount;
      focusFirstFormikError(form.errors);
    }
  }, [form.submitCount, form.isValidating, form.errors, isSubmitting, tab]);
  useEffect(() => {
    if (
      !history.currentData ||
      history.currentData === observed.current ||
      busy ||
      isSubmitting ||
      history.isFetching ||
      history.isError
    )
      return;
    observed.current = history.currentData;
    if (history.requestId && history.requestId === ignoredReadRequestId.current) return;
    baseline.current = current ? savedValues(current) : empty;
    if (!dirty) {
      setSaved(current ?? null);
      resetForm({ values: baseline.current });
    }
  }, [
    current,
    history.currentData,
    history.requestId,
    history.isFetching,
    history.isError,
    busy,
    isSubmitting,
    dirty,
    resetForm,
  ]);
  const saving = busy || form.isSubmitting || settlementBusy;
  const pendingAttendance = !!newDate || newStatus !== '';
  const blockingHistoryLoad = history.isLoading || (!saved && history.isFetching && !form.dirty);
  const { requestNavigation, confirmation } = useUnsavedNavigation(
    form.dirty || pendingAttendance || pendingLine || settlementDirty,
    { push: router.push }
  );
  const close = () => {
    if (!saving) requestNavigation(onClose);
  };
  const action = async (mode: 'review' | 'cancel' | 'apply') => {
    if (
      !correction ||
      saving ||
      disabledReason ||
      (mode === 'apply' ? !canComplete : !canEdit) ||
      (mode === 'review' && !canReview)
    )
      return;
    setBusy(true);
    setError(null);
    try {
      const args = { id: correction.id, concurrencyStamp: correction.concurrencyStamp };
      const result = await (
        mode === 'review' ? review(args) : mode === 'cancel' ? cancel(args) : apply(args)
      ).unwrap();
      accept(result);
      if (mode !== 'review') onClose();
    } catch (problem) {
      setError(payslipActionError(problem, 'The correction could not be saved.'));
    } finally {
      setBusy(false);
    }
  };
  const unavailable =
    !!disabledReason || saving || blockingHistoryLoad || (!saved && history.isError);
  const blocked = !canEdit || unavailable;
  const completionBlocked = unavailable || !canComplete || form.dirty || pendingAttendance || pendingLine;
  const approvalMessage = approval && correctionApprovalMessage(approval);
  const addAttendance = () => {
    if (!correction || !newDate || newStatus === '' || blocked) return;
    const original = correction.attendance.find((record) => record.date === newDate);
    if (
      dayjs(newDate).format('YYYY-MM-DD') !== newDate ||
      newDate.slice(0, 7) !== correction.sourceMonth ||
      form.values.attendance.some((record) => record.date === newDate) ||
      (usesFrozenAttendance && (!original || original.attendanceReadOnly))
    ) {
      setError('Choose an unrecorded date in the original pay period.');
      return;
    }
    form.setFieldValue(
      'attendance',
      [
        ...form.values.attendance,
        {
          ...original,
          date: newDate,
          status: newStatus,
          recordPresent: true,
          timeIn: '',
          timeOut: '',
        },
      ].sort((first, second) => first.date.localeCompare(second.date))
    );
    setNewDate('');
    setNewStatus('');
    setError(null);
  };
  const previousCorrections =
    history.currentData?.filter((item) => !activeStatuses.includes(item.status)) ?? [];
  return {
    history: {
      loading: blockingHistoryLoad,
      isError: history.isError,
      isSuccess: history.isSuccess,
      refetch: history.refetch,
      showForm: !blockingHistoryLoad && (!history.isError || Boolean(saved) || form.dirty),
      previousCorrections,
    },
    error,
    correction,
    form,
    paid,
    blocked,
    saving,
    approvalMessage,
    attendance: {
      form,
      blocked,
      usesFrozenAttendance,
      newDate,
      setNewDate,
      newStatus,
      setNewStatus,
      addAttendance,
    },
    settlement: {
      disabled: completionBlocked,
      onSettled: onClose,
      onBusy: setSettlementBusy,
      onDirty: setSettlementDirty,
    },
    editor: { tab, setTab, pendingLine, setPendingLine },
    actions: {
      close,
      cancel: () => requestNavigation(() => action('cancel')),
      review: () => action('review'),
      apply: () => action('apply'),
      canRecalculate: !blocked && !pendingAttendance && !pendingLine,
      canReview: !blocked && canReview && !form.dirty && !pendingAttendance && !pendingLine,
      canApply: !completionBlocked,
    },
    confirmation,
  };
}

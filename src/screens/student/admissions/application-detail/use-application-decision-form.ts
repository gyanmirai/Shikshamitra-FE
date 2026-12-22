import type {
  AdmissionApplication,
  AdmissionApplicationDecisionInput,
} from 'src/redux/student/admissions/admission-applications-api';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useRef, useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';

import { admissionDecisionRequiresReason } from './application-decision-model';
import { canPerformAdmissionDecision } from './use-admission-application-decisions';

import type { AdmissionDecisionAction } from './use-admission-application-decisions';

export function useApplicationDecisionForm({
  action,
  application,
  onSubmit,
  onClose,
  onReload,
}: {
  action: AdmissionDecisionAction | null;
  application: AdmissionApplication;
  onSubmit: (input: AdmissionApplicationDecisionInput) => Promise<boolean>;
  onClose: () => void;
  onReload: () => Promise<AdmissionApplication>;
}) {
  const [current, setSummary] = useState(application);
  const refreshBeforeRetry = useRef(false);
  const requiresReason = admissionDecisionRequiresReason(action);
  const canRecord = Boolean(
    action &&
    current.concurrencyStamp &&
    canPerformAdmissionDecision(current.status, action)
  );
  const formik = useFormik({
    initialValues: { reason: '' },
    validationSchema: Yup.object({
      reason: Yup.string()
        .trim()
        .max(512, 'Use 512 characters or fewer')
        .test(
          'required-reason',
          'Reason is required for this decision',
          (value) => !requiresReason || Boolean(value?.trim())
        ),
    }),
    onSubmit: async (values, helpers) => {
      if (!canRecord || !action) return;
      try {
        let latest = current;
        // A failed write may have been applied or another member of staff may have changed it.
        // Refresh on an explicit retry, retaining the reason and checking eligibility first.
        if (refreshBeforeRetry.current) {
          latest = await onReload();
          setSummary(latest);
          if (!latest.concurrencyStamp || !canPerformAdmissionDecision(latest.status, action)) {
            shikshaMitraToast.error({ message: 'This decision is no longer available for the application.' });
            return;
          }
        }
        const success = await onSubmit({
          reason: values.reason.trim() || undefined,
          concurrencyStamp: latest.concurrencyStamp,
        });
        refreshBeforeRetry.current = !success;
        if (success) {
          helpers.resetForm();
          onClose();
        }
      } catch (error) {
        refreshBeforeRetry.current = true;
        shikshaMitraToast.error({ message: parseApiProblemDetail(error).detail });
      }
    },
  });
  return {
    formik,
    current,
    setSummary,
    canRecord,
    requiresReason,
  };
}

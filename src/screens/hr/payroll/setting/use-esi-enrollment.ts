import type { EsiEnrollment, EsiEmployeeImpact } from 'src/redux/hr/statutory-scheme-api';

import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import {
  useGetEsiOverridesQuery,
  useGetEsiEnrollmentQuery,
  useUpdateEsiEnrollmentMutation,
} from 'src/redux/hr/statutory-scheme-api';

type EnrollmentForm = Omit<EsiEnrollment, 'id' | 'employeeId' | 'schemeCode' | 'insuranceNumber'>;

const EMPTY_FORM: EnrollmentForm = {
  status: 'PendingReview',
  wageCeilingCategory: 'Standard',
  coveredFrom: '',
  coveredTo: '',
  contributionPeriodEnd: '',
  statusReason: '',
  employerShareReliefEligible: false,
  employerShareReliefFrom: '',
  employerShareReliefTo: '',
  disabilityEvidenceReference: '',
};

export type EsiEnrollmentDrawerProps = {
  employee:
    | (Pick<EsiEmployeeImpact, 'employeeId' | 'employeeName' | 'employeeIdentifier'> &
        Partial<EsiEmployeeImpact>)
    | null;
  open: boolean;
  canManageEnrollment: boolean;
  canApproveOverride: boolean;
  onClose: () => void;
  onSaved?: () => Promise<unknown>;
  showStatutoryEditor?: boolean;
  onAddOverride?: () => void;
  onEditorStateChange?: (state: { dirty: boolean; busy: boolean }) => void;
};

export function useEsiEnrollment({
  employee,
  open,
  onClose,
  onSaved,
  onAddOverride,
  onEditorStateChange,
}: EsiEnrollmentDrawerProps) {
  const employeeId = employee?.employeeId || '';
  const enrollmentQuery = useGetEsiEnrollmentQuery(employeeId, { skip: !employeeId || !open });
  const overridesQuery = useGetEsiOverridesQuery(employeeId, {
    skip: !employeeId || !open || !onAddOverride,
  });
  const enrollmentData = enrollmentQuery.currentData;
  const [updateEnrollment, updateState] = useUpdateEsiEnrollmentMutation();
  const [form, setForm] = useState<EnrollmentForm>(EMPTY_FORM);
  const initializedEmployee = useRef('');
  const baseline = useRef<EnrollmentForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [statutoryState, setStatutoryState] = useState({ dirty: false, busy: false });
  const busy =
    statutoryState.busy ||
    saving ||
    updateState.isLoading ||
    (!enrollmentData && enrollmentQuery.isFetching);
  const coverageDirty =
    open &&
    initializedEmployee.current === employeeId &&
    JSON.stringify(form) !== JSON.stringify(baseline.current);
  const dirty = coverageDirty || statutoryState.dirty;
  const { requestNavigation, confirmation } = useUnsavedNavigation(dirty);
  useEffect(() => {
    onEditorStateChange?.({ dirty: open && dirty, busy: open && busy });
  }, [open, dirty, busy, onEditorStateChange]);
  useEffect(
    () => () => {
      onEditorStateChange?.({ dirty: false, busy: false });
    },
    [onEditorStateChange]
  );
  const close = () => {
    if (!busy) requestNavigation(onClose);
  };

  useEffect(() => {
    if (!open) {
      initializedEmployee.current = '';
      return;
    }
    if (!enrollmentData || initializedEmployee.current === employeeId) return;
    initializedEmployee.current = employeeId;
    const data = enrollmentData;
    const initial: EnrollmentForm = {
      status: data.status,
      wageCeilingCategory: data.wageCeilingCategory,
      coveredFrom: data.coveredFrom?.slice(0, 10) || '',
      coveredTo: data.coveredTo?.slice(0, 10) || '',
      contributionPeriodEnd: data.contributionPeriodEnd?.slice(0, 10) || '',
      statusReason: data.statusReason || '',
      employerShareReliefEligible: data.employerShareReliefEligible,
      employerShareReliefFrom: data.employerShareReliefFrom?.slice(0, 10) || '',
      employerShareReliefTo: data.employerShareReliefTo?.slice(0, 10) || '',
      disabilityEvidenceReference: data.disabilityEvidenceReference || '',
    };
    baseline.current = initial;
    setForm(initial);
  }, [employeeId, enrollmentData, open]);

  const isCovered = form.status !== 'RegistrationPending';
  const showPwdRelief = form.wageCeilingCategory === 'PersonWithDisability';
  const reliefInvalid =
    form.employerShareReliefEligible &&
    (!form.employerShareReliefFrom || !form.disabilityEvidenceReference?.trim());
  const formInvalid = reliefInvalid;

  const save = async () => {
    if (!employee || formInvalid || busy || statutoryState.dirty) return;
    setSaving(true);
    try {
      await updateEnrollment({
        employeeId: employee.employeeId,
        body: {
          ...form,
          coveredFrom: form.coveredFrom || null,
          coveredTo: form.coveredTo || null,
          contributionPeriodEnd: isCovered ? form.contributionPeriodEnd || null : null,
          statusReason: form.statusReason?.trim() || null,
          employerShareReliefEligible: showPwdRelief && form.employerShareReliefEligible,
          employerShareReliefFrom:
            showPwdRelief && form.employerShareReliefEligible
              ? form.employerShareReliefFrom || null
              : null,
          employerShareReliefTo:
            showPwdRelief && form.employerShareReliefEligible
              ? form.employerShareReliefTo || null
              : null,
          disabilityEvidenceReference:
            showPwdRelief && form.employerShareReliefEligible
              ? form.disabilityEvidenceReference?.trim() || null
              : null,
        },
      }).unwrap();
      shikshaMitraToast.success({ message: 'ESI enrollment saved.' });
      baseline.current = form;
      onClose();
      try {
        await onSaved?.();
      } catch {
        shikshaMitraToast.error({
          message: 'Enrollment saved. Refresh the staff details to see the latest status.',
        });
      }
    } catch {
      shikshaMitraToast.error({
        message: 'The enrollment could not be saved. Review the highlighted fields and try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  return {
    employeeId,
    enrollmentQuery,
    overridesQuery,
    enrollmentData,
    updateState,
    form,
    setForm,
    statutoryState,
    setStatutoryState,
    busy,
    requestNavigation,
    confirmation,
    close,
    showPwdRelief,
    formInvalid,
    save,
  };
}

import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useUpdateEmployeeStatusMutation } from 'src/redux/hr/employeeApi';
import { useCalculateSalaryTemplateMutation } from 'src/redux/hr/salary-template-api';
import { type HrFailure, normalizeHrFailure } from 'src/screens/hr/recovery/hr-failure';
import {
  useSaveEmployeeCompensationMutation,
  useGetEmployeeActivationReadinessQuery,
} from 'src/redux/hr/compensation-revision-api';

import { salarySaveFailure } from './salary-save-failure';
import { useOnboardingValue } from './use-onboarding-value';
import { useSalaryOperation } from './use-salary-operation';
import { getSalaryReadiness, getOnboardingSalaryIssues } from './salary-editor-readiness';

import type { SalaryEditorDraft, SalaryStructureProps } from './use-salary-editor-draft';

const newKey = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
export function useSalaryEditorCommands(
  { employeeId, employeeIsActive = false, onboarding, onEditorStateChange }: SalaryStructureProps,
  draft: SalaryEditorDraft,
  showReceiptInFooter: boolean,
  focusReason: () => void
) {
  const {
    canManage,
    canReadCompensation,
    canActivate,
    templateData,
    templatesLoading,
    templatesFetching,
    templatesError,
    refetchTemplates,
    revisionsError,
    refetchRevisions,
    effectiveMonth,
    monthlyAmount,
    pfRuleId,
    esiMode,
    setSavedStatutoryProfile,
    calculation,
    setCalculation,
    pfManagementPending,
    refetchPfManagement,
    statutoryDraft,
    pfApplicable,
    pfChoiceMissing,
    pfOptions,
    refetchEsiPolicies,
    pfRulesFailed,
    pfConfigurationInvalid,
    esiInvalid,
    calculatedSignature,
    setCalculatedSignature,
    salaryDirty,
    markSalarySaved,
    setReasonTouched,
    templates,
    templateLookupReady,
    exactMonthRevision,
    selectedVersion,
    templateChangeRequired,
    signature,
    salaryInputs,
    statutoryOverrides,
    reviewedSalary,
    calculationCurrent,
    reasonInvalid,
  } = draft;
  const {
    currentData: readiness,
    isFetching: readinessFetching,
    isError: readinessError,
    refetch: refetchReadiness,
  } = useGetEmployeeActivationReadinessQuery(employeeId || '', {
    skip: !employeeId || !canActivate || employeeIsActive,
    refetchOnMountOrArgChange: true,
  });
  const [calculate, calculationState] = useCalculateSalaryTemplateMutation();
  const [saveSalary, saveState] = useSaveEmployeeCompensationMutation();
  const [activateEmployee, activationState] = useUpdateEmployeeStatusMutation();
  const [activationCompleted, setActivationCompleted] = useState(false);
  const [esiEditorState, setEsiEditorState] = useState({ dirty: false, busy: false });
  const [savedReceipt, setSavedReceipt] = useState<{ signature: string; message: string } | null>(
    null
  );
  const [operationError, setOperationError] = useState('');
  const [operationFailure, setOperationFailure] = useState<HrFailure | null>(null);
  const [operationSection, setOperationSection] = useState<'salary' | 'statutory'>('salary');
  const [hasConflict, setHasConflict] = useState(false);
  const { tryBegin, finish, operation, setupRefreshing, historyRefreshing, activating } =
    useSalaryOperation();
  const [historyReloadError, setHistoryReloadError] = useState('');
  const operationKeyRef = useRef('');
  const operationSignatureRef = useRef('');
  useEffect(() => setActivationCompleted(false), [employeeId]);
  const busy =
    operation !== null ||
    setupRefreshing ||
    historyRefreshing ||
    activating ||
    calculationState.isLoading ||
    saveState.isLoading ||
    activationState.isLoading;
  const checkingActivation = operation === 'save' || readinessFetching;
  const activationReady = !readinessError && !checkingActivation && readiness?.canActivate;
  const historyUnavailable = revisionsError || Boolean(historyReloadError);
  useEffect(() => {
    onEditorStateChange?.({
      dirty: salaryDirty || Boolean(statutoryDraft?.dirty) || esiEditorState.dirty,
      busy: busy || esiEditorState.busy,
    });
  }, [salaryDirty, statutoryDraft?.dirty, busy, esiEditorState.dirty, esiEditorState.busy, onEditorStateChange]);
  const refreshSetup = async () => {
    if (!tryBegin('setup')) throw new Error('A salary operation is already in progress.');
    // Refetch options only: never reset salary/statutory drafts or advance a saved revision.
    setCalculation(null);
    setCalculatedSignature('');
    try {
      await Promise.all([
        refetchTemplates().unwrap(),
        pfOptions.refresh(),
        refetchEsiPolicies().unwrap(),
        ...(canManage ? [refetchPfManagement().unwrap()] : []),
      ]);
    } finally {
      finish();
    }
  };
  const reloadSalaryHistory = async () => {
    if (!employeeId || !canReadCompensation || !tryBegin('history')) return;
    setHistoryReloadError('');
    setCalculation(null);
    setCalculatedSignature('');
    try {
      const response = await refetchRevisions();
      if (response.error) throw new Error('Salary history refresh failed.');
      if (hasConflict) {
        setHasConflict(false);
        setOperationError('');
      }
      operationKeyRef.current = '';
    } catch {
      setHistoryReloadError(
        'Salary history could not be refreshed. Your entries are still here. Retry salary history.'
      );
    } finally {
      finish();
    }
  };
  useEffect(() => {
    if (operationSignatureRef.current && operationSignatureRef.current !== signature) {
      operationKeyRef.current = '';
    }
  }, [signature]);

  const editorState = {
    jurisdictionCode: draft.jurisdictionCode,
    templateLookupReady,
    hasVersion: Boolean(selectedVersion),
    templateChangeRequired,
    monthlyAmount,
    effectiveMonth,
    reasonInvalid,
    calculation,
    calculationCurrent,
    hasPreview: Boolean(calculatedSignature),
    saved: savedReceipt?.signature === signature,
    canManage,
    busy,
    historyBlocked: hasConflict || historyUnavailable,
    pfChoiceMissing,
    pfChoiceUndeclared: statutoryDraft?.pfChoice === null,
    pfConfigurationInvalid,
    pfManagementPending,
    pfRulesFailed,
    pfRuleMissing: pfApplicable && !pfRuleId,
    esiInvalid,
    esiMode,
  };
  const salaryReadiness = getSalaryReadiness(editorState);
  const {
    statutoryBlocked,

    canPreview,
    canSave,
    canFinalize,
  } = salaryReadiness;

  const calculateSalary = async () => {
    if (!canPreview || !selectedVersion || !tryBegin('calculate')) return;
    setOperationError('');
    setOperationFailure(null);
    try {
      if (esiMode === 'IN_PLATFORM') await refetchEsiPolicies();
      const result = await calculate({
        ...salaryInputs,
        ...statutoryOverrides,
        templateVersionId: selectedVersion.id,
        employeeId: employeeId || null,
      }).unwrap();
      setCalculation(result);
      setCalculatedSignature(signature);
    } catch (error) {
      const failure = normalizeHrFailure(error);
      setOperationError(failure.message);
      setOperationFailure(failure);
      setOperationSection(
        /Pf|Statutory|Esi/i.test(parseApiProblemDetail(error).errorCode ?? '')
          ? 'statutory'
          : 'salary'
      );
      setCalculation(null);
    } finally {
      finish();
    }
  };

  const save = async () => {
    if (!canSave || !employeeId || !selectedVersion || !calculation) return;
    if (reasonInvalid) {
      setReasonTouched(true);
      focusReason();
      return;
    }
    if (!tryBegin('save')) return;
    setOperationError('');
    setOperationFailure(null);
    operationKeyRef.current ||= newKey();
    operationSignatureRef.current = signature;
    try {
      const result = await saveSalary({
        employeeId,
        body: {
          ...reviewedSalary,
          ...statutoryOverrides,
          templateVersionId: selectedVersion.id,
          idempotencyKey: operationKeyRef.current,
          expectedRevision: exactMonthRevision?.revisionNumber || null,
        },
      }).unwrap();
      operationKeyRef.current = '';
      const savedSignatureValue = result.savedStatutoryProfile
        ? JSON.stringify({
            ...JSON.parse(signature),
            statutoryProfile: result.savedStatutoryProfile.profile,
            statutoryProfileConcurrencyStamp: result.savedStatutoryProfile.concurrencyStamp,
          })
        : signature;
      setSavedStatutoryProfile(result.savedStatutoryProfile);
      markSalarySaved();
      const message = result.isScheduled
        ? `Salary revision ${result.revisionNumber} is scheduled for ${effectiveMonth}.`
        : `Salary revision ${result.revisionNumber} is effective.`;
      setSavedReceipt({ signature: savedSignatureValue, message });
      setCalculatedSignature(savedSignatureValue);
      if (refetchRevisions) await refetchRevisions();
      if (!showReceiptInFooter) shikshaMitraToast.success({ message });
      if (canActivate && !employeeIsActive) {
        await refetchReadiness();
      }
    } catch (error) {
      const failure = salarySaveFailure(error);
      if (failure.refresh) {
        setCalculation(null);
        operationKeyRef.current = '';
        if (failure.refresh === 'pf') await refetchPfManagement();
        else await refetchEsiPolicies();
      } else if (failure.conflict) setHasConflict(true);
      setOperationError(failure.message);
      setOperationFailure(failure.failure);
      setOperationSection(failure.section);
    } finally {
      finish();
    }
  };

  const activate = async () => {
    if (!employeeId || !canActivate || employeeIsActive || activationCompleted) return;
    if (busy || !activationReady) {
      shikshaMitraToast.warning({
        message: 'Activation requirements must be verified before activating staff.',
      });
      return;
    }
    if (!tryBegin('activate')) return;
    try {
      await activateEmployee({
        id: employeeId,
        body: {
          employeeStatusType: 0,
          remarks: 'Activated after payroll setup',
          effectiveDate: null,
        },
      }).unwrap();
      setActivationCompleted(true);
      shikshaMitraToast.success({ message: 'Staff activated.' });
    } catch (error) {
      shikshaMitraToast.error({
        message:
          parseApiProblemDetail(error).detail ||
          'Staff activation failed. Review the requirements and try again.',
      });
    } finally {
      finish();
    }
  };

  const onboardingSalary =
    onboarding && canFinalize && selectedVersion && calculation
      ? {
          ...reviewedSalary,
          templateVersionId: selectedVersion.id,
          idempotencyKey: 'onboarding',
          expectedRevision: null,
        }
      : null;
  useOnboardingValue(onboardingSalary, onboarding?.onSalaryChange);
  const onboardingIssues = onboarding
    ? getOnboardingSalaryIssues(editorState, salaryReadiness, {
        templatesLoading: templatesLoading || templatesFetching,
        templatesUnavailable: templatesError || !templateData,
        templatesEmpty: !templates.length,
        operationError,
      })
    : [];
  useOnboardingValue(onboardingIssues, onboarding?.onReadinessChange);
  return {
    readiness,
    readinessError,
    refetchReadiness,
    activationState,
    activationCompleted,
    setEsiEditorState,
    savedReceipt,
    operationError,
    operationFailure,
    operationSection,
    hasConflict,
    operation,
    historyRefreshing,
    activating,
    historyReloadError,
    busy,
    checkingActivation,
    activationReady,
    historyUnavailable,
    refreshSetup,
    reloadSalaryHistory,
    editorState,
    salaryReadiness,
    statutoryBlocked,
    canPreview,
    calculateSalary,
    save,
    activate,
    onboardingSalary,
  };
}

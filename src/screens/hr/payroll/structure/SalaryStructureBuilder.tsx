'use client';

import type { FormikProps } from 'formik';
import type { RootState } from 'src/redux/store';
import type { EsiManagementMode } from 'src/redux/hr/esi-policy-api';
import type { StaffStatutoryProfile } from 'src/redux/hr/statutory-profile-api';
import type { SaveEmployeeCompensation } from 'src/redux/hr/compensation-revision-api';
import type {
  SalaryBasis,
  PfEnrollment,
  SalaryRuleOverride,
  SalaryTemplateCalculation,
} from 'src/redux/hr/salary-template-api';

import dayjs from 'dayjs';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { hrPermissions } from 'src/constants/hr-menus';
import useMediaQuery from '@mui/material/useMediaQuery';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { useUpdateEmployeeStatusMutation } from 'src/redux/hr/employeeApi';
import { Box, Alert, Button, Typography, LinearProgress } from '@mui/material';
import { type HrFailure, normalizeHrFailure } from 'src/screens/hr/recovery/hr-failure';
import { StatutoryProfileFields } from 'src/screens/hr/employee/statutory-profile-fields';
import { StatutoryProfileEditor } from 'src/screens/hr/employee/statutory-profile-editor';
import {
  useGetActiveSalaryTemplatesQuery,
  useCalculateSalaryTemplateMutation,
} from 'src/redux/hr/salary-template-api';
import {
  useGetCompensationRevisionsQuery,
  useSaveEmployeeCompensationMutation,
  useGetEmployeeActivationReadinessQuery,
} from 'src/redux/hr/compensation-revision-api';

import { SalaryPfSettings } from './salary-pf-settings';
import { SalaryAmountFields } from './SalaryAmountFields';
import { salarySaveFailure } from './salary-save-failure';
import { SalarySetupProgress } from './SalarySetupProgress';
import { useSalaryStatutory } from './use-salary-statutory';
import { SalaryCustomization } from './salary-customization';
import { SalaryEditorActions } from './salary-editor-actions';
import { EsiPolicyFields } from '../setting/esi-policy-fields';
import { SalaryPreviewSection } from './salary-preview-section';
import { SalaryRevisionHistory } from './salary-revision-history';
import { SalaryTemplateSection } from './salary-template-section';
import { buildSalaryDraft, templateDefaults } from './salary-draft';
import { EmployeeEsiDetails } from '../setting/employee-esi-details';
import { salaryTemplateSelection } from './salary-template-selection';
import { SalaryTemplateSetupState } from './salary-template-setup-state';
import { SalaryEditorFailure, SalaryEditorSkeleton } from './salary-editor-feedback';
import { getLocalMonthKey, selectSalaryRevisions } from './salary-structure-builder-utils';
import {
  getSalaryReadiness,
  getSalaryFooterStatus,
  getOnboardingSalaryIssues,
  type OnboardingSalaryIssue,
} from './salary-editor-readiness';

export type { OnboardingSalaryIssue } from './salary-editor-readiness';

type Props = {
  formik: FormikProps<any>;
  onboarding?: {
    statutoryForm: FormikProps<StaffStatutoryProfile>;
    onSalaryChange: (salary: SaveEmployeeCompensation | null) => void;
    onReadinessChange?: (issues: OnboardingSalaryIssue[]) => void;
    invalidatePreviewKey?: number;
  };
  employeeId?: string;
  dateOfJoining?: string | null;
  employeeIsActive?: boolean;
  actionContainer?: HTMLElement | null;
  guided?: boolean;
  initialMonth?: string;
  onEffectiveMonthChange?: (month: string) => void;
  onEditorStateChange?: (state: { dirty: boolean; busy: boolean }) => void;
};

const newKey = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

export function SalaryStructureBuilder({
  formik,
  onboarding,
  employeeId,
  dateOfJoining,
  employeeIsActive = false,
  actionContainer,
  guided = false,
  initialMonth,
  onEffectiveMonthChange,
  onEditorStateChange,
}: Props) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canView = hasGrantedPermission(
    permissions,
    hrPermissions.payroll.compensationRevisionActions.view
  );
  const canManage = hasGrantedPermission(
    permissions,
    hrPermissions.payroll.compensationRevisionActions.manage
  );
  const canReadCompensation = canView || canManage;
  const canActivate =
    !onboarding && hasGrantedPermission(permissions, 'HR.Employee.EmployeeList.Edit');
  const {
    data: templateData,
    isLoading: templatesLoading,
    isFetching: templatesFetching,
    isError: templatesError,
    error: templateError,
    refetch: refetchTemplates,
  } = useGetActiveSalaryTemplatesQuery(undefined, { refetchOnMountOrArgChange: 30 });
  const {
    data: revisionData,
    isLoading: revisionsLoading,
    isFetching: revisionsFetching,
    isError: revisionsError,
    refetch: refetchRevisions,
  } = useGetCompensationRevisionsQuery(employeeId || '', {
    skip: !employeeId || !canReadCompensation,
    refetchOnMountOrArgChange: 30,
  });
  const { data: readiness, refetch: refetchReadiness } = useGetEmployeeActivationReadinessQuery(
    employeeId || '',
    { skip: !employeeId || !canActivate }
  );
  const [calculate, calculationState] = useCalculateSalaryTemplateMutation();
  const [saveSalary, saveState] = useSaveEmployeeCompensationMutation();
  const [activateEmployee, activationState] = useUpdateEmployeeStatusMutation();
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [salaryBasis, setSalaryBasis] = useState<SalaryBasis>('EMPLOYER_COST');
  const [effectiveMonth, setEffectiveMonth] = useState(initialMonth || getLocalMonthKey());
  const [pendingMonth, setPendingMonth] = useState<string | null>(null);
  useEffect(
    () => onEffectiveMonthChange?.(effectiveMonth),
    [effectiveMonth, onEffectiveMonthChange]
  );
  const [monthlyAmount, setMonthlyAmount] = useState(
    Number(formik.values.quotedMonthlyAmount || 0)
  );
  const [pfEnrollment, setPfEnrollment] = useState<PfEnrollment>({ membership: 'UNKNOWN' });
  const [pfChoice, setPfChoice] = useState<'OPT_IN' | 'OPT_OUT' | null>(null);
  const [pfRuleId, setPfRuleId] = useState('');
  const [esiMode, setEsiMode] = useState<EsiManagementMode>('IN_PLATFORM');
  const [esiPolicyId, setEsiPolicyId] = useState('');
  const [esiReason, setEsiReason] = useState('');
  const [savedStatutoryProfile, setSavedStatutoryProfile] =
    useState<import('src/redux/hr/statutory-profile-api').StaffStatutoryProfileResponse>();
  const isOnboarding = Boolean(onboarding);
  const [calculation, setCalculation] = useState<SalaryTemplateCalculation | null>(null);
  const {
    pfManagementError,
    pfManagementPending,
    pfHandledExternally,
    refetchPfManagement,
    statutoryDraft,
    setStatutoryDraft,
    onboardingPfChoiceRequired,
    pfRequired,
    pfApplicable,
    pfChoiceMissing,
    continuingPfMember,
    pfOptions,
    esiPoliciesError,
    esiPoliciesFetching,
    refetchEsiPolicies,
    pfRulesFailed,
    pfConfigurationInvalid,
    esiInvalid,
    calculationPolicyCurrent,
  } = useSalaryStatutory({
    employeeId,
    canManage,
    effectiveMonth,
    onboardingForm: onboarding?.statutoryForm,
    calculation,
    monthlyAmount,
    salaryBasis,
    pfRuleId,
    pfEnrollment,
    pfChoice,
    esiMode,
    esiPolicyId,
    esiReason,
  });
  useEffect(() => {
    if (isOnboarding && initialMonth) setEffectiveMonth(initialMonth);
  }, [isOnboarding, initialMonth]);
  const [customizing, setCustomizing] = useState(false);
  const [templateChangeAccepted, setTemplateChangeAccepted] = useState(false);
  const [overrides, setOverrides] = useState<SalaryRuleOverride[]>([]);
  const [customizationReason, setCustomizationReason] = useState('');
  const [calculatedSignature, setCalculatedSignature] = useState('');
  const [activationCompleted, setActivationCompleted] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [baseline, setBaseline] = useState<string | null>(null);
  const [esiEditorState, setEsiEditorState] = useState({ dirty: false, busy: false });
  const [savedReceipt, setSavedReceipt] = useState<{ signature: string; message: string } | null>(
    null
  );
  const [operationError, setOperationError] = useState('');
  const [operationFailure, setOperationFailure] = useState<HrFailure | null>(null);
  const [operationSection, setOperationSection] = useState<'salary' | 'statutory'>('salary');
  const [hasConflict, setHasConflict] = useState(false);
  const [localBusy, setLocalBusy] = useState(false);
  const [setupRefreshing, setSetupRefreshing] = useState(false);
  const [historyRefreshing, setHistoryRefreshing] = useState(false);
  const [historyReloadError, setHistoryReloadError] = useState('');
  const [operation, setOperation] = useState<'calculate' | 'save' | null>(null);
  const [setupStep, setSetupStep] = useState(0);
  const [customizationExpanded, setCustomizationExpanded] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{
    section: 'salary' | 'statutory' | 'preview';
    selector?: string;
  } | null>(null);
  const guidedSetup = guided && !onboarding;
  const narrow = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const showReceiptInFooter = guidedSetup && narrow && Boolean(actionContainer);
  const [amountTouched, setAmountTouched] = useState(false);
  const [reasonTouched, setReasonTouched] = useState(false);
  const reasonInput = useRef<HTMLInputElement>(null);
  const salaryFields = useRef<HTMLDivElement>(null);
  const statutoryFields = useRef<HTMLDivElement>(null);
  const previewButton = useRef<HTMLButtonElement>(null);
  const previewSection = useRef<HTMLDivElement>(null);
  const operationPending = useRef(false);
  const initializedRef = useRef('');
  const suggestedMonthRef = useRef('');
  const operationKeyRef = useRef('');
  const operationSignatureRef = useRef('');
  useEffect(() => {
    if (!focusRequest) return;
    const group =
      focusRequest.section === 'salary'
        ? salaryFields.current
        : focusRequest.section === 'statutory'
          ? statutoryFields.current
          : (previewSection.current ?? previewButton.current);
    const target =
      (focusRequest.selector === '[name="customizationReason"]'
        ? reasonInput.current
        : focusRequest.selector
          ? group?.querySelector<HTMLElement>(focusRequest.selector)
          : null) ?? group;
    target?.scrollIntoView?.({ block: 'center' });
    target?.focus();
    setFocusRequest(null);
  }, [focusRequest]);

  const templates = templateData?.items || [];
  const templateLookupReady = Boolean(templateData) && !templatesError && !templatesFetching;
  const sourceMonth = initialMonth || getLocalMonthKey();
  const { sourceRevision, exactMonthRevision, currentRevision } = useMemo(
    () => selectSalaryRevisions(revisionData?.items || [], sourceMonth, effectiveMonth),
    [revisionData?.items, sourceMonth, effectiveMonth]
  );
  const { selectedTemplate, selectedVersion, templateChangeRequired } = salaryTemplateSelection({
    templates,
    selectedTemplateId,
    sourceVersionId: sourceRevision?.sourceSalaryTemplateVersionId,
    templateChangeAccepted,
  });

  const applyTemplateDefaults = useCallback((version: NonNullable<typeof selectedVersion>) => {
    const defaults = templateDefaults(version);
    setSalaryBasis(defaults.salaryBasis);
    setPfChoice(null);
    setPfRuleId(defaults.pfRuleId);
    setEsiMode(defaults.esiMode);
    setEsiPolicyId(defaults.esiPolicyId);
    setEsiReason(defaults.esiReason);
  }, []);
  useEffect(() => {
    const initializationKey = employeeId || 'unsaved-employee';
    if (
      revisionsLoading ||
      revisionsFetching ||
      templatesFetching ||
      !selectedTemplate ||
      initializedRef.current === initializationKey
    ) {
      return;
    }
    const source = sourceRevision;
    if (source) {
      setSelectedTemplateId(source.sourceSalaryTemplateId || selectedTemplate.id);
      setSalaryBasis(source.salaryBasis);
      setEffectiveMonth(initialMonth || suggestedMonthRef.current || getLocalMonthKey());
      setMonthlyAmount(source.quotedMonthlyAmount);
      setPfEnrollment(
        source.pfEnrollment ?? { membership: source.pfRuleId ? 'EXISTING_MEMBER' : 'UNKNOWN' }
      );
      setPfChoice(source.pfRuleId ? 'OPT_IN' : 'OPT_OUT');
      setPfRuleId(source.pfRuleId || '');
      setEsiMode(source.esiManagementMode || 'IN_PLATFORM');
      setEsiPolicyId(source.esiPolicyId || '');
      setEsiReason(source.esiExternalReason || '');
      setOverrides(source.overrides || []);
      setCustomizationReason(source.customizationReason || '');
      setCustomizing(source.isCustomized);
    } else {
      setSelectedTemplateId(selectedTemplate.id);
      applyTemplateDefaults(selectedTemplate.editableVersion);
      const joining = dateOfJoining;
      if (joining && !initialMonth)
        setEffectiveMonth(
          [suggestedMonthRef.current || getLocalMonthKey(), dayjs(joining).format('YYYY-MM')]
            .sort()
            .at(-1)!
        );
    }
    initializedRef.current = initializationKey;
    setInitialized(true);
  }, [
    applyTemplateDefaults,
    dateOfJoining,
    initialMonth,
    sourceRevision,
    employeeId,
    revisionData?.items,
    revisionsLoading,
    revisionsFetching,
    templatesFetching,
    selectedTemplate,
  ]);

  useEffect(() => {
    if (initialized && pfApplicable && !pfRuleId) {
      setPfRuleId(selectedVersion?.defaultPfRuleId || pfOptions.onlyRuleId || '');
    }
  }, [initialized, pfApplicable, pfRuleId, selectedVersion?.defaultPfRuleId, pfOptions.onlyRuleId]);

  useEffect(() => setActivationCompleted(false), [employeeId]);

  const { signature, salaryInputs, statutoryOverrides, reviewedSalary } = buildSalaryDraft({
    templateChangeAccepted,
    statutoryDraft,
    templateVersionId: selectedVersion?.id,
    salaryBasis,
    effectiveMonth,
    monthlyAmount,
    pfEnrollment,
    pfHandledExternally,
    pfApplicable,
    pfChoice,
    pfRuleId,
    esiMode,
    esiPolicyId,
    esiReason,
    overrides,
    customizing,
    customizationReason,
    calculation,
  });
  const busy =
    localBusy ||
    setupRefreshing ||
    historyRefreshing ||
    calculationState.isLoading ||
    saveState.isLoading ||
    activationState.isLoading;
  const historyUnavailable = revisionsError || Boolean(historyReloadError);
  useEffect(() => {
    if (
      initialized &&
      baseline === null &&
      (!employeeId || statutoryDraft) &&
      (!pfApplicable || pfRuleId || (!pfOptions.pending && !pfOptions.onlyRuleId))
    )
      setBaseline(signature);
  }, [
    initialized,
    baseline,
    signature,
    employeeId,
    statutoryDraft,
    pfApplicable,
    pfRuleId,
    pfOptions.pending,
    pfOptions.onlyRuleId,
  ]);
  useEffect(() => {
    onEditorStateChange?.({
      dirty: (baseline !== null && baseline !== signature) || esiEditorState.dirty,
      busy: busy || esiEditorState.busy,
    });
  }, [baseline, signature, busy, esiEditorState.dirty, esiEditorState.busy, onEditorStateChange]);
  const refreshSetup = async () => {
    if (operationPending.current) throw new Error('A salary operation is already in progress.');
    operationPending.current = true;
    setSetupRefreshing(true);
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
      operationPending.current = false;
      setSetupRefreshing(false);
    }
  };
  const reloadSalaryHistory = async () => {
    if (operationPending.current || !employeeId || !canReadCompensation) return;
    operationPending.current = true;
    setHistoryRefreshing(true);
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
      operationPending.current = false;
      setHistoryRefreshing(false);
    }
  };
  useEffect(() => {
    if (onboarding?.invalidatePreviewKey) {
      setCalculation(null);
      setCalculatedSignature('');
      if (canManage) refetchPfManagement();
    }
  }, [onboarding?.invalidatePreviewKey, canManage, refetchPfManagement]);
  const calculationCurrent = calculationPolicyCurrent && calculatedSignature === signature;

  useEffect(() => {
    if (operationSignatureRef.current && operationSignatureRef.current !== signature) {
      operationKeyRef.current = '';
    }
  }, [signature]);

  const chooseTemplate = (templateId: string) => {
    const template = templates.find((item) => item.id === templateId);
    setSelectedTemplateId(templateId);
    setTemplateChangeAccepted(true);
    if (template) {
      applyTemplateDefaults(template.editableVersion);
      setCustomizing(false);
      setOverrides([]);
      setCustomizationReason('');
    }
    setCalculation(null);
  };

  const reasonInvalid = customizing && overrides.length > 0 && !customizationReason.trim();
  const editorState = {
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
    if (operationPending.current || !canPreview || !selectedVersion) return;
    operationPending.current = true;
    setOperation('calculate');
    setLocalBusy(true);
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
    } catch (error: any) {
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
      operationPending.current = false;
      setOperation(null);
      setLocalBusy(false);
    }
  };

  const save = async () => {
    if (operationPending.current || !canSave || !employeeId || !selectedVersion || !calculation)
      return;
    if (reasonInvalid) {
      setReasonTouched(true);
      if (guidedSetup) setSetupStep(0);
      setCustomizationExpanded(true);
      setFocusRequest({ section: 'salary', selector: '[name="customizationReason"]' });
      return;
    }
    operationPending.current = true;
    setOperation('save');
    setLocalBusy(true);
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
      setBaseline(savedSignatureValue);
      const message = result.isScheduled
        ? `Salary revision ${result.revisionNumber} is scheduled for ${effectiveMonth}.`
        : `Salary revision ${result.revisionNumber} is effective.`;
      setSavedReceipt({ signature: savedSignatureValue, message });
      setCalculatedSignature(savedSignatureValue);
      if (refetchRevisions) await refetchRevisions();
      if (!showReceiptInFooter) shikshaMitraToast.success({ message });
      if (canActivate) {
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
      operationPending.current = false;
      setOperation(null);
      setLocalBusy(false);
    }
  };

  const activate = async () => {
    if (!employeeId) return;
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
      if (canActivate) {
        await refetchReadiness();
      }
    } catch (error: any) {
      shikshaMitraToast.error({ message: parseApiProblemDetail(error).detail });
    }
  };

  const setOverride = (componentId: string, formulaType: string, value: number | null) => {
    setOverrides((current) => {
      const next = current.filter((override) => override.componentId !== componentId);
      return [...next, { componentId, formulaType, value, basisComponentId: null }];
    });
    setCalculation(null);
  };

  const resetToTemplate = () => {
    setOverrides([]);
    setCustomizationReason('');
    setCustomizing(false);
    setReasonTouched(false);
    setCalculation(null);
  };

  const changeEffectiveMonth = (month: string) => {
    setStatutoryDraft(null);
    setSavedStatutoryProfile(undefined);
    setEffectiveMonth(month);
    setCalculation(null);
    setPendingMonth(null);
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
  const onboardingSalarySignature = JSON.stringify(onboardingSalary);
  const onboardingChange = useRef(onboarding?.onSalaryChange);
  onboardingChange.current = onboarding?.onSalaryChange;
  useEffect(() => {
    onboardingChange.current?.(JSON.parse(onboardingSalarySignature));
  }, [onboardingSalarySignature]);

  const onboardingIssues = onboarding
    ? getOnboardingSalaryIssues(editorState, salaryReadiness, {
        templatesLoading: templatesLoading || templatesFetching,
        templatesUnavailable: templatesError || !templateData,
        templatesEmpty: !templates.length,
        operationError,
      })
    : [];
  const onboardingIssuesSignature = JSON.stringify(onboardingIssues);
  const readinessChange = useRef(onboarding?.onReadinessChange);
  readinessChange.current = onboarding?.onReadinessChange;
  useEffect(() => {
    readinessChange.current?.(JSON.parse(onboardingIssuesSignature));
  }, [onboardingIssuesSignature]);

  if (
    templatesLoading ||
    revisionsLoading ||
    (!initialized && (templatesFetching || revisionsFetching))
  ) {
    return <SalaryEditorSkeleton />;
  }
  const templateSetup = (
    <SalaryTemplateSetupState
      onboarding={isOnboarding}
      failed={!templateData || templatesError}
      accessDenied={Boolean(
        templateError && 'status' in templateError && templateError.status === 403
      )}
      busy={busy}
      refresh={refreshSetup}
    />
  );
  if (!templateData || !templates.length) return templateSetup;
  if (!employeeId && !onboarding) {
    return (
      <HrNotice role="alert" severity="info">
        Save the staff first. The staff will be created as Inactive, then salary can be set up
        separately.
      </HrNotice>
    );
  }

  const employeeName =
    formik.values.fullName ||
    [formik.values.firstName, formik.values.lastName].filter(Boolean).join(' ');
  const footerStatus = getSalaryFooterStatus(editorState, salaryReadiness, {
    savedMessage: showReceiptInFooter ? savedReceipt?.message : undefined,
    operation,
    activating: activationState.isLoading,
    pfManagementError,
    esiPoliciesError,
    esiPoliciesFetching,
  });

  const focusSection = (section: 'salary' | 'statutory' | 'preview', selector?: string) => {
    if (guidedSetup) setSetupStep(section === 'salary' ? 0 : section === 'statutory' ? 1 : 2);
    if (selector === '[name="customizationReason"]') setCustomizationExpanded(true);
    setFocusRequest({ section, selector });
  };
  const pfSettings = (
    <SalaryPfSettings
      pfApplicable={pfApplicable}
      effectiveMonth={effectiveMonth}
      pfRuleId={pfRuleId}
      pfOptions={pfOptions}
      ruleDisabled={editorState.pfChoiceUndeclared && !continuingPfMember}
      busy={busy}
      canManage={canManage}
      pfRequired={pfRequired}
      pfEnrollment={pfEnrollment}
      calculation={calculation}
      onRuleChange={(id) => {
        setPfRuleId(id);
        setCalculation(null);
      }}
      onEnrollmentChange={(updates) => {
        setPfEnrollment((value) => ({ ...value, ...updates }));
        setCalculation(null);
      }}
    />
  );
  const actions = (
    <SalaryEditorActions
      readiness={salaryReadiness}
      guidedSetup={guidedSetup}
      setupStep={setupStep}
      onboarding={Boolean(onboarding)}
      inPortal={Boolean(actionContainer)}
      busy={busy}
      saving={operation === 'save'}
      reviewReason={reasonInvalid && calculationCurrent}
      footerStatus={footerStatus}
      onSave={save}
      onFocusSection={focusSection}
    />
  );
  return (
    <Box
      display="grid"
      gap={2.5}
      sx={{
        minWidth: 0,
        gridTemplateColumns: onboarding
          ? { xs: 'minmax(0, 1fr)', md: '220px minmax(0, 1fr)' }
          : 'minmax(0, 1fr)',
        alignItems: 'start',
      }}
    >
      <SalarySetupProgress
        guidedSetup={Boolean(guidedSetup)}
        onboarding={isOnboarding}
        setupStep={setupStep}
        hasVersion={Boolean(selectedVersion)}
        onboardingReady={Boolean(onboardingSalary)}
        busy={busy}
        readiness={salaryReadiness}
        focusSection={focusSection}
        onAmountTouched={() => setAmountTouched(true)}
        focusPreview={() => {
          const target = calculation ? previewSection.current : previewButton.current;
          target?.scrollIntoView?.({ block: 'center' });
          target?.focus();
        }}
      />

      <Box
        component="fieldset"
        disabled={busy}
        sx={{ border: 0, p: 0, m: 0, minWidth: 0, display: 'grid', gap: 2.5 }}
      >
        {templatesFetching && <LinearProgress aria-label="Refreshing salary templates" />}
        {templatesError && templateSetup}
        <Box
          display="flex"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          flexWrap="wrap"
        >
          {employeeName && (
            <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere', minWidth: 0 }}>
              {employeeName}
              {formik.values.employeeIdentifier ? ` · ${formik.values.employeeIdentifier}` : ''}
            </Typography>
          )}
          {employeeId && (
            <EmployeeEsiDetails
              onEditorStateChange={setEsiEditorState}
              employeeId={employeeId || ''}
              employeeName={
                [formik.values.firstName, formik.values.lastName].filter(Boolean).join(' ') ||
                'Employee'
              }
              employeeIdentifier={formik.values.employeeIdentifier || ''}
              onSaved={async () => {
                setCalculation(null);
                if (canActivate) await refetchReadiness();
              }}
            />
          )}
        </Box>
        <SalaryTemplateSection
          hidden={guidedSetup && setupStep !== 0}
          guidedSetup={guidedSetup}
          selectedTemplate={selectedTemplate}
          templates={templates}
          templateChangeRequired={templateChangeRequired}
          templateLookupReady={templateLookupReady}
          canManage={canManage}
          busy={busy}
          refreshSetup={refreshSetup}
          onAccept={() => setTemplateChangeAccepted(true)}
          chooseTemplate={chooseTemplate}
          salaryFields={salaryFields}
        >
          <SalaryAmountFields
            salaryBasis={salaryBasis}
            effectiveMonth={effectiveMonth}
            monthlyAmount={monthlyAmount}
            disabled={!canManage || busy}
            onboarding={isOnboarding}
            amountTouched={amountTouched}
            readiness={salaryReadiness}
            onBasisChange={(value) => {
              setSalaryBasis(value);
              setCalculation(null);
            }}
            onMonthChange={(month) => {
              if (statutoryDraft?.dirty) setPendingMonth(month);
              else changeEffectiveMonth(month);
            }}
            onAmountChange={(amount) => {
              setMonthlyAmount(amount);
              setCalculation(null);
            }}
            onAmountTouched={() => setAmountTouched(true)}
          />
        </SalaryTemplateSection>
        <FormSectionCard
          icon="solar:shield-check-bold"
          title="Statutory Setup"
          descriptionTooltip="School settings supply calculation rules. Template defaults and staff declarations determine applicability. Employee deductions and employer contributions are shown separately in the preview."
          sx={{ display: guidedSetup && setupStep !== 1 ? 'none' : undefined }}
        >
          <Box
            ref={statutoryFields}
            data-salary-statutory
            tabIndex={-1}
            role="group"
            aria-label="Statutory deductions"
            sx={{ display: 'grid', gap: 1.5 }}
          >
            {pfManagementError && (
              <Alert
                severity="error"
                action={<Button onClick={() => refetchPfManagement()}>Retry</Button>}
              >
                School PF settings could not be loaded.
              </Alert>
            )}
            <EsiPolicyFields
              mode={esiMode}
              policyId={esiPolicyId}
              reason={esiReason}
              month={effectiveMonth}
              disabled={!canManage || busy}
              onChange={({ mode, policyId, reason }) => {
                setEsiMode(mode);
                setEsiPolicyId(policyId);
                setEsiReason(reason);
                setCalculation(null);
              }}
            />
            <Box sx={{ gridColumn: '1 / -1' }}>
              {onboarding ? (
                <StatutoryProfileFields
                  form={onboarding.statutoryForm}
                  disabled={!canManage || busy}
                  grossSalary={salaryBasis === 'GROSS' ? monthlyAmount : calculation?.grossSalary}
                  pfSettings={pfSettings}
                  pfHandledExternally={pfHandledExternally}
                  pfChoiceRequired={onboardingPfChoiceRequired}
                  pfChoice={statutoryDraft?.pfChoice}
                  onPfChoice={(apply) => {
                    setPfChoice(apply ? 'OPT_IN' : 'OPT_OUT');
                    onboarding.statutoryForm.setFieldValue('applyPf', apply);
                  }}
                />
              ) : (
                <StatutoryProfileEditor
                  key={effectiveMonth}
                  employeeId={employeeId || ''}
                  month={initialMonth || suggestedMonthRef.current ? effectiveMonth : undefined}
                  savedProfile={savedStatutoryProfile}
                  draftMode
                  pfSettings={pfSettings}
                  pfHandledExternally={pfHandledExternally}
                  pfEnrollmentRecorded={Boolean(currentRevision)}
                  disabled={!canManage || busy}
                  grossSalary={salaryBasis === 'GROSS' ? monthlyAmount : calculation?.grossSalary}
                  onDraftChange={(draft) => {
                    if (draft && !initialMonth && !suggestedMonthRef.current) {
                      suggestedMonthRef.current = [
                        draft.effectiveMonth,
                        dateOfJoining?.slice(0, 7) || '',
                      ]
                        .sort()
                        .at(-1)!;
                      setEffectiveMonth(suggestedMonthRef.current);
                    }
                    setStatutoryDraft(draft);
                    if (draft)
                      setPfChoice(
                        draft.pfChoice == null ? null : draft.pfChoice ? 'OPT_IN' : 'OPT_OUT'
                      );
                  }}
                />
              )}
            </Box>
          </Box>
          <Typography variant="caption" color="text.secondary">
            School settings own contribution rules. The template supplies defaults; staff
            declarations record applicability and exceptions. Professional tax is applied
            automatically using the effective salary slab.
          </Typography>
        </FormSectionCard>

        <SalaryCustomization
          hidden={guidedSetup && setupStep !== 0}
          rules={selectedVersion?.rules || []}
          expanded={customizationExpanded}
          onExpandedChange={setCustomizationExpanded}
          customizing={customizing}
          canManage={canManage}
          busy={busy}
          overrides={overrides}
          onReset={resetToTemplate}
          onCustomize={() => setCustomizing(true)}
          onOverride={setOverride}
          reasonInput={reasonInput}
          reasonError={reasonTouched && reasonInvalid}
          customizationReason={customizationReason}
          onReasonBlur={() => setReasonTouched(true)}
          onReasonChange={(reason) => {
            setCustomizationReason(reason);
            setCalculation(null);
          }}
        />

        <SalaryEditorFailure
          operationError={operationError}
          operationFailure={operationFailure}
          operationSection={operationSection}
          canManage={canManage}
          busy={busy}
          hasConflict={hasConflict}
          historyRefreshing={historyRefreshing}
          reloadSalaryHistory={reloadSalaryHistory}
          focusSection={focusSection}
          employeeId={employeeId}
        />
        <SalaryPreviewSection
          guidedSetup={guidedSetup}
          hidden={guidedSetup && setupStep !== 2}
          templateName={selectedTemplate?.name}
          effectiveMonth={effectiveMonth}
          salaryBasis={salaryBasis}
          monthlyAmount={monthlyAmount}
          onCalculate={calculateSalary}
          calculating={operation === 'calculate'}
          previewButton={previewButton}
          previewSection={previewSection}
          hasPreview={editorState.hasPreview}
          calculationCurrent={calculationCurrent}
          calculation={calculation}
          statutoryBlocked={statutoryBlocked}
          canPreview={canPreview}
        />
        {readiness?.canActivate && canActivate && !employeeIsActive && !activationCompleted ? (
          <Alert
            severity="success"
            action={
              <Button
                color="success"
                variant="contained"
                onClick={activate}
                disabled={activationState.isLoading}
                size="small"
              >
                Activate staff
              </Button>
            }
          >
            Salary is ready. Activate the staff when the remaining onboarding checks are complete.
          </Alert>
        ) : null}

        {historyUnavailable ? (
          <Alert
            severity="error"
            action={
              !hasConflict && (
                <Button
                  size="small"
                  disabled={busy}
                  loading={historyRefreshing}
                  onClick={reloadSalaryHistory}
                >
                  Retry salary history
                </Button>
              )
            }
          >
            {historyReloadError ||
              'Salary history could not be loaded. Retry before saving salary.'}
          </Alert>
        ) : null}
        {revisionData?.items.length ? (
          <SalaryRevisionHistory revisions={revisionData.items} currentRevision={currentRevision} />
        ) : null}
      </Box>
      {actionContainer ? (
        createPortal(actions, actionContainer)
      ) : (
        <Box
          display="flex"
          justifyContent="flex-end"
          flexWrap="wrap"
          gap={1}
          sx={{ gridColumn: onboarding ? { xs: 1, md: 2 } : undefined }}
        >
          {actions}
        </Box>
      )}
      <ConfirmDialog
        open={pendingMonth !== null}
        onClose={() => setPendingMonth(null)}
        icon="warning"
        title="Change effective month?"
        content="Unsaved statutory details will be discarded and the selected month's registration details will load. Other salary inputs will stay as entered."
        cancelText="Keep current month"
        action={
          <Button
            variant="contained"
            onClick={() => pendingMonth && changeEffectiveMonth(pendingMonth)}
          >
            Change month
          </Button>
        }
      />
    </Box>
  );
}

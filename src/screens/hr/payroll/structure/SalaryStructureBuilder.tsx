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
import { shikshaMitraToast } from 'src/components/toast';
import CustomStepper from 'src/components/custom-stepper';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { FormSectionCard } from 'src/components/form-section-card';
import { useId, useRef, useMemo, useState, useEffect } from 'react';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import { useUpdateEmployeeStatusMutation } from 'src/redux/hr/employeeApi';
import { useGetSchoolPfManagementQuery } from 'src/redux/hr/pf-coverage-api';
import { type HrFailure, normalizeHrFailure } from 'src/screens/hr/recovery/hr-failure';
import { HrSetupLink, HrSetupRefresh } from 'src/screens/hr/recovery/hr-setup-controls';
import {
  effectiveEsiPolicyVersion,
  useGetEsiPolicyOptionsQuery,
} from 'src/redux/hr/esi-policy-api';
import {
  StatutoryProfileFields,
  statutoryProfileSchema,
} from 'src/screens/hr/employee/statutory-profile-fields';
import {
  StatutoryProfileEditor,
  type StatutoryProfileDraft,
} from 'src/screens/hr/employee/statutory-profile-editor';
import {
  useGetActiveSalaryTemplatesQuery,
  useCalculateSalaryTemplateMutation,
} from 'src/redux/hr/salary-template-api';
import {
  useGetCompensationRevisionsQuery,
  useSaveEmployeeCompensationMutation,
  useGetEmployeeActivationReadinessQuery,
} from 'src/redux/hr/compensation-revision-api';
import {
  Box,
  Grid,
  Stack,
  Alert,
  Button,
  Select,
  MenuItem,
  Skeleton,
  TextField,
  Typography,
  InputLabel,
  FormControl,
  LinearProgress,
} from '@mui/material';

import { SalaryPfSettings } from './salary-pf-settings';
import { usePfRuleOptions } from '../setting/pf-rule-picker';
import { SalaryCustomization } from './salary-customization';
import { SalaryEditorActions } from './salary-editor-actions';
import SalaryBasisChoice from '../setting/salary-basis-choice';
import { EsiPolicyFields } from '../setting/esi-policy-fields';
import { SalaryPreviewSection } from './salary-preview-section';
import { SalaryRevisionHistory } from './salary-revision-history';
import { EmployeeEsiDetails } from '../setting/employee-esi-details';
import { SalaryTemplateSetupState } from './salary-template-setup-state';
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

const monthlyPayload = (month: string) => `${month}-01T00:00:00.000Z`;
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
  const {
    currentData: schoolPfManagement,
    isError: pfManagementError,
    isFetching: pfManagementFetching,
    refetch: refetchPfManagement,
  } = useGetSchoolPfManagementQuery(monthlyPayload(effectiveMonth), {
    skip: !canManage || !/^\d{4}-(0[1-9]|1[0-2])$/.test(effectiveMonth),
  });
  const pfHandledExternally = schoolPfManagement?.isHandledExternally === true;
  const pfManagementUnavailable = canManage && (!schoolPfManagement || pfManagementError);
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
  const esiInvalid = esiMode === 'IN_PLATFORM' ? !esiPolicyId : !esiReason.trim();
  const [savedStatutoryProfile, setSavedStatutoryProfile] =
    useState<import('src/redux/hr/statutory-profile-api').StaffStatutoryProfileResponse>();
  const [existingStatutoryDraft, setStatutoryDraft] = useState<StatutoryProfileDraft | null>(null);
  const onboardingForm = onboarding?.statutoryForm;
  const isOnboarding = Boolean(onboarding);
  const [calculation, setCalculation] = useState<SalaryTemplateCalculation | null>(null);
  const onboardingGross = salaryBasis === 'GROSS' ? monthlyAmount : calculation?.grossSalary;
  const onboardingPfChoiceRequired =
    isOnboarding && !pfHandledExternally && onboardingGross != null && onboardingGross > 25000;
  const statutoryDraft = useMemo<StatutoryProfileDraft | null>(
    () =>
      onboardingForm
        ? {
            profile: onboardingForm.values,
            valid:
              statutoryProfileSchema.isValidSync(onboardingForm.values) &&
              (!onboardingPfChoiceRequired || pfChoice !== null),
            dirty: onboardingForm.dirty,
            effectiveMonth,
            concurrencyStamp: null,
            updatePf: true,
            updateEsic: true,
            pfChoice: onboardingPfChoiceRequired
              ? pfChoice === null
                ? null
                : pfChoice === 'OPT_IN'
              : onboardingForm.values.applyPf,
          }
        : existingStatutoryDraft,
    [onboardingForm, effectiveMonth, existingStatutoryDraft, onboardingPfChoiceRequired, pfChoice]
  );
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
  const [savedSignature, setSavedSignature] = useState('');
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
  const salaryTemplateLabelId = useId();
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
  const defaultTemplate = templates.find((template) => template.isDefault) || templates[0];
  const selectedTemplate = selectedTemplateId
    ? templates.find((template) => template.id === selectedTemplateId)
    : defaultTemplate;
  const selectedVersion = selectedTemplate?.editableVersion;
  const pfNotApplicable =
    pfHandledExternally || calculation?.pfEligibility?.status === 'NOT_APPLICABLE';
  const continuingPfMember =
    pfEnrollment.membership === 'EXISTING_MEMBER' ||
    calculation?.pfEligibility?.status === 'CONTINUING_MEMBER';
  const pfRequired =
    !pfNotApplicable &&
    (continuingPfMember ||
      (salaryBasis === 'GROSS' && monthlyAmount > 0 && monthlyAmount <= 25000) ||
      calculation?.pfEligibility?.enrollmentRequired === true);
  const pfApplicable =
    !pfNotApplicable &&
    (statutoryDraft ? statutoryDraft.profile.applyPf : pfRequired || pfChoice === 'OPT_IN');
  const pfOptions = usePfRuleOptions(effectiveMonth, pfRuleId, pfApplicable);
  const pfChoiceMissing =
    employeeId && !statutoryDraft
      ? true
      : statutoryDraft
        ? !statutoryDraft.valid
        : !pfRequired &&
          !pfNotApplicable &&
          pfChoice === null &&
          ((salaryBasis === 'GROSS' && monthlyAmount > 25000) ||
            calculation?.pfEligibility?.status === 'VOLUNTARY');
  const sourceMonth = initialMonth || getLocalMonthKey();
  const { sourceRevision, exactMonthRevision, currentRevision } = useMemo(
    () => selectSalaryRevisions(revisionData?.items || [], sourceMonth, effectiveMonth),
    [revisionData?.items, sourceMonth, effectiveMonth]
  );
  const templateChangeRequired = Boolean(
    sourceRevision?.sourceSalaryTemplateVersionId &&
    selectedVersion?.id !== sourceRevision.sourceSalaryTemplateVersionId &&
    !templateChangeAccepted
  );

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
      setSalaryBasis(selectedTemplate.editableVersion.defaultSalaryBasis);
      setPfChoice(null);
      setPfRuleId(selectedTemplate.editableVersion.defaultPfRuleId || '');
      setEsiMode(selectedTemplate.editableVersion.defaultEsiManagementMode || 'IN_PLATFORM');
      setEsiPolicyId(selectedTemplate.editableVersion.defaultEsiPolicyId || '');
      setEsiReason(selectedTemplate.editableVersion.defaultEsiExternalReason || '');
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

  const signature = JSON.stringify({
    templateChangeAccepted,
    statutoryProfile: statutoryDraft?.profile,
    statutoryProfileConcurrencyStamp: statutoryDraft?.concurrencyStamp,
    templateVersionId: selectedVersion?.id,
    salaryBasis,
    effectiveMonth,
    monthlyAmount,
    pfEnrollment,
    pfHandledExternally,
    pfApplicable,
    pfChoice: statutoryDraft
      ? statutoryDraft.pfChoice == null
        ? null
        : statutoryDraft.pfChoice
          ? 'OPT_IN'
          : 'OPT_OUT'
      : pfChoice,
    pfRuleId,
    esiMode,
    esiPolicyId,
    esiReason,
    overrides: customizing ? overrides : [],
    customizationReason: customizing ? customizationReason.trim() : '',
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
  const {
    data: esiPolicies,
    isError: esiPoliciesError,
    isFetching: esiPoliciesFetching,
    refetch: refetchEsiPolicies,
  } = useGetEsiPolicyOptionsQuery();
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
  const effectiveEsiVersion = effectiveEsiPolicyVersion(
    esiPolicies?.find((policy) => policy.id === esiPolicyId),
    effectiveMonth
  );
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
  const pfRulesFailed = pfApplicable && (pfOptions.failed || pfOptions.selectedFailed);
  const pfConfigurationInvalid = Boolean(
    pfManagementUnavailable ||
    pfManagementFetching ||
    pfRulesFailed ||
    (pfApplicable && (pfOptions.pending || !pfOptions.valid))
  );
  const esiConfigurationInvalid = Boolean(
    esiMode === 'IN_PLATFORM' && (!effectiveEsiVersion || esiPoliciesError || esiPoliciesFetching)
  );
  useEffect(() => {
    if (onboarding?.invalidatePreviewKey) {
      setCalculation(null);
      setCalculatedSignature('');
      if (canManage) refetchPfManagement();
    }
  }, [onboarding?.invalidatePreviewKey, canManage, refetchPfManagement]);
  const calculationCurrent = Boolean(
    calculation &&
    calculatedSignature === signature &&
    !pfManagementUnavailable &&
    !pfManagementFetching &&
    (esiMode === 'EXTERNAL' ||
      (calculation.employeeStateInsurance.ruleId &&
        calculation.employeeStateInsurance.ruleId === effectiveEsiVersion?.id))
  );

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
      setSalaryBasis(template.editableVersion.defaultSalaryBasis);
      setPfChoice(null);
      setPfRuleId(template.editableVersion.defaultPfRuleId || '');
      setEsiMode(template.editableVersion.defaultEsiManagementMode || 'IN_PLATFORM');
      setEsiPolicyId(template.editableVersion.defaultEsiPolicyId || '');
      setEsiReason(template.editableVersion.defaultEsiExternalReason || '');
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
    saved: savedSignature === signature,
    canManage,
    busy,
    historyBlocked: hasConflict || historyUnavailable,
    pfChoiceMissing,
    pfChoiceUndeclared: statutoryDraft?.pfChoice === null,
    pfConfigurationInvalid,
    pfManagementPending: pfManagementUnavailable || pfManagementFetching,
    pfRulesFailed,
    pfRuleMissing: pfApplicable && !pfRuleId,
    esiInvalid: esiInvalid || esiConfigurationInvalid,
    esiMode,
  };
  const salaryReadiness = getSalaryReadiness(editorState);
  const {
    amountInvalid,
    amountTooHigh,
    statutoryBlocked,
    previewReady,
    reviewStatutory,
    salaryDetailsReady,
    canPreview,
    canSave,
    canFinalize,
  } = salaryReadiness;

  // Keep preview, revision save and onboarding on the same salary inputs.
  const salaryInputs = {
    salaryBasis,
    monthlyAmount,
    effectiveMonth: monthlyPayload(effectiveMonth),
    pfEnrollment,
    pfApplicable,
    pfRuleId: pfApplicable ? pfRuleId : null,
    esiManagementMode: esiMode,
    esiPolicyId: esiPolicyId || null,
    esiExternalReason: esiReason.trim() || null,
    overrides: customizing ? overrides : [],
    customizationReason: customizing ? customizationReason.trim() || null : null,
  };
  // Onboarding submits the statutory profile separately during finalization.
  const statutoryOverrides = {
    statutoryProfileOverride: statutoryDraft?.profile,
    statutoryProfileConcurrencyStamp: statutoryDraft?.concurrencyStamp,
    statutoryProfileUpdatePf: statutoryDraft?.updatePf,
    statutoryProfileUpdateEsic: statutoryDraft?.updateEsic,
  };
  const reviewedSalary = {
    ...salaryInputs,
    expectedEsiPolicyVersionId: calculation?.employeeStateInsurance.ruleId || null,
    expectedPfHandledExternally: calculation?.pfEligibility?.status === 'HANDLED_EXTERNALLY',
    statutoryProfile: 'IN-GJ' as const,
  };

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
      setSavedSignature(savedSignatureValue);
      setCalculatedSignature(savedSignatureValue);
      if (refetchRevisions) await refetchRevisions();
      shikshaMitraToast.success({
        message: result.isScheduled
          ? `Salary revision ${result.revisionNumber} is scheduled for ${effectiveMonth}.`
          : `Salary revision ${result.revisionNumber} is effective.`,
      });
      if (canActivate) {
        await refetchReadiness();
      }
    } catch (error: any) {
      const parsed = parseApiProblemDetail(error);
      const failure = normalizeHrFailure(error);
      const previewStale = parsed.errorCode === 'HR:Payroll:CompensationPreviewStale';
      const pfManagementChanged = parsed.errorCode === 'HR:Payroll:PfManagementChanged';
      if (previewStale || pfManagementChanged) {
        setCalculation(null);
        operationKeyRef.current = '';
        if (pfManagementChanged) await refetchPfManagement();
        else await refetchEsiPolicies();
      } else if (error?.status === 409) setHasConflict(true);
      setOperationError(
        pfManagementChanged
          ? failure.message
          : previewStale
            ? 'ESIC policy changed. Refresh preview and review the updated salary before saving.'
            : error?.status === 409
              ? 'Salary changed in another session. Reload the history and review before saving again.'
              : failure.message
      );
      setOperationFailure(previewStale || error?.status === 409 ? null : failure);
      setOperationSection(
        /Pf|Statutory|Esi/i.test(parsed.errorCode ?? '') ? 'statutory' : 'salary'
      );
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
    return (
      <Box aria-busy="true" aria-label="Loading staff salary" display="grid" gap={2.5}>
        <Grid container spacing={2}>
          {[6, 3, 3].map((width, index) => (
            <Grid key={index} size={{ xs: 12, md: width }}>
              <Skeleton width="40%" height={20} />
              <Skeleton variant="rounded" height={40} />
            </Grid>
          ))}
          {['Earnings', 'Deductions'].map((title) => (
            <Grid key={title} size={{ xs: 12, md: 6 }}>
              <Typography variant="subtitle1">{title}</Typography>
              {[0, 1, 2].map((row) => (
                <Skeleton key={row} height={40} />
              ))}
            </Grid>
          ))}
        </Grid>
        <Box display="flex" justifyContent="flex-end">
          <Button size="small" variant="contained" disabled>
            Preview salary
          </Button>
        </Box>
      </Box>
    );
  }
  if (!templateData || (templatesError && !templates.length)) {
    return (
      <SalaryTemplateSetupState
        onboarding={isOnboarding}
        failed
        accessDenied={Boolean(
          templateError && 'status' in templateError && templateError.status === 403
        )}
        busy={busy}
        refresh={refreshSetup}
      />
    );
  }
  if (!templates.length) {
    return (
      <SalaryTemplateSetupState onboarding={isOnboarding} busy={busy} refresh={refreshSetup} />
    );
  }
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
      {guidedSetup && (
        <Box component="nav" aria-label="Salary setup stages" sx={{ minWidth: 0, p: 2 }}>
          <CustomStepper
            ariaLabel="Salary setup progress"
            steps={['Salary Details', 'Statutory Setup', 'Review & Save']}
            activeStep={setupStep}
            disabled={busy}
            stepStates={[
              salaryDetailsReady ? 'completed' : 'pending',
              salaryDetailsReady && !reviewStatutory ? 'completed' : 'pending',
              previewReady ? 'completed' : 'pending',
            ]}
            onStepClick={(index) => {
              if (index > 0 && !salaryDetailsReady) {
                setAmountTouched(true);
                focusSection(
                  'salary',
                  amountInvalid || amountTooHigh ? '[name="monthlyAmount"]' : undefined
                );
                return;
              }
              if (index === 2 && reviewStatutory) {
                focusSection('statutory');
                return;
              }
              focusSection(index === 0 ? 'salary' : index === 1 ? 'statutory' : 'preview');
            }}
          />
        </Box>
      )}
      {onboarding && (
        <Box component="nav" aria-label="Salary setup sections" sx={{ minWidth: 0 }}>
          <CustomStepper
            orientation="vertical"
            ariaLabel="Salary setup progress"
            steps={['Template and amount', 'Statutory deductions', 'Salary preview']}
            activeStep={!salaryDetailsReady ? 0 : reviewStatutory ? 1 : 2}
            stepStates={[
              salaryDetailsReady ? 'completed' : 'active',
              onboardingSalary ? 'completed' : 'pending',
              onboardingSalary ? 'completed' : 'pending',
            ]}
            stepCaptions={[
              <Typography variant="caption" key="amount" color="text.secondary">
                {!selectedVersion
                  ? 'Choose an active template.'
                  : amountInvalid
                    ? 'Enter a monthly amount greater than zero.'
                    : amountTooHigh
                      ? 'Enter a monthly amount up to 100,000,000.'
                      : 'Template and amount selected.'}
              </Typography>,
              <Typography variant="caption" key="statutory" color="text.secondary">
                {reviewStatutory
                  ? 'Complete PF and ESIC details before previewing.'
                  : 'Review PF and ESIC declarations; preview checks eligibility.'}
              </Typography>,
              <Typography variant="caption" key="preview" color="text.secondary">
                {onboardingSalary
                  ? 'Ready for final review. Finalize saves staff and salary together.'
                  : 'Preview salary after setup. Changes require a fresh preview.'}
              </Typography>,
            ]}
            disabled={busy}
            onStepClick={(index) => {
              if (index < 2) focusSection(index === 0 ? 'salary' : 'statutory');
              else {
                const target = calculation ? previewSection.current : previewButton.current;
                target?.scrollIntoView?.({ block: 'center' });
                target?.focus();
              }
            }}
          />
        </Box>
      )}
      <Box
        component="fieldset"
        disabled={busy}
        sx={{ border: 0, p: 0, m: 0, minWidth: 0, display: 'grid', gap: 2.5 }}
      >
        {templatesFetching && <LinearProgress aria-label="Refreshing salary templates" />}
        {templatesError && (
          <SalaryTemplateSetupState
            onboarding={isOnboarding}
            failed
            accessDenied={Boolean(
              templateError && 'status' in templateError && templateError.status === 403
            )}
            busy={busy}
            refresh={refreshSetup}
          />
        )}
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
        <FormSectionCard
          icon="solar:wallet-money-bold"
          title="Salary Details"
          descriptionTooltip="Preview a full month before saving. Attendance and monthly adjustments are applied in Run Payroll."
          sx={{ display: guidedSetup && setupStep !== 0 ? 'none' : undefined }}
          contentSpacing={3}
        >
          {!selectedVersion && (
            <Alert severity="warning">
              The selected salary template is no longer available. Choose an active template before
              previewing or saving.
            </Alert>
          )}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            {(!guidedSetup || !selectedVersion || templateChangeRequired) && (
              <HrSetupLink setup="templates" disabled={busy} />
            )}
            <HrSetupRefresh refresh={refreshSetup} disabled={busy} />
          </Stack>
          {templateChangeRequired && (
            <Alert
              severity="warning"
              action={
                <Button size="small" onClick={() => setTemplateChangeAccepted(true)}>
                  Use current template
                </Button>
              }
            >
              This salary was saved with an earlier template version. Using the current template may
              change its earnings breakdown.
            </Alert>
          )}
          <Grid
            ref={salaryFields}
            data-salary-details
            tabIndex={-1}
            aria-label="Salary details fields"
            container
            columnSpacing={2}
            rowSpacing={3}
          >
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControl
                fullWidth
                size="small"
                disabled={!canManage || busy || !templateLookupReady}
              >
                <InputLabel id={salaryTemplateLabelId}>Salary template</InputLabel>
                <Select
                  labelId={salaryTemplateLabelId}
                  label="Salary template"
                  value={selectedTemplate?.id || ''}
                  onChange={(event) => chooseTemplate(event.target.value)}
                >
                  {templates.map((template) => (
                    <MenuItem key={template.id} value={template.id}>
                      {template.name}
                      {template.isDefault ? ' (School default)' : ''}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              {selectedTemplate?.description && (
                <Typography variant="caption" color="text.secondary">
                  {selectedTemplate.description}
                </Typography>
              )}
              {selectedVersion?.versionNumber && (
                <Typography variant="caption" color="text.secondary" display="block">
                  Template version {selectedVersion.versionNumber}. This staff salary keeps its own
                  agreed amount and effective month.
                </Typography>
              )}
            </Grid>
            <Grid size={{ xs: 12 }}>
              <SalaryBasisChoice
                value={salaryBasis}
                disabled={!canManage || busy}
                onChange={(value) => {
                  setSalaryBasis(value);
                  setCalculation(null);
                }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                size="small"
                label="Effective month"
                name="effectiveMonth"
                autoComplete="off"
                type="month"
                value={effectiveMonth}
                disabled={Boolean(onboarding) || !canManage || busy}
                onChange={(event) => {
                  const month = event.target.value;
                  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month === effectiveMonth) return;
                  if (statutoryDraft?.dirty) setPendingMonth(month);
                  else changeEffectiveMonth(month);
                }}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <NumericFormatCustom
                fullWidth
                size="small"
                roundToWholeRupees={false}
                name="monthlyAmount"
                autoComplete="off"
                label={
                  salaryBasis === 'EMPLOYER_COST'
                    ? 'Monthly cost to school (CTC)'
                    : 'Monthly salary'
                }
                value={monthlyAmount || ''}
                allowNegative
                isAllowed={() => true}
                disabled={!canManage || busy}
                onValueChange={({ floatValue }, { source }) => {
                  if (source !== 'event') return;
                  setMonthlyAmount(floatValue ?? 0);
                  setCalculation(null);
                }}
                onBlur={() => setAmountTouched(true)}
                error={amountTouched && (amountInvalid || amountTooHigh)}
                helperText={
                  amountTouched && amountInvalid
                    ? 'Enter an amount greater than zero.'
                    : amountTouched && amountTooHigh
                      ? 'Enter a monthly amount up to 100,000,000.'
                      : ''
                }
                slotProps={{ htmlInput: { inputMode: 'decimal' } }}
              />
            </Grid>
          </Grid>
        </FormSectionCard>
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

        {operationError && (
          <Alert
            severity="error"
            action={
              hasConflict ? (
                <Button
                  size="small"
                  disabled={busy}
                  loading={historyRefreshing}
                  onClick={reloadSalaryHistory}
                >
                  Reload salary history
                </Button>
              ) : undefined
            }
          >
            {operationError}
            {operationFailure && (
              <Stack spacing={1}>
                {operationFailure.fields.map((field, index) => (
                  <Typography key={`${field.name}-${index}`} variant="body2">
                    {field.name}: {field.message}
                  </Typography>
                ))}
                <Typography variant="body2">{operationFailure.guidance}</Typography>
                {canManage && (
                  <Button
                    size="small"
                    disabled={busy}
                    onClick={() => focusSection(operationSection)}
                  >
                    {operationSection === 'statutory'
                      ? 'Review statutory deductions'
                      : 'Review salary details'}
                  </Button>
                )}
                {operationFailure.setup && (
                  <HrSetupLink
                    setup={operationFailure.setup}
                    employeeId={employeeId}
                    disabled={busy}
                  />
                )}
              </Stack>
            )}
          </Alert>
        )}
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

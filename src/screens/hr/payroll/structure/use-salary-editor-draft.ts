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
import { useSelector } from 'react-redux';
import { hrPermissions } from 'src/constants/hr-menus';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { useGetActiveSalaryTemplatesQuery } from 'src/redux/hr/salary-template-api';
import { useGetCompensationRevisionsQuery } from 'src/redux/hr/compensation-revision-api';

import { useSalaryStatutory } from './use-salary-statutory';
import { buildSalaryDraft, templateDefaults } from './salary-draft';
import { salaryTemplateSelection } from './salary-template-selection';
import { type OnboardingSalaryIssue } from './salary-editor-readiness';
import { getLocalMonthKey, selectSalaryRevisions } from './salary-structure-builder-utils';

export type SalaryStructureProps = {
  formik: {
    values: {
      firstName?: string | null;
      lastName?: string | null;
      fullName?: string | null;
      employeeIdentifier?: string | null;
      quotedMonthlyAmount?: number | string | null;
    };
  };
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
export function useSalaryEditorDraft({
  employeeId,
  formik,
  onboarding,
  initialMonth,
  dateOfJoining,
  onEffectiveMonthChange,
}: SalaryStructureProps) {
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
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [jurisdictionCode, setJurisdictionCode] = useState('');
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
    pfCoverageNotApplicable,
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
  const [initialized, setInitialized] = useState(false);
  const [baseline, setBaseline] = useState<{
    fields: string;
    effectiveMonth: string;
    pfRuleId: string;
  } | null>(null);
  const [amountTouched, setAmountTouched] = useState(false);
  const [reasonTouched, setReasonTouched] = useState(false);
  const initializedRef = useRef('');
  const suggestedMonthRef = useRef('');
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
    setJurisdictionCode(source?.statutoryProfile || '');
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

  const { signature, salaryInputs, statutoryOverrides, reviewedSalary } = buildSalaryDraft({
    jurisdictionCode,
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
  // Preview freshness includes server-managed coverage and profile versions.
  // Navigation depends only on edits. The registration form tracks its own changes.
  const fields = JSON.stringify({
    selectedTemplateId,
    templateChangeAccepted,
    salaryBasis,
    jurisdictionCode,
    monthlyAmount,
    pfEnrollment,
    esiMode,
    esiPolicyId,
    esiReason,
    overrides: customizing ? overrides : [],
    customizationReason: customizing ? customizationReason.trim() : '',
  });
  useEffect(() => {
    if (initialized && !baseline) setBaseline({ fields, effectiveMonth, pfRuleId });
  }, [initialized, baseline, fields, effectiveMonth, pfRuleId]);

  useEffect(() => {
    if (initialized && pfApplicable && !pfRuleId) {
      const defaultId = selectedVersion?.defaultPfRuleId || pfOptions.onlyRuleId;
      if (defaultId) {
        setPfRuleId(defaultId);
        setBaseline((prior) => prior && !prior.pfRuleId ? { ...prior, pfRuleId: defaultId } : prior);
      }
    }
  }, [initialized, pfApplicable, pfRuleId, selectedVersion?.defaultPfRuleId, pfOptions.onlyRuleId]);

  const salaryDirty = Boolean(
    baseline &&
      (baseline.fields !== fields ||
        baseline.effectiveMonth !== effectiveMonth ||
        baseline.pfRuleId !== pfRuleId)
  );
  const acceptSuggestedMonth = (month: string) => {
    setEffectiveMonth(month);
    setBaseline((prior) => prior && { ...prior, effectiveMonth: month });
  };
  useEffect(() => {
    if (onboarding?.invalidatePreviewKey) {
      setCalculation(null);
      setCalculatedSignature('');
      if (canManage) refetchPfManagement();
    }
  }, [onboarding?.invalidatePreviewKey, canManage, refetchPfManagement]);
  const calculationCurrent = calculationPolicyCurrent && calculatedSignature === signature;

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
    suggestedMonthRef.current = month;
    setStatutoryDraft(null);
    setSavedStatutoryProfile(undefined);
    setEffectiveMonth(month);
    setCalculation(null);
    setPendingMonth(null);
  };

  return {
    canManage,
    canReadCompensation,
    canActivate,
    templateData,
    templatesLoading,
    templatesFetching,
    templatesError,
    templateError,
    refetchTemplates,
    revisionData,
    revisionsLoading,
    revisionsFetching,
    revisionsError,
    refetchRevisions,
    jurisdictionCode,
    setJurisdictionCode,
    salaryBasis,
    setSalaryBasis,
    effectiveMonth,
    acceptSuggestedMonth,
    pendingMonth,
    setPendingMonth,
    monthlyAmount,
    setMonthlyAmount,
    pfEnrollment,
    setPfEnrollment,
    setPfChoice,
    pfRuleId,
    setPfRuleId,
    esiMode,
    setEsiMode,
    esiPolicyId,
    setEsiPolicyId,
    esiReason,
    setEsiReason,
    savedStatutoryProfile,
    setSavedStatutoryProfile,
    isOnboarding,
    calculation,
    setCalculation,
    pfManagementError,
    pfManagementPending,
    pfHandledExternally,
    pfCoverageNotApplicable,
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
    customizing,
    setCustomizing,
    setTemplateChangeAccepted,
    overrides,
    customizationReason,
    setCustomizationReason,
    calculatedSignature,
    setCalculatedSignature,
    initialized,
    salaryDirty,
    markSalarySaved: () => setBaseline({ fields, effectiveMonth, pfRuleId }),
    amountTouched,
    setAmountTouched,
    reasonTouched,
    setReasonTouched,
    suggestedMonthRef,
    templates,
    templateLookupReady,
    exactMonthRevision,
    currentRevision,
    selectedTemplate,
    selectedVersion,
    templateChangeRequired,
    signature,
    salaryInputs,
    statutoryOverrides,
    reviewedSalary,
    calculationCurrent,
    chooseTemplate,
    reasonInvalid,
    setOverride,
    resetToTemplate,
    changeEffectiveMonth,
  };
}
export type SalaryEditorDraft = ReturnType<typeof useSalaryEditorDraft>;

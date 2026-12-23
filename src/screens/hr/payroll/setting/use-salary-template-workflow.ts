import type { RootState } from 'src/redux/store';
import type { HrFailure } from 'src/screens/hr/recovery/hr-failure';
import type {
  SalaryTemplate,
  SalaryTemplateRule,
  SalaryTemplatePreview,
  PreviewSalaryTemplateRequest,
  SalaryTemplateComponentCatalogItem,
} from 'src/redux/hr/salary-template-api';

import { useSelector } from 'react-redux';
import { hrPermissions } from 'src/constants/hr-menus';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { getIn, useFormik, setNestedObjectValues } from 'formik';
import { salaryPreviewError } from 'src/utils/salary-preview-error';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { normalizeHrFailure } from 'src/screens/hr/recovery/hr-failure';
import { useGetEsiPolicyOptionsQuery } from 'src/redux/hr/esi-policy-api';
import { useRef, useMemo, useState, useEffect, useContext, useCallback } from 'react';
import { claimInlineSalaryPreviewRecovery } from 'src/screens/hr/recovery/inline-salary-preview-recovery';
import {
  useHrSetupEmbedded,
  HrSetupTaskContext,
  useHrSetupToasterId,
  useHrSetupEditorState,
} from 'src/screens/hr/setup/hr-setup-editor-context';
import {
  useCreateSalaryTemplateMutation,
  useUpdateSalaryTemplateMutation,
  usePreviewSalaryTemplateMutation,
  useGetSalaryTemplateVersionsQuery,
} from 'src/redux/hr/salary-template-api';

import { currentPayrollMonth } from './esi-statutory-utils';
import { normalizeRuleOrder } from './salary-template-editor-utils';
import {
  editorSchema,
  hasPfDeduction,
  initialEditorValues,
  configurationIssues,
  configurationFeedback,
} from './salary-template-form-model';

import type { EditorValues } from './salary-template-form-model';

const operationKey = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
export type WorkflowProps = {
  template?: SalaryTemplate;
  isCreate: boolean;
  readOnly: boolean;
  catalogData?: { items: SalaryTemplateComponentCatalogItem[] };
  onClose: () => void;
  onSaved: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onBusyChange: (busy: boolean) => void;
  onReload: () => void;
  onRefreshCatalog: () => Promise<void>;
  dependencyRevision: number;
};
export function useSalaryTemplateWorkflow({
  template: sourceTemplate,
  isCreate,
  readOnly,
  catalogData,
  onSaved,
  onDirtyChange,
  onBusyChange,
  onRefreshCatalog,
  dependencyRevision,
}: WorkflowProps) {
  const toasterId = useHrSetupToasterId();
  const embedded = useHrSetupEmbedded();
  const openTask = useContext(HrSetupTaskContext);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const [template] = useState(sourceTemplate);
  const [initialValues] = useState(() => initialEditorValues(template));
  const formik = useFormik<EditorValues>({
    initialValues,
    validationSchema: editorSchema,
    onSubmit: async () => {
      await save();
    },
  });
  const templateId = template?.id;
  const {
    data: esiPolicies,
    isError: esiPoliciesError,
    refetch: refetchEsiPolicies,
  } = useGetEsiPolicyOptionsQuery();
  const defaultEsiPolicy = esiPolicies?.find((item) => item.isDefault && !item.isArchived);
  useEffect(() => {
    if (isCreate && !formik.dirty && !formik.values.defaultEsiPolicyId && defaultEsiPolicy)
      formik.resetForm({ values: { ...formik.values, defaultEsiPolicyId: defaultEsiPolicy.id } });
  }, [isCreate, formik, defaultEsiPolicy]);

  const { data: versionData } = useGetSalaryTemplateVersionsQuery(templateId || '', {
    skip: !templateId,
  });
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [pendingFocus, setPendingFocus] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [showIssues, setShowIssues] = useState(false);
  const [createTemplate, createState] = useCreateSalaryTemplateMutation();
  const [updateTemplate, updateState] = useUpdateSalaryTemplateMutation();
  const [calculate, calculationState] = usePreviewSalaryTemplateMutation();
  const [addKind, setAddKind] = useState<SalaryTemplateRule['lineKind'] | null>(null);
  const [serverError, setServerError] = useState('');
  const [jurisdictionCode, setJurisdictionCode] = useState('');
  const [sampleAmount, setSampleAmount] = useState(50000);
  const [effectiveMonth, setEffectiveMonth] = useState(currentPayrollMonth);
  const [preview, setPreview] = useState<{
    signature: string;
    result: SalaryTemplatePreview;
  } | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [previewRecovery, setPreviewRecovery] = useState<HrFailure | null>(null);
  const [reviewingEsiTreatment, setReviewingEsiTreatment] = useState(false);
  const canReviewEsiTreatment = hasGrantedPermission(
    permissions,
    hrPermissions.payroll.settings.statutorySchemes
  );
  const [previewFields, setPreviewFields] = useState<string[]>([]);
  const [hasPreviewed, setHasPreviewed] = useState(false);
  const requestSequence = useRef(0);
  const operationKeyRef = useRef('');
  const savingRef = useRef(false);
  const calculatingRef = useRef(false);
  const pfApplicable = hasPfDeduction(formik.values.rules);
  const previewInput: PreviewSalaryTemplateRequest = {
    statutoryProfile: jurisdictionCode,
    templateId: templateId || null,
    expectedActiveVersionId: template?.activeVersion ? template.editableVersion.id : null,
    concurrencyStamp: template?.concurrencyStamp || null,
    rules: normalizeRuleOrder(formik.values.rules),
    salaryBasis: formik.values.defaultSalaryBasis,
    monthlyAmount: sampleAmount,
    effectiveMonth: effectiveMonth ? `${effectiveMonth}-01T00:00:00.000Z` : '',
    pfApplicable,
    pfRuleId: pfApplicable ? formik.values.defaultPfRuleId || null : null,
    esiManagementMode: formik.values.defaultEsiManagementMode,
    esiPolicyId: formik.values.defaultEsiPolicyId || null,
    esiExternalReason: formik.values.defaultEsiExternalReason.trim() || null,
  };
  const inputSignature = JSON.stringify([previewInput, dependencyRevision]);
  const latestSignature = useRef(inputSignature);
  latestSignature.current = inputSignature;
  const previewCurrent =
    preview?.signature === inputSignature && Date.parse(preview.result.expiresAt) > Date.now();
  const clearPreview = useCallback(() => {
    requestSequence.current += 1;
    setPreview(null);
    setPreviewError('');
    setPreviewRecovery(null);
    setPreviewFields([]);
  }, []);
  useEffect(clearPreview, [clearPreview, inputSignature]);
  const reviewAfterEsiChange = () => {
    clearPreview();
    setHasPreviewed(true);
  };
  useEffect(() => {
    operationKeyRef.current = '';
  }, [formik.values, sampleAmount, effectiveMonth, jurisdictionCode]);
  useEffect(() => {
    if (!preview) return undefined;
    const timer = setTimeout(
      () => {
        setPreview(null);
        setPreviewFields([]);
        setPreviewError('The salary preview expired. Refresh preview before saving.');
      },
      Math.max(0, Date.parse(preview.result.expiresAt) - Date.now())
    );
    return () => clearTimeout(timer);
  }, [preview]);
  useEffect(
    () => () => {
      requestSequence.current += 1;
    },
    []
  );

  const componentNames = useMemo(
    () => new Map((catalogData?.items || []).map((item) => [item.componentId, item.name])),
    [catalogData]
  );

  const selectedIds = new Set(formik.values.rules.map((rule) => rule.componentId));
  const availableComponents = (catalogData?.items || []).filter(
    (item) => item.lineKind === addKind && !selectedIds.has(item.componentId)
  );
  const componentPermission =
    addKind === 'EARNING'
      ? hrPermissions.payroll.settings.earningComponents
      : hrPermissions.payroll.settings.deductionComponents;
  const canCreateComponent = ['View', 'Add'].every((action) =>
    hasGrantedPermission(permissions, `${componentPermission}.${action}`)
  );
  const allComponentsAdded = (catalogData?.items || []).some((item) => item.lineKind === addKind);
  const closeComponentPicker = () => {
    setAddKind(null);
  };
  const refreshPickerCatalog = useCallback(async () => {
    setPreview(null);
    await onRefreshCatalog();
  }, [onRefreshCatalog]);
  const issues = configurationIssues(formik.values);

  useEffect(() => onDirtyChange?.(formik.dirty), [formik.dirty, onDirtyChange]);

  const save = async () => {
    if (savingRef.current || calculatingRef.current) return;
    const errors = await formik.validateForm();
    if (
      Object.keys(errors).length > 0 ||
      issues.length > 0 ||
      readOnly ||
      !previewCurrent ||
      !preview
    ) {
      formik.setTouched({ name: true, defaultPfRuleId: true });
      return;
    }
    if (savingRef.current || calculatingRef.current) return;
    savingRef.current = true;
    setServerError('');
    operationKeyRef.current ||= operationKey();
    const body = {
      previewToken: preview.result.previewToken,
      statutoryProfile: previewInput.statutoryProfile,
      sampleMonthlyAmount: sampleAmount,
      sampleEffectiveMonth: previewInput.effectiveMonth,
      name: formik.values.name.trim(),
      description: formik.values.description.trim() || null,
      defaultSalaryBasis: formik.values.defaultSalaryBasis,
      defaultPfApplicable: previewInput.pfApplicable,
      defaultPfRuleId: previewInput.pfRuleId,
      defaultEsiManagementMode: formik.values.defaultEsiManagementMode,
      defaultEsiPolicyId: formik.values.defaultEsiPolicyId || null,
      defaultEsiExternalReason: formik.values.defaultEsiExternalReason.trim() || null,
      rules: normalizeRuleOrder(formik.values.rules),
      idempotencyKey: operationKeyRef.current,
      expectedActiveVersionId: template?.activeVersion ? template.editableVersion.id : null,
      concurrencyStamp: template?.concurrencyStamp || null,
    };
    try {
      const result = isCreate
        ? await createTemplate(body).unwrap()
        : await updateTemplate({ templateId: templateId!, body }).unwrap();
      operationKeyRef.current = '';
      onDirtyChange?.(false);
      formik.resetForm({
        values: {
          name: result.name,
          description: result.description || '',
          defaultSalaryBasis: result.editableVersion.defaultSalaryBasis,
          defaultPfRuleId: result.editableVersion.defaultPfRuleId || '',
          defaultEsiManagementMode:
            result.editableVersion.defaultEsiManagementMode || 'IN_PLATFORM',
          defaultEsiPolicyId: result.editableVersion.defaultEsiPolicyId || '',
          defaultEsiExternalReason: result.editableVersion.defaultEsiExternalReason || '',
          rules: result.editableVersion.rules,
        },
      });
      shikshaMitraToast.success({
        toasterId,
        message: isCreate
          ? 'Salary template is active for new salary setups.'
          : `Version ${result.activeVersion} is active for new salary setups. Existing staff are unchanged.`,
      });
      onSaved();
    } catch (error) {
      const status =
        error && typeof error === 'object' && 'status' in error ? error.status : undefined;
      const parsed = parseApiProblemDetail(error);
      const duplicateName = parsed.errorCode === 'HR:Payroll:SalaryTemplateNameExists';
      if (!duplicateName && (status === 400 || status === 409)) setPreview(null);
      const conflict =
        !isCreate &&
        (parsed.errorCode === 'HR:Payroll:SalaryTemplateSaveConflict' ||
          (!parsed.errorCode && status === 409));
      setServerError(
        conflict
          ? 'Another administrator changed this template. Reload the latest version, review your edits, and save again.'
          : parsed.detail
      );
      if (duplicateName) setPendingFocus('salary-basic-information');
    } finally {
      savingRef.current = false;
    }
  };

  const validateConfiguration = async () => {
    const errors = await formik.validateForm();
    const currentIssues = configurationIssues(formik.values);
    setShowIssues(true);
    await formik.setTouched(setNestedObjectValues(errors, true), false);
    const invalidRules = formik.values.rules.filter((_, index) => getIn(errors, `rules[${index}]`));
    const basicCandidate = formik.values.rules.some((rule) => rule.semanticType === 'BASIC')
      ? undefined
      : formik.values.rules.find((rule) => rule.lineKind === 'EARNING');
    if (basicCandidate) {
      setExpanded((current) => new Set(current).add(basicCandidate.componentId));
    }
    if (invalidRules.length) {
      setExpanded(
        (current) => new Set([...current, ...invalidRules.map((rule) => rule.componentId)])
      );
    }
    const target =
      errors.name || errors.description
        ? 'salary-basic-information'
        : errors.defaultPfRuleId || errors.defaultEsiPolicyId || errors.defaultEsiExternalReason
          ? 'salary-statutory-defaults'
          : invalidRules.length
            ? `salary-rule-${invalidRules[0].componentId}`
            : basicCandidate
              ? `salary-rule-purpose-${basicCandidate.componentId}`
              : currentIssues.length
                ? currentIssues[0].includes('PF')
                  ? 'salary-statutory-defaults'
                  : 'salary-earnings'
                : null;
    if (target) setPendingFocus(target);
    return Object.keys(errors).length === 0 && currentIssues.length === 0;
  };

  const runSample = async () => {
    if (calculatingRef.current || savingRef.current || template?.status === 'ARCHIVED') return;
    calculatingRef.current = true;
    try {
      if (!readOnly && !(await validateConfiguration())) return;
      if (
        !Number.isFinite(sampleAmount) ||
        sampleAmount <= 0 ||
        sampleAmount > 100000000 ||
        !/^\d{4}-(0[1-9]|1[0-2])$/.test(effectiveMonth)
      ) {
        setPreviewFields([]);
        setPreviewRecovery(null);
        setPreviewError('Enter a sample amount greater than zero and a valid effective month.');
        setPendingFocus('salary-sample-calculation');
        return;
      }
      if (!jurisdictionCode) {
        setPreviewFields(['statutoryProfile']);
        setPreviewRecovery(null);
        setPreviewError('Choose the professional tax state or union territory for this preview.');
        setPendingFocus('salary-preview-state');
        return;
      }
      await calculateSample();
    } finally {
      calculatingRef.current = false;
    }
  };

  const calculateSample = async () => {
    clearPreview();
    const sequence = requestSequence.current;
    const signature = inputSignature;
    setServerError('');
    let releaseInlineRecovery = () => {};
    try {
      const request = calculate(previewInput);
      releaseInlineRecovery = claimInlineSalaryPreviewRecovery(request.requestId);
      const result = await request.unwrap();
      if (sequence === requestSequence.current && signature === latestSignature.current) {
        setPreviewFields([]);
        setPreview({ signature, result });
        setHasPreviewed(true);
        setPendingFocus('salary-preview-results');
      }
    } catch (error) {
      if (sequence === requestSequence.current && signature === latestSignature.current) {
        const parsed = parseApiProblemDetail(error);
        const failure = normalizeHrFailure(error);
        setPreviewError(parsed.detail);
        setPreviewRecovery(failure.kind === 'salaryPreview' ? failure : null);
        setPreviewFields(salaryPreviewError(parsed.errorCode)?.fields ?? []);
      }
    } finally {
      releaseInlineRecovery();
    }
  };

  const busy = createState.isLoading || updateState.isLoading || formik.isSubmitting;
  const requirements = configurationFeedback(formik.values);
  const valid = requirements.length === 0;
  useHrSetupEditorState({
    dirty: formik.dirty,
    busy,
    save: formik.submitForm,
    disabled: !valid || !previewCurrent || calculationState.isLoading,
  });
  useEffect(() => onBusyChange(busy), [busy, onBusyChange]);
  useEffect(() => {
    if (!pendingFocus) return undefined;
    const frame = requestAnimationFrame(() => {
      const region = document.getElementById(pendingFocus);
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const target =
        region?.querySelector<HTMLElement>('[aria-invalid="true"]:not([type="hidden"])') ||
        region?.querySelector<HTMLElement>('[role="spinbutton"]') ||
        (active && region?.contains(active) && !active.matches(':disabled') ? active : null) ||
        region?.querySelector<HTMLElement>(
          'input:not([type="hidden"]):not([disabled]), [role="combobox"]:not([aria-disabled="true"])'
        ) ||
        region?.querySelector<HTMLElement>('button:not([disabled])') ||
        region;
      target?.focus({ preventScroll: true });
      const list = target?.closest<HTMLElement>('[data-salary-rule-scroll]');
      if (target && list && list.scrollHeight > list.clientHeight) {
        const offset = target.getBoundingClientRect().top - list.getBoundingClientRect().top;
        list.scrollTo({ top: list.scrollTop + offset - list.clientHeight / 2 });
      }
      const content = contentRef.current;
      if (target && content) {
        const offset = target.getBoundingClientRect().top - content.getBoundingClientRect().top;
        const inset = pendingFocus === 'salary-preview-results' ? 16 : content.clientHeight / 2;
        content.scrollTo({ top: content.scrollTop + offset - inset });
      }
      setPendingFocus(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [pendingFocus]);
  const previewStatus = readOnly
    ? 'Read only. Existing salary setups remain unchanged.'
    : busy
      ? 'Saving template…'
      : calculationState.isLoading
        ? 'Preparing preview…'
        : !valid
          ? `${requirements[0]}${requirements.length > 1 ? ` ${requirements.length - 1} more ${requirements.length === 2 ? 'requirement' : 'requirements'}. Review configuration to continue.` : ''}`
          : previewCurrent
            ? 'Preview ready'
            : hasPreviewed
              ? 'Refresh the salary preview before saving.'
              : previewError
                ? 'Preview needs attention.'
                : 'Configuration ready. Preview salary before creating or saving the template.';
  return {
    embedded,
    openTask,
    template,
    formik,
    templateId,
    esiPolicies,
    esiPoliciesError,
    refetchEsiPolicies,
    versionData,
    expanded,
    setExpanded,
    setPendingFocus,
    contentRef,
    showIssues,
    calculationState,
    addKind,
    setAddKind,
    serverError,
    jurisdictionCode,
    setJurisdictionCode,
    sampleAmount,
    setSampleAmount,
    effectiveMonth,
    setEffectiveMonth,
    preview,
    setPreview,
    previewError,
    previewRecovery,
    reviewingEsiTreatment,
    setReviewingEsiTreatment,
    canReviewEsiTreatment,
    previewFields,
    hasPreviewed,
    reviewAfterEsiChange,
    previewCurrent,
    componentNames,
    availableComponents,
    canCreateComponent,
    allComponentsAdded,
    closeComponentPicker,
    refreshPickerCatalog,
    issues,
    validateConfiguration,
    runSample,
    busy,
    valid,
    previewStatus,
  };
}

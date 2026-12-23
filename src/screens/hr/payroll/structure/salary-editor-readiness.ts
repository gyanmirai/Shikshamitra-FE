import type { EsiManagementMode } from 'src/redux/hr/esi-policy-api';
import type { SalaryTemplateCalculation } from 'src/redux/hr/salary-template-api';

import { contractLabel } from './salary-structure-builder-utils';
import { professionalTaxStates } from '../professional-tax-state';

export type OnboardingSalaryIssue = { key: string; message: string; selector?: string };

type SalaryEditorState = {
  templateLookupReady: boolean;
  hasVersion: boolean;
  templateChangeRequired: boolean;
  jurisdictionCode: string;
  monthlyAmount: number;
  effectiveMonth: string;
  reasonInvalid: boolean;
  calculation: SalaryTemplateCalculation | null;
  calculationCurrent: boolean;
  hasPreview: boolean;
  saved: boolean;
  canManage: boolean;
  busy: boolean;
  historyBlocked: boolean;
  pfChoiceMissing: boolean;
  pfChoiceUndeclared: boolean;
  pfConfigurationInvalid: boolean;
  pfManagementPending: boolean;
  pfRulesFailed: boolean;
  pfRuleMissing: boolean;
  esiInvalid: boolean;
  esiMode: EsiManagementMode;
};

function isStatutoryBlocked(calculation: SalaryTemplateCalculation | null) {
  return calculation
    ? calculation.pfEligibility?.canSave === false ||
        !calculation.employeeStateInsurance.canCalculate ||
        calculation.employeeStateInsurance.issueCodes.some(
          (code) =>
            ![
              'ESI_RATE_OVERRIDE',
              'ESI_APPLY_DISABLED',
              'ESI_NUMBER_MISSING',
              'ESI_REGISTRATION_PENDING',
              'ESI_BASIS_RECONCILIATION_DIFFERENCE',
              'ESI_STATUTORY_ASSESSMENT_UNAVAILABLE',
            ].includes(code) &&
            (code !== 'ESI_INSURANCE_NUMBER_REQUIRED' ||
              !calculation.employeeStateInsurance.registrationPending)
        )
    : false;
}

export function getSalaryReadiness(state: SalaryEditorState) {
  const {
    calculation,
    monthlyAmount,
    effectiveMonth,
    reasonInvalid,
    templateLookupReady,
    hasVersion,
    templateChangeRequired,
    pfChoiceMissing,
    pfConfigurationInvalid,
    esiInvalid,
    calculationCurrent,
    canManage,
    busy,
    historyBlocked,
    saved,
    pfRuleMissing,
  } = state;
  const statutoryBlocked = isStatutoryBlocked(calculation);
  const amountPrecisionError =
    monthlyAmount > 0 &&
    monthlyAmount <= 100000000 &&
    Number(monthlyAmount.toFixed(2)) !== monthlyAmount
      ? 'Use up to two decimal places for the monthly amount.'
      : '';
  const amountInvalid =
    !Number.isFinite(monthlyAmount) || monthlyAmount <= 0 || Boolean(amountPrecisionError);
  const targetBlocked = Boolean(
    calculation &&
    !calculation.targetResult.isExact &&
    !calculation.targetResult.isExplainedByEnrollment
  );
  const amountTooHigh = monthlyAmount > 100000000;
  const monthValid = /^\d{4}-(0[1-9]|1[0-2])$/.test(effectiveMonth);
  const templateReady = templateLookupReady && hasVersion && !templateChangeRequired;
  const stateValid = Object.hasOwn(professionalTaxStates, state.jurisdictionCode);
  const salaryDetailsReady =
    stateValid && templateReady && !amountInvalid && !amountTooHigh && monthValid;
  const statutoryIncomplete =
    pfRuleMissing || pfChoiceMissing || pfConfigurationInvalid || esiInvalid;
  const reviewStatutory = statutoryIncomplete || statutoryBlocked;
  const needsPreview =
    salaryDetailsReady && !calculationCurrent && !reviewStatutory && !historyBlocked;
  const editable = canManage && !busy;
  const canPreview = editable && salaryDetailsReady && !statutoryIncomplete;
  const previewReady =
    salaryDetailsReady && calculationCurrent && !reviewStatutory && !targetBlocked;
  const canSave = editable && previewReady && !saved && !historyBlocked;
  const canReviewSave =
    editable &&
    templateLookupReady &&
    !historyBlocked &&
    !(saved && calculationCurrent) &&
    (!calculationCurrent || reasonInvalid || reviewStatutory || targetBlocked);
  const canFinalize = editable && previewReady && !reasonInvalid;
  return {
    stateValid,
    amountPrecisionError,
    amountInvalid,
    amountTooHigh,
    previewReady,
    monthValid,
    statutoryBlocked,
    targetBlocked,
    reviewStatutory,
    salaryDetailsReady,
    needsPreview,
    canReviewSave,
    canPreview,
    canSave,
    canFinalize,
  };
}

export type SalaryReadiness = ReturnType<typeof getSalaryReadiness>;

type TemplateStatus = {
  templatesLoading: boolean;
  templatesUnavailable: boolean;
  templatesEmpty: boolean;
  operationError: string;
};

type AddIssue = (key: string, message: string, selector?: string) => void;

function collectSalaryDetailIssues(
  { hasVersion, templateChangeRequired }: SalaryEditorState,
  readiness: SalaryReadiness,
  { templatesLoading, templatesUnavailable, templatesEmpty }: TemplateStatus,
  issue: AddIssue
) {
  const { amountInvalid, amountTooHigh, monthValid } = readiness;
  if (templatesLoading) issue('templates-loading', 'Wait for salary templates to finish loading.');
  else if (templatesUnavailable)
    issue('templates-error', 'Salary templates could not be loaded. Retry salary setup.');
  else if (templatesEmpty)
    issue(
      'templates-empty',
      'No active salary template is available. Configure a salary template, then refresh setup.'
    );
  else if (!hasVersion)
    issue(
      'template-unavailable',
      'The selected salary template is unavailable. Choose an active template.'
    );
  if (templateChangeRequired)
    issue('template-version', 'Review and accept the salary template version change.');
  if (amountInvalid)
    issue(
      'salary-amount',
      readiness.amountPrecisionError || 'Enter a monthly salary amount greater than zero.',
      '[name="monthlyAmount"]'
    );
  else if (amountTooHigh)
    issue(
      'salary-amount-limit',
      'Monthly salary amount cannot exceed 100,000,000.',
      '[name="monthlyAmount"]'
    );
  if (!readiness.stateValid)
    issue(
      'salary-state',
      'Choose the professional tax state or union territory.',
      '[data-tax-state] [role="combobox"]'
    );
  if (!monthValid) issue('salary-month', 'Choose a valid salary effective month.');
}

function collectStatutoryIssues(
  state: SalaryEditorState,
  { statutoryBlocked }: SalaryReadiness,
  issue: AddIssue
) {
  const {
    pfChoiceUndeclared,
    pfManagementPending,
    pfConfigurationInvalid,
    pfRulesFailed,
    esiInvalid,
    esiMode,
    calculation,
  } = state;
  if (pfChoiceUndeclared)
    issue('pf-choice', 'Choose whether to opt in or opt out of PF.', '[data-salary-statutory]');
  if (pfManagementPending)
    issue('pf-management', 'Wait for school PF settings to load.', '[data-salary-statutory]');
  else if (pfConfigurationInvalid)
    issue(
      'pf-rule',
      pfRulesFailed
        ? 'PF rules could not be loaded. Refresh setup and retry.'
        : 'Choose an available active PF rule for PF enrollment.',
      '[data-salary-statutory]'
    );
  if (esiInvalid)
    issue(
      'esi-policy',
      esiMode === 'IN_PLATFORM'
        ? 'Choose an effective ESIC policy for the salary month. This is required for in-platform assessment even when ESIC is off. Refresh setup if policies changed.'
        : 'Enter the external ESIC management reason.',
      '[data-salary-statutory]'
    );
  if (calculation?.pfEligibility?.canSave === false)
    issue(
      'pf-eligibility',
      `Resolve PF enrollment: ${contractLabel(calculation.pfEligibility.issueCode || calculation.pfEligibility.status)}. Review school PF settings and the enrollment declaration.`,
      '[data-salary-statutory]'
    );
  if (statutoryBlocked && calculation?.pfEligibility?.canSave !== false)
    issue(
      'esi-calculation',
      'The salary preview has unresolved ESIC requirements. Review the statutory calculation messages.',
      '[data-salary-statutory]'
    );
}

export function getOnboardingSalaryIssues(
  state: SalaryEditorState,
  readiness: SalaryReadiness,
  status: TemplateStatus
) {
  const { reasonInvalid, calculationCurrent, pfChoiceMissing, hasPreview } = state;
  const { targetBlocked } = readiness;
  const { operationError } = status;
  const onboardingIssues: OnboardingSalaryIssue[] = [];
  const issue = (key: string, message: string, selector = '[data-salary-details]') =>
    onboardingIssues.push({ key, message, selector });
  collectSalaryDetailIssues(state, readiness, status, issue);
  collectStatutoryIssues(state, readiness, issue);
  if (targetBlocked)
    issue(
      'salary-target',
      'Resolve the difference between the requested salary amount and its calculation.',
      '[data-salary-preview]'
    );
  if (reasonInvalid)
    issue(
      'salary-reason',
      'Add a reason for the staff-specific salary customization.',
      '[name="customizationReason"]'
    );
  if (operationError) issue('salary-error', operationError, '[data-onboarding-salary]');
  if (!calculationCurrent && !onboardingIssues.length && !pfChoiceMissing)
    issue(
      'salary-preview',
      hasPreview
        ? 'Salary or statutory settings changed. Refresh the salary preview.'
        : 'Preview salary after completing salary and statutory details.',
      '[data-salary-preview-button]'
    );
  return onboardingIssues;
}

type OperationStatus = {
  savedMessage?: string;
  operation: 'calculate' | 'save' | null;
  activating: boolean;
  pfManagementError: boolean;
  esiPoliciesError: boolean;
  esiPoliciesFetching: boolean;
};

function salaryDetailStatus(
  { historyBlocked, hasVersion, templateChangeRequired }: SalaryEditorState,
  readiness: SalaryReadiness
) {
  const { amountInvalid, amountTooHigh, monthValid } = readiness;
  if (historyBlocked) return 'Review salary history before saving';
  if (!hasVersion) return 'Choose a salary template';
  if (templateChangeRequired) return 'Review the template version change';
  if (amountInvalid) return readiness.amountPrecisionError || 'Enter an amount greater than zero';
  if (amountTooHigh) return 'Monthly amount must not exceed 100,000,000';
  if (!readiness.stateValid) return 'Choose the professional tax state or union territory';
  if (!monthValid) return 'Choose an effective month';
  return null;
}

function statutoryStatus(
  state: SalaryEditorState,
  { statutoryBlocked }: SalaryReadiness,
  { pfManagementError, esiPoliciesError, esiPoliciesFetching }: OperationStatus
) {
  const {
    pfManagementPending,
    pfRulesFailed,
    pfChoiceMissing,
    pfChoiceUndeclared,
    pfConfigurationInvalid,
    esiMode,
    esiInvalid,
    calculation,
  } = state;
  if (pfManagementError) return 'School PF settings could not be loaded';
  if (pfManagementPending) return 'Waiting for school PF settings';
  if (pfRulesFailed) return 'PF rules could not be loaded';
  if (pfChoiceMissing)
    return pfChoiceUndeclared
      ? 'Choose whether to opt in or opt out of PF'
      : 'Review statutory details before previewing';
  if (pfConfigurationInvalid) return 'Choose a PF rule';
  if (esiMode === 'IN_PLATFORM' && esiPoliciesError) return 'ESIC policies could not be loaded';
  if (esiMode === 'IN_PLATFORM' && esiPoliciesFetching) return 'Waiting for ESIC policies';
  if (esiInvalid)
    return esiMode === 'IN_PLATFORM'
      ? 'Choose an ESIC policy'
      : 'Enter the external ESIC management reason';
  if (statutoryBlocked)
    return calculation?.pfEligibility?.canSave === false
      ? 'Resolve PF enrollment before saving'
      : 'Resolve ESIC details before saving';
  return null;
}

export function getSalaryFooterStatus(
  state: SalaryEditorState,
  readiness: SalaryReadiness,
  status: OperationStatus
) {
  const { busy, canManage, saved, calculationCurrent, reasonInvalid, hasPreview } = state;
  const { operation, savedMessage, activating } = status;
  if (busy) {
    if (activating) return 'Activating staff…';
    if (operation === 'save') return 'Saving salary…';
    return operation === 'calculate' ? 'Preparing preview…' : 'Refreshing salary…';
  }
  if (!canManage) return 'View-only salary';
  const issue = salaryDetailStatus(state, readiness) ?? statutoryStatus(state, readiness, status);
  if (issue) return issue;
  if (readiness.targetBlocked) return 'Resolve the salary amount difference before saving';
  if (saved && calculationCurrent) return savedMessage ?? 'Saved';
  if (calculationCurrent)
    return reasonInvalid ? 'Add a customization reason before saving' : 'Preview ready';
  return hasPreview ? 'Preview needs refresh' : 'Preview required';
}

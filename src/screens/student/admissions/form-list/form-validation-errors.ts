import {
  parseApiProblemDetail,
  isApiProblemCodeMessage,
  isGenericApiProblemMessage,
} from 'src/utils/api-problem-details';

import { inquiryFormConfigurationMessages } from '../admission-inquiry-field-bindings';
import {
  addressOrderMessage,
  addressMissingMessage,
  addressDependencyErrorCodes,
} from '../form-dialog/form-address-dependencies';

const VERSION_UNCHANGED = 'Admissions.FormVersionUnchanged';
export const FORM_RESTORE_INVALID_DEFINITION = 'Admissions.FormRestoreInvalidDefinition';
const VERSION_UNCHANGED_MESSAGE =
  'This draft is the same as the published form. Make and save a change before publishing.';

export class UnchangedAdmissionFormError extends Error {}

export function getUnchangedVersionMessage(errors: string[]) {
  return errors.some((issue) => issue === VERSION_UNCHANGED || issue.startsWith(`${VERSION_UNCHANGED}:`))
    ? VERSION_UNCHANGED_MESSAGE
    : null;
}

export function getUnchangedVersionPublishError(error: unknown) {
  if (error instanceof UnchangedAdmissionFormError) return error;
  return parseApiProblemDetail(error).errorCode === VERSION_UNCHANGED
    ? new UnchangedAdmissionFormError(VERSION_UNCHANGED_MESSAGE)
    : null;
}

export function getInvalidFormDefinitionIssues(error: unknown) {
  const problem = error as { data?: { errorCode?: string; data?: { Errors?: unknown } } } | null;
  if (problem?.data?.errorCode !== 'Admissions.FormInvalidDefinition') return null;
  const issues = problem.data.data?.Errors;
  return typeof issues === 'string' ? issues.split(';').map((issue) => issue.trim()).filter(Boolean) : [];
}

const VALIDATION_MESSAGES: Record<string, string> = {
  'Admissions.FormNoSections': 'Add at least one section.',
  'Admissions.FormDuplicateSectionCode': 'Each section needs a unique code.',
  'Admissions.FormInvalidSectionCode': 'Use a valid code for every section.',
  'Admissions.FormStepperRequiresTwoSteps':
    'Add a second step or change the form layout to Single page before publishing.',
  'Admissions.FormInvalidStepCode': 'Use a valid code for every step.',
  'Admissions.FormDuplicateStepCode': 'Each step needs a unique code.',
  'Admissions.FormNoFields': 'Add at least one field.',
  'Admissions.FormDuplicateFieldCode': 'Each field needs a unique code.',
  'Admissions.FormInvalidFieldCode': 'Use a valid code for every field.',
  'Admissions.FormDependencyCycle':
    'Conditional field rules cannot depend on each other in a loop.',
};

const FIELD_MESSAGES: Record<string, string> = {
  UnsupportedRuntimeField: 'is not available for applicant use yet',
  'Admissions.FormInvalidFieldType': 'uses an unsupported field type',
  'Admissions.FormInvalidSystemBinding': 'has an invalid student-field connection',
  'Admissions.FormInvalidRuleReference': 'refers to a missing field or one that cannot collect an answer',
  InvalidRuleJson: 'has an invalid rule. Review its conditions',
  InvalidRuleOperator: 'has an invalid rule. Review its condition operator',
  InvalidRuleValue: 'has a rule without a valid answer to match',
  'Admissions.FormInvalidOptions': 'needs valid choices',
  'Admissions.FormInvalidBinding': 'needs a valid data connection',
  'Admissions.FormDuplicateSystemBinding': 'duplicates a student field already in the form',
  'Admissions.FormInvalidValidationRule': 'has an invalid validation rule',
};

export function formatAdmissionFormValidationError(error: string, ownerLabel?: string) {
  const unchangedVersionMessage = getUnchangedVersionMessage([error]);
  if (unchangedVersionMessage) return unchangedVersionMessage;
  if (Object.values(inquiryFormConfigurationMessages).some((message) => message === error))
    return error;
  const [code, owner] = error.split(':', 2);
  if (code === addressDependencyErrorCodes.state) return addressMissingMessage('state', ownerLabel || 'State');
  if (code === addressDependencyErrorCodes.city) return addressMissingMessage('city', ownerLabel || 'City');
  if (code === addressDependencyErrorCodes.order) return ownerLabel
    ? `${addressOrderMessage} Check the position of ${ownerLabel}.`
    : addressOrderMessage;
  if (owner && FIELD_MESSAGES[code]) {
    const fieldLabel = ownerLabel || (owner === 'APPLICANT_GENDER' ? 'Student gender' : owner);
    return `${fieldLabel} ${FIELD_MESSAGES[code]}.`;
  }
  return VALIDATION_MESSAGES[error] ?? 'Review the form settings before publishing.';
}

export function formatAdmissionFormValidationErrors(errors: string[]) {
  return summarizeAdmissionFormIssues(errors.map((error) => formatAdmissionFormValidationError(error)));
}

export function summarizeAdmissionFormIssues(issues: string[]) {
  const messages = [...new Set(issues)];
  const visible = messages.slice(0, 3);
  return `${visible.join(' ')}${messages.length > visible.length ? ` ${messages.length - visible.length} more issue(s) need review.` : ''}`;
}

type RestoreErrorData = { Errors?: unknown };
type ProblemBody = { data?: RestoreErrorData; error?: { data?: RestoreErrorData } };

export function admissionFormActionErrorMessage(
  failure: unknown,
  fallback: string,
  problem = parseApiProblemDetail(failure)
) {
  if (problem.errorCode === FORM_RESTORE_INVALID_DEFINITION) {
    const response = failure as (ProblemBody & {
      data?: ProblemBody & RestoreErrorData;
      response?: { data?: ProblemBody };
    }) | null;
    const body = response?.response?.data ?? response?.data ?? response;
    const errors = body?.data?.Errors ?? body?.error?.data?.Errors ?? response?.data?.Errors;
    const issues = (typeof errors === 'string' ? errors.split(';') : [])
      .map((issue) => issue.trim())
      .filter(Boolean)
      .map((issue) =>
        formatAdmissionFormValidationError(
          issue,
          issue.endsWith(':APPLICANT_GENDER') ? 'Student gender' : undefined
        )
      );
    return [
      'This form cannot be restored.',
      summarizeAdmissionFormIssues(issues),
      'Create a new form with these issues corrected, then publish it.',
    ]
      .filter(Boolean)
      .join(' ');
  }

  return !problem.detail ||
    problem.detail === problem.errorCode ||
    isGenericApiProblemMessage(problem.detail) ||
    isApiProblemCodeMessage(problem.detail) ||
    /^(?:bad request|validation failed|request failed|conflict|resource not found)\.?$/i.test(problem.detail)
    ? fallback
    : problem.detail;
}

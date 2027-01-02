import { salaryPreviewError } from './salary-preview-error';
import { prorationPolicyErrorMessage } from './proration-policy-error';
import { concessionRequestErrorMessage } from './concession-request-error';
import {
  duplicateDivisionCode,
  duplicateDivisionMessage,
  isDuplicateDivisionError,
} from './duplicate-division-error';
import {
  formatPermissionDenied,
  isGenericPermissionMessage,
  normalizePermissionDeniedError,
} from './permission-denied';

export interface ParsedApiProblemDetail {
  detail: string;
  errorCode?: string;
}

export const payrollComponentNameCodes = {
  earning: 'ShikshaMitra:EarningComponentNameAlreadyExists',
  deduction: 'ShikshaMitra:DeductionComponentNameAlreadyExists',
} as const;

const KNOWN_ERROR_MESSAGES: Record<string, string> = {
  [payrollComponentNameCodes.earning]: 'An earning already uses this name. Enter a different earning name.',
  [payrollComponentNameCodes.deduction]: 'A deduction already uses this name. Enter a different deduction name.',
  'TR:Route:020001': 'A route already uses this code. Enter a different route code.',
  'TR:Stop:010001': 'A stop already uses this name. Choose the existing stop or enter a different name.',
  'Admissions.InquiryDuplicateStudent':
    'An inquiry for this student already exists in this admission cycle. Review the student name and date of birth or open the existing inquiry. A shared parent mobile is allowed for a different child; use Confirm Siblings to link their family.',
  'HR:Payroll:SalaryTemplateNameExists':
    'A salary template already uses this name. Enter a different template name.',
  'HR:Payroll:SalaryTemplatePreviewRequired':
    'Calculate a fresh sample for these rules before saving.',
  'HR:Payroll:SalaryTemplatePreviewExpired':
    'The sample preview expired. Calculate again before saving.',
  'HR:Payroll:SalaryTemplatePreviewChanged':
    'Payroll configuration changed the sample result. Calculate again before saving.',
  'UserScope:InvalidHierarchy':
    'The academic permission selection contains items from different branches. Reload the hierarchy and select the board, medium, stage, class, and division from the same branch.',
  'UserScope:UsersNotFound':
    'One or more selected user accounts could not be found in this school. Refresh the staff record and check its linked account.',
  'UserScope:UserNotFound':
    'The selected user account could not be found in this school. Refresh the staff record and check its linked account.',
  'UserScope:InvalidReferences':
    'A selected academic year, board, medium, stage, class, or division is no longer available. Reload the academic hierarchy and select permissions again.',
  'UserScope:AcademicYearNotFound':
    'The selected academic year is no longer available. Select an available academic year and try again.',
  'Finance:AccountsRegisterInvalidPeriod':
    'Select a month or payment date within the academic year.',
  'Finance:AccountsRegisterInvalidFilter':
    'The selected register filters are invalid. Clear filters and retry.',
  'Finance:ManualEntryInvalidFields':
    'Review the transaction name, payer/payee, reference and notes.',
  'Finance:ManualEntryKeyConflict':
    'This submission already exists with different details. Close the form and review the saved entry.',
  'Finance:InvalidCashBank': 'Cash entries cannot include a bank account.',
  'Volo.Abp.Identity:PasswordRequiresNonAlphanumeric': 'Password must include a special character.',
  'Volo.Abp.Identity:PasswordRequiresLower': 'Password must include a lowercase letter.',
  'Volo.Abp.Identity:PasswordRequiresUpper': 'Password must include an uppercase letter.',
  'Volo.Abp.Identity:PasswordRequiresDigit': 'Password must include a digit.',
  'Volo.Abp.Identity:PasswordTooShort': 'Password is too short. Check the password requirements.',
  'Volo.Abp.Identity:PasswordRequiresUniqueChars':
    'Password must include more different characters. Check the password requirements.',
  'Volo.Abp.Identity:PasswordCommonOrCompromised':
    'This password is commonly used. Choose a different, longer password.',
  'Volo.Abp.Identity:PasswordContextual':
    'Avoid predictable words, account details, school names and roles in your password.',
  'Students.Onboarding.RollNumberDuplicate':
    'This roll number is already assigned or reserved in the selected class/division for this academic year. Enter an unused number, or use Automatic if available.',
  'Admissions.CycleCodeAlreadyExists':
    'An admission cycle already uses this code. Choose a different cycle code and try again.',
  'Admissions.Offering.Inactive':
    'This admission offering is inactive. Ask an admission administrator to activate it before starting a new inquiry or registration.',
  'Admissions:ApplicationStageCannotAdvance':
    "This admission step is not available in the application's current status. Refresh the application, complete the required decision or submission first, then try again.",
  'Admissions.WorkflowConcurrencyConflict':
    'This workflow changed after the list was loaded. Refresh the latest version, review it, and try again.',
  'Admissions.FormConcurrencyConflict':
    'This form has changed since it was opened. Close and reopen it to review the latest version before trying again.',
  'Admissions.Application.EnrollmentDivisionFull':
    'The selected division has no seats available. Choose another division or assign one later.',
  'Admissions.Application.EnrollmentDivisionInvalid':
    'The selected division is not available for this class. Refresh the enrollment options and try again.',
  'Admissions.Application.EnrollmentDuplicate':
    'This student is already enrolled for the selected academic year.',
  'Admissions.Application.EnrollmentNotReady':
    'The application must have an accepted offer before enrollment can be completed.',
  'Admissions.Application.EnrollmentDataMissing':
    'Required applicant or guardian information is missing. Complete the application data before enrolling.',
  'Admissions.Application.OfferExpiryInvalid':
    'The admission offer has expired or the expiry time is invalid.',
  'Admissions.Application.DecisionReasonRequired': 'A reason is required for this decision.',
  'Admissions.Application.DecisionInvalidState':
    'This application has changed and no longer allows that action. Refresh the application and try again.',
  'Finance:ConcessionPolicy:010001': 'The concession policy could not be found.',
  'Finance:ConcessionPolicy:010005':
    'A concession policy with this name already exists for the academic year.',
  'Finance:ConcessionPolicy:010006':
    'A concession policy with this code already exists for the academic year.',
  'Finance:ConcessionPolicy:010007': 'This concession policy status transition is not allowed.',
  'Finance:ConcessionPolicy:010008': 'Archived concession policies cannot be edited.',
  'Finance:ConcessionPolicy:010009': 'The academic year cannot be changed after creation.',
  'Finance:ConcessionPolicy:010010': 'Only an Active concession policy can be attached or used.',
  'Finance:ConcessionPolicy:010011': 'No concession policy is attached to this fee structure.',
  'Finance:ConcessionPolicy:010012':
    'The selected concession policy version is no longer available.',
  'Finance:ConcessionPolicy:010013': 'Select at least one eligible fee head.',
  'Finance:ConcessionPolicy:010014': 'The concession calculation configuration is invalid.',
  'Finance:ConcessionPolicy:010015': 'The requested concession exceeds the policy limit.',
  'Finance:ConcessionPolicy:010016': 'The entered concession value is not allowed by this policy.',
  'Finance:ConcessionPolicy:010017':
    'The concession policy and fee structure must use the same academic year.',
  'Finance:ConcessionPolicy:010018':
    'This concession policy is attached and cannot be moved to Draft or archived.',
  'Finance:ConcessionPolicy:010019': 'Refresh the concession policy before saving it.',
  'Finance:ConcessionPolicy:010020':
    'This concession policy changed in another session. Refresh and try again.',
  'Finance:ConcessionPolicy:010021':
    'Enter a change reason before updating an Active concession policy.',
  'Finance:ConcessionPolicy:010022': 'Only an Active concession policy can be the default.',
  'Finance:RefundPolicy:010028': 'Only an Active refund policy can be the default.',
  'Finance:FeeAdjustment:SelectedInstallmentsChanged':
    'A selected installment or its pending balance has changed. Edit the request to use the current installments and balances before approving.',
  'Finance:FeeRefund:010010':
    "No refund policy is assigned to this student's fee structure. Assign a refund policy before creating a refund request.",
  'Finance:FeeRefund:010002': 'No refundable paid balance remains for the selected fee lines.',
  'Finance:FeeRefund:010004':
    'A refund has already been requested for this payment. Review the existing refund request.',
  'Finance:FeeRefund:010011':
    'The assigned refund policy is unavailable. Ask an administrator to review the fee assignment.',
  'Finance:FeeRefund:010012': 'The selected fee head is not refundable under the assigned policy.',
  'Finance:FeeRefund:010025': 'This payment is not settled yet, so it cannot be refunded.',
  'Finance:ProrationPolicy:010025': 'Only an Active proration policy can be the default.',
  'Finance:PaymentTerm:000023':
    'A payment term with this name or generated code already exists. Use a different payment term name.',
  'Finance:ConcessionPolicy:010027': 'Enter a percentage with no more than two decimal places.',
  'Finance:PaymentTerm:000039':
    'These template options cannot produce a valid schedule for the selected board period. Review the installment count and date rules, then try again.',
  'Finance:Concession:030004': 'Select and review due-fee allocations before approval.',
  'Finance:Concession:010031':
    'Close or reverse the linked refund requests before fully reversing this concession.',
  'Academic:Timetable:020004':
    'This class already has generated timetable assignments. Remove or update those timetable assignments before changing lecture slot timings.',
  'ShikshaMitra.Submission:UseFeedbackToReview':
    'Please save the feedback before marking the homework as Reviewed.',
  'ShikshaMitra.Submission.UseFeedbackToReview':
    'Please save the feedback before marking the homework as Reviewed.',
  'ShikshaMitra.Submission:CannotEvaluateMissingSubmission':
    'Cannot evaluate feedback as the student has not submitted their work yet.',
  'ShikshaMitra.Submission.CannotEvaluateMissingSubmission':
    'Cannot evaluate feedback as the student has not submitted their work yet.',
  'ShikshaMitra.Exam:ScheduleIncomplete':
    'Cannot publish: one or more subjects have incomplete schedule details (date, time, or marks). Open the exam schedule and fill in all required fields.',
  'ShikshaMitra.Exam:DivisionRequired': 'Cannot publish: no divisions are assigned to this exam.',
  'ShikshaMitra.Exam:SubjectRequired': 'Cannot publish: no subjects are added to this exam.',
};

const GENERIC_MESSAGES = new Set([
  'one or more business rules were violated',
  'one or more validation errors occurred',
  'something went wrong',
  'an internal error occurred during your request',
  'an internal error occurred during your request!',
  'business rule violated',
  'validation error',
]);

const PRORATION_HTTP_TITLES = new Set([
  'bad request',
  'conflict',
  'not found',
  'invalid request',
  'request failed',
  'validation failed',
]);

const normalizeMessage = (value: string) => value.trim().toLowerCase().replace(/[.]+$/, '');

export const isGenericApiProblemMessage = (value: string) =>
  GENERIC_MESSAGES.has(normalizeMessage(value)) || isGenericPermissionMessage(value);

export const isApiProblemCodeMessage = (value: string) =>
  /^(?:[A-Za-z][A-Za-z0-9_.-]*:)+[A-Za-z0-9_.-]+$/.test(value.trim());

const addCandidate = (candidates: string[], value: unknown) => {
  if (typeof value === 'string' && value.trim()) {
    candidates.push(value.trim());
  }
};

const addErrorDictionaryCandidates = (candidates: string[], errors: unknown) => {
  if (!errors || typeof errors !== 'object') {
    return;
  }

  Object.values(errors as Record<string, unknown>).forEach((value) => {
    if (Array.isArray(value)) {
      value.forEach((item) => addCandidate(candidates, item));
      return;
    }

    addCandidate(candidates, value);
  });
};

const addValidationErrorCandidates = (candidates: string[], validationErrors: unknown) => {
  if (!Array.isArray(validationErrors)) {
    return;
  }

  validationErrors.forEach((validationError) => {
    if (typeof validationError === 'string') {
      addCandidate(candidates, validationError);
      return;
    }

    if (validationError && typeof validationError === 'object') {
      const record = validationError as Record<string, unknown>;
      addCandidate(candidates, record.message);
      addCandidate(candidates, record.errorMessage);
    }
  });
};

export const UPLOAD_UNAVAILABLE_MESSAGE =
  'File uploads are temporarily unavailable. Try again in a few minutes.';

export function parseApiProblemDetail(error: any): ParsedApiProblemDetail {
  // RTK Query preserves the real HTTP status when the response cannot be parsed as JSON.
  // Its parser exception and raw response body aren't suitable for user-facing feedback.
  if (error?.status === 'PARSING_ERROR') {
    const { originalStatus } = error;
    if (originalStatus === 401) {
      return { detail: 'Your session may have expired. Sign in again and retry.' };
    }
    if (originalStatus === 403) {
      return { detail: formatPermissionDenied() };
    }
    if (originalStatus === 413) {
      return {
        detail: 'The request exceeds the server size limit. Reduce the size and try again.',
      };
    }
    if (originalStatus >= 500) {
      return {
        detail:
          'The server is temporarily unavailable. Refresh and check whether your changes were saved before trying again.',
      };
    }
    return {
      detail:
        'The server returned an unexpected response. Refresh and check whether your changes were saved before trying again.',
    };
  }

  error = normalizePermissionDeniedError(error);
  const isProblemBody =
    error &&
    typeof error === 'object' &&
    ('detail' in error ||
      'title' in error ||
      'errorCode' in error ||
      'code' in error ||
      (error.error && typeof error.error === 'object'));
  const data = error?.response?.data ?? (isProblemBody ? error : (error?.data ?? error)) ?? {};
  const candidates: string[] = [];

  if (typeof error === 'string') addCandidate(candidates, error);
  addCandidate(candidates, data?.data?.Reason);
  addCandidate(candidates, data?.error?.data?.Reason);
  addCandidate(candidates, data?.data?.Message);
  addCandidate(candidates, data?.data?.message);
  addCandidate(candidates, data?.data?.detail);
  addCandidate(candidates, data?.error?.data?.Message);
  addCandidate(candidates, data?.error?.data?.message);
  addCandidate(candidates, data?.error?.data?.detail);
  addCandidate(candidates, data?.error?.details);
  addCandidate(candidates, data?.details);
  addValidationErrorCandidates(candidates, data?.error?.validationErrors);
  addValidationErrorCandidates(candidates, data?.validationErrors);
  addErrorDictionaryCandidates(candidates, data?.errors);
  addCandidate(candidates, data?.detail);
  addCandidate(candidates, data?.message);
  addCandidate(candidates, data?.error?.message);
  addCandidate(candidates, data?.title);
  addCandidate(candidates, error?.error);
  addCandidate(candidates, error?.message);

  const errorCode = data?.errorCode || data?.error?.code || data?.code;
  const businessData = data?.data ?? data?.error?.data;
  const duplicateCategoryMessage =
    errorCode === 'Finance:FeeCategory:010002'
      ? businessData?.Location === 'Archived'
        ? 'Category name already exists in Archived categories. Restore it from the Archived tab or use a different name.'
        : 'Category name already exists in Current categories. Use a different name.'
      : undefined;
  const isDivisionDuplicate = isDuplicateDivisionError(errorCode, businessData);
  const duplicateStandardName = businessData?.name;
  const isLegacyStandardDuplicate =
    errorCode === 'ShikshaMitra.TenantSettings:00001' &&
    typeof businessData?.entityName === 'string' &&
    businessData.entityName.toLowerCase() === 'standard';
  const duplicateStandardMessage =
    errorCode === 'ShikshaMitra.TenantSettings:DuplicateStandardName' || isLegacyStandardDuplicate
      ? typeof duplicateStandardName === 'string' && duplicateStandardName.trim()
        ? `A standard named '${duplicateStandardName.trim()}' already exists in this academic stage.`
        : 'A standard with this name already exists in this academic stage.'
      : undefined;
  const knownMessage =
    typeof errorCode === 'string'
      ? KNOWN_ERROR_MESSAGES[errorCode] ||
        KNOWN_ERROR_MESSAGES[errorCode.replace(/:/g, '.')] ||
        KNOWN_ERROR_MESSAGES[errorCode.replace(/\./g, ':')]
      : undefined;
  const specificCandidate = candidates.find((candidate) => !isGenericApiProblemMessage(candidate));
  const prorationMessage = prorationPolicyErrorMessage(errorCode, businessData);
  const prorationCandidate =
    prorationMessage &&
    candidates.find(
      (candidate) =>
        !isGenericApiProblemMessage(candidate) &&
        !PRORATION_HTTP_TITLES.has(normalizeMessage(candidate))
    );
  const isConcessionError =
    typeof errorCode === 'string' &&
    (errorCode.startsWith('Finance:Concession:') ||
      errorCode.startsWith('Finance:ConcessionPolicy:'));
  const concessionMessage =
    isConcessionError &&
    (candidates.find(
      (candidate) =>
        !isGenericApiProblemMessage(candidate) &&
        candidate !== errorCode &&
        !isApiProblemCodeMessage(candidate) &&
        !PRORATION_HTTP_TITLES.has(normalizeMessage(candidate))
    ) ||
      concessionRequestErrorMessage(errorCode, businessData) ||
      knownMessage);

  const detail =
    (isDivisionDuplicate &&
      duplicateDivisionMessage(
        typeof businessData?.name === 'string' ? businessData.name : undefined
      )) ||
    duplicateStandardMessage ||
    duplicateCategoryMessage ||
    salaryPreviewError(errorCode, businessData)?.message ||
    (prorationMessage && (prorationCandidate || prorationMessage)) ||
    concessionMessage ||
    knownMessage ||
    specificCandidate ||
    candidates[0] ||
    'Something went wrong';

  return {
    detail: String(detail),
    errorCode: isDivisionDuplicate ? duplicateDivisionCode : errorCode,
  };
}

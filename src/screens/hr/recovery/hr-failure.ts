import { containsCredential } from 'src/utils/contains-credential';
import { salaryPreviewError } from 'src/utils/salary-preview-error';

/** User-facing HR recovery contract. Never keep request bodies, files or raw exceptions here. */
export type HrSetup =
  | 'salary'
  | 'templates'
  | 'leave'
  | 'assignments'
  | 'statutory'
  | 'pf'
  | 'components'
  | 'staffPayroll'
  | 'attendance';
export type HrFailure = {
  kind?: 'salaryPreview' | 'unconfirmed';
  title: string;
  message: string;
  guidance: string;
  details?: string;
  previewAction?: 'esiTreatment';
  unclassifiedEarnings?: { componentId: string; name: string }[];
  fields: { name: string; message: string }[];
  setup?: HrSetup;
};

const generic =
  /^(one or more (validation errors occurred|business rules were violated)|validation error|business rule violated|something went wrong|an internal error occurred during your request|internal server error)[.!]?$/i;

const terminalAttendanceImportErrors = new Set([
  'HR:Leave:020206',
  'HR:Leave:020207',
  'HR:Leave:020213',
  'HR:Leave:020218',
]);

export const attendanceImportNeedsNewPreview = (code?: string) =>
  terminalAttendanceImportErrors.has(code ?? '');

export function attendanceSetupMessage(code?: string) {
  switch (code) {
    case 'HR:Attendance:020317':
      return 'Ask another authorized staff member to record your attendance.';
    case 'HR:Attendance:020318':
      return 'Enter a reason for changing your own attendance.';
    case 'HR:WorkShift:030005':
    case 'HR:Leave:HalfDayShiftRequired':
      return 'This employee needs a work shift assigned for the selected date.';
    case 'HR:Attendance:AttendanceTimeZoneUnavailable':
      return 'Verify the school time zone and any time zone saved with this attendance or leave record.';
    case 'HR:Attendance:AttendanceTimeZoneConflict':
      return 'The saved attendance and leave time zones disagree. Review the records before continuing.';
    default:
      return undefined;
  }
}

const staffCreationSetupMessages: Record<string, string> = {
  'HR:Employee:010014':
    'The selected staff role is no longer available. Review the approved staff roles in HR setup.',
  'HR:Employee:010035':
    'The selected role cannot be assigned to staff. Review the staff role audience in HR setup.',
  'HR:Employee:010036':
    'The selected role is not available for this staff group. Review the staff roles in HR setup.',
  'HR:Employee:010038':
    'The selected role is not approved for staff onboarding. Review the staff roles in HR setup.',
  'HR:WorkShift:030001':
    'Select an active work shift for this school. Review the staff shifts in HR setup.',
};

export function staffCreationSetupMessage(code?: string) {
  return code && Object.hasOwn(staffCreationSetupMessages, code)
    ? staffCreationSetupMessages[code]
    : undefined;
}

// Exception details, permission identifiers and infrastructure diagnostics are never recovery copy.
export function safeHrText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  if (
    !text ||
    text.length > 700 ||
    generic.test(text) ||
    containsCredential(text) ||
    /(?:stack\s*trace|\bat\s+[\w.]+\([^)]*\)|(?:System|Microsoft|Npgsql|SqlClient|ShikshaMitra)\.[A-Z]\w*|exception\b|sqlstate|connection\s*string|[A-Z]:\\|\/home\/|https?:\/\/)/i.test(
      text
    )
  )
    return undefined;
  return text;
}

const known: Record<string, { message: string; setup?: HrSetup }> = {
  'HR:Payroll:StatutoryProfileEmployeeRequired': {
    message:
      'Salary preview needs either a complete onboarding PF/ESIC draft or an existing staff record. Review the PF/ESIC choices and preview again. If this continues, ask your administrator to check salary-preview setup.',
  },
  'HR:Payroll:StatutoryProfileInvalid': {
    message:
      'Review the PF/ESIC details and enter a reason for each scheme turned off, then preview again.',
  },
  'HR:Payroll:SalaryTemplateSampleBlocked': {
    message:
      'ESIC setup blocks this salary preview. Review statutory settings, then preview again.',
    setup: 'statutory',
  },
  'HR:Payroll:PfEnrollmentBlocked': {
    message:
      'PF enrollment prevents salary saving. Review previous PF membership, the enrollment decision and any required consent reference.',
    setup: 'pf',
  },
  'HR:Payroll:CompensationStatutoryCalculationBlocked': {
    message:
      'ESIC setup prevents salary saving. Review the ESIC policy, registration details and the issues shown in the salary preview.',
    setup: 'statutory',
  },
  'HR:Payroll:CompensationTargetNotExact': {
    message:
      'The salary breakdown does not match the requested amount. Review the amount, basis and template before previewing again.',
    setup: 'templates',
  },
  'HR:Employee:010201': {
    message:
      'Staff salary or statutory setup is not ready for activation. Review the activation blockers in salary setup.',
    setup: 'salary',
  },
  'HR:Employee:010202': {
    message: 'Payroll details are required for this staff member.',
    setup: 'salary',
  },
  'HR:Payroll:030007': {
    message: 'The salary structure could not be found. Review the staff salary setup.',
    setup: 'salary',
  },
  'HR:Payroll:030008': {
    message: 'No salary structure is assigned to the selected staff member.',
    setup: 'salary',
  },
  'HR:Leave:020015': {
    message: 'No leave policy was found for the selected leave type.',
    setup: 'leave',
  },
  'HR:Leave:020019': { message: 'The selected leave policy is inactive.', setup: 'leave' },
  'HR:Leave:020017': {
    message: 'There is not enough leave balance for this request. Review the dates and leave type.',
  },
  'HR:Leave:020014': {
    message:
      'These leave dates overlap an existing leave request. Review your dates and existing requests.',
  },
  'HR:Leave:020028': { message: 'Leave dates must be within the selected academic year.' },
  'HR:Leave:020032': { message: 'Choose leave dates that include at least one working day.' },
  'HR:Leave:020040': {
    message: 'This leave request requires an attachment. Add the required document.',
  },
  'HR:Leave:020047': {
    message: 'Leave dates must fall within the staff member’s employment period.',
  },
  'HR:Employee:010211': { message: 'Enter a valid IFSC code in bank details.' },
  'HR:Rehire:000001': { message: 'Open Rehire Staff from the latest employment period marked Left or Retired.' },
  'HR:Rehire:000002': { message: 'Check that PAN, Aadhaar and date of birth match the previous employment.' },
  'HR:Rehire:000003': { message: 'Choose a joining date after the last working day and no later than today.' },
  'HR:Rehire:000004': { message: 'The linked identity and previous employment are protected. Keep the original details.' },
  'HR:Employee:010212': { message: 'Enter a valid bank account number.' },
  'HR:Employee:010213': { message: 'Enter the bank name in bank details.' },
  'HR:Employee:010214': { message: 'Enter the account holder name in bank details.' },
  'HR:Employee:010004': {
    message: 'This email is already used. Check the email and the existing staff record.',
  },
  'HR:Employee:010030': {
    message: 'This PAN is already used. Check the identity details and the existing staff record.',
  },
  'HR:Employee:010031': {
    message:
      'This Aadhaar number is already used. Check the identity details and the existing staff record.',
  },
  'HR:Employee:010032': {
    message:
      'This manager still has active direct reports. Reassign those staff before changing the manager’s status.',
  },
  'HR:Reports:TemplateConflict': {
    message: 'This template changed. Reload the latest version before saving or generating.',
  },
  'HR:Reports:ResultExpired': {
    message: 'This result expired. Generate a new report to capture current data.',
  },
  'HR:Reports:RunTransitionInvalid': {
    message: 'This report changed state. Reload it before trying that action again.',
  },
  'HR:Reports:PopulationTooLarge': {
    message: 'The report exceeds 500,000 source rows. Narrow the period or staff selection.',
  },
  'HR:Payroll:030022': {
    message: 'Enter a name for the payroll adjustment.',
  },
  'HR:Payroll:030023': {
    message: 'Enter an adjustment amount greater than zero.',
  },
  'HR:Payroll:030024': {
    message: 'Enter a reason for the payroll adjustment.',
  },
  'HR:Payroll:030025': {
    message:
      'This adjustment is no longer available. Refresh payroll to check the latest adjustments.',
  },
  'HR:Payroll:030027': {
    message: 'Adjustments require a reviewed, unlocked payroll row. Check the row status.',
  },
  'HR:Payroll:030028': {
    message: 'Remove payroll adjustments from this row before removing its review.',
  },
  'HR:Payroll:030034': {
    message: 'System-generated adjustments cannot be edited or removed.',
  },
  'HR:Payroll:030051': {
    message: 'A payslip email is being sent. Wait for delivery to finish, then try again.',
  },
  'HR:Payroll:030039': {
    message: 'The statutory establishment setup is not ready.',
    setup: 'statutory',
  },
  'HR:Payroll:030041': {
    message: 'The statutory rule could not be found. Review the statutory setup.',
    setup: 'statutory',
  },
  'HR:Payroll:030037': {
    message: 'A salary component dependency is unavailable. Review its component setup.',
    setup: 'components',
  },
  PAYROLL_PREVIEW_STALE: {
    message:
      'Payroll inputs changed after this preview. Refresh the preview and review it before continuing.',
  },
  PAYROLL_SUBMISSION_REVIEW_REQUIRED: {
    message:
      'Some selected staff need a fresh review. Reload payroll and check their amounts and issues before sending.',
  },
  PAYROLL_EMPLOYEE_ALREADY_SUBMITTED: {
    message:
      'A selected staff member is already in an approval batch. Open Approval batches to see its status.',
  },
  PAYROLL_REVIEW_SHEET_EXPIRED: {
    message:
      'This review sheet expired when the payroll evidence or batch changed. Export a fresh review sheet from the current selection.',
  },
  PAYROLL_SUBMISSION_VERSION_CONFLICT: {
    message:
      'This batch changed after it was opened. Reopen the batch to review its current status.',
  },
  PAYROLL_SETTINGS_VERSION_CONFLICT: {
    message: 'Approval settings changed. Reload the page before trying again.',
  },
  PAYROLL_APPROVER_UNAVAILABLE: {
    message:
      'The designated approver needs payroll lock permission and access to every selected staff member. Check the approver and staff selection.',
  },
  PAYROLL_APPROVER_PERMISSION_REQUIRED: {
    message: 'Choose an active principal or admin with Run Payroll view and lock permissions and permission to view payslips.',
  },
  PAYROLL_WORKFLOW_NOT_ACTIVE: {
    message: 'The school’s payroll approval workflow is paused or awaiting activation.',
  },
  PAYROLL_BATCH_ISSUANCE_FAILED: {
    message:
      'A payslip could not be issued. The entire batch is still pending. Retry finalization or return it to HR.',
  },
  ESI_PREVIEW_STALE: {
    message:
      'ESIC setup changed after this preview. Refresh the preview and review it before continuing.',
  },
  'HR:Payroll:CompensationPreviewStale': {
    message:
      'ESIC setup changed after this salary preview. Refresh the preview and review it before saving.',
  },
  'HR:Payroll:PfManagementChanged': {
    message:
      'School PF settings changed after this salary preview. Refresh the preview before saving.',
  },
};

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const fieldName = (value: unknown) =>
  typeof value === 'string' && /^(?:\$\.)?[\w.[\]]{1,100}$/.test(value)
    ? value
        .replace(/^\$\.?/, '')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/[._]/g, ' ')
    : 'Field';

export function normalizeHrFailure(error: unknown): HrFailure {
  const outer = record(error);
  const response = record(outer.response);
  const body = record(response.data ?? outer.data ?? error);
  const business = record(body.error);
  const code = body.errorCode ?? business.code ?? body.code;
  const rawStatus = outer.status ?? response.status ?? body.status;
  const status =
    typeof rawStatus === 'string' && /^\d{3}$/.test(rawStatus) ? Number(rawStatus) : rawStatus;
  const fields: HrFailure['fields'] = [];
  const add = (name: unknown, message: unknown) => {
    const text = safeHrText(message);
    if (text && fields.length < 12) fields.push({ name: fieldName(name), message: text });
  };
  if (status !== 401 && status !== 403 && !(Number(status) >= 500)) {
    Object.entries(record(body.errors)).forEach(([name, messages]) =>
      (Array.isArray(messages) ? messages : [messages]).forEach((message) => add(name, message))
    );
    const validations = business.validationErrors ?? body.validationErrors;
    if (Array.isArray(validations))
      validations.forEach((value) => {
        const validation = record(value);
        const members = validation.members ?? validation.memberNames;
        (Array.isArray(members) && members.length ? members : ['Field']).forEach((name) =>
          add(
            name,
            typeof value === 'string' ? value : (validation.message ?? validation.errorMessage)
          )
        );
      });
  }
  if (status === 401 || status === 403)
    return {
      title: 'Access Required',
      fields: [],
      message:
        status === 401
          ? 'Your session needs to be renewed.'
          : 'You do not have access to complete this action.',
      guidance:
        'Ask your administrator for the appropriate access. Keep this form open; signing out or reloading can lose unsaved changes.',
    };
  if (
    ['FETCH_ERROR', 'TIMEOUT_ERROR', 'PARSING_ERROR'].includes(String(status)) ||
    Number(status) >= 500
  )
    return {
      kind: 'unconfirmed',
      title: 'Request Could Not Be Confirmed',
      fields: [],
      message: 'The request did not finish with a confirmed result.',
      guidance:
        'Your entries are still in the form. Check the saved record or history before retrying to avoid a duplicate change.',
    };
  const mapped = typeof code === 'string' ? known[code] : undefined;
  const businessData = record(business.data);
  const bodyData = record(body.data);
  const preview = salaryPreviewError(code, body.data == null ? businessData : bodyData);
  if (preview) {
    const labels: Record<string, string> = {
      'monthly Amount': 'Monthly amount',
      rules: 'Earning rules',
      deductions: 'Deduction rules',
      'pf Rule Id': 'PF rule',
      'effective Month': 'Preview month',
    };
    fields.forEach((field) => {
      field.name = labels[field.name] ?? field.name;
    });
  }
  const message =
    preview?.message ??
    fields[0]?.message ??
    safeHrText(businessData.errors) ??
    safeHrText(bodyData.errors) ??
    safeHrText(businessData.Reason) ??
    safeHrText(bodyData.Reason) ??
    safeHrText(businessData.Message) ??
    safeHrText(bodyData.Message) ??
    safeHrText(businessData.message) ??
    safeHrText(businessData.detail) ??
    (typeof code === 'string' && code.startsWith('HR:Reports:') ? mapped?.message : undefined) ??
    safeHrText(body.detail) ??
    safeHrText(business.message) ??
    safeHrText(body.message) ??
    mapped?.message ??
    'The server did not provide a specific reason for rejecting this request.';
  return {
    ...(preview
      ? {
          kind: 'salaryPreview' as const,
          details: preview.details,
          previewAction: preview.action,
          unclassifiedEarnings: preview.unclassifiedEarnings,
        }
      : {}),
    title:
      Number(status) === 409
        ? 'Review the Latest Record'
        : preview
          ? 'Review Salary Preview'
          : 'Action Could Not Be Completed',
    message,
    fields,
    setup: mapped?.setup ?? (preview ? 'templates' : undefined),
    guidance:
      Number(status) === 409
        ? 'The request conflicts with the current saved state. Keep your entries, review the latest record, and try again when the conflict is resolved.'
        : (preview?.guidance ??
          'Your entries are still in the form. Review the fields or setup below, then submit again. The server will validate the request again.'),
  };
}

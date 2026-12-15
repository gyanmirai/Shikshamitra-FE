import type { BulkAdmissionOfferingResult } from 'src/redux/student/admissions/admission-offerings-api';

import type { BulkOfferingValues } from './bulk-admission-offering-model';

export type BulkOfferingFieldIssue = { message: string; blocking: boolean };
export type BulkOfferingFieldIssues = Partial<
  Record<keyof BulkOfferingValues, BulkOfferingFieldIssue>
>;

export const bulkOfferingValidationFields: Record<string, keyof BulkOfferingValues> = {
  RteRequiresDirectRegistration: 'track',
  CycleMissing: 'admissionCycle',
  CycleUnavailable: 'admissionCycle',
  HierarchyInvalid: 'standardIds',
  HierarchyOutOfScope: 'standardIds',
  Duplicate: 'standardIds',
  OfferingDuplicate: 'standardIds',
  DateRangeInvalid: 'admissionCycle',
  WorkflowMissing: 'workflowDefinitionId',
  WorkflowRequired: 'workflowDefinitionId',
  WorkflowNotPublished: 'workflowDefinitionId',
  DirectWorkflowContainsInquiry: 'workflowDefinitionId',
  DirectWorkflowMustStartWithForm: 'workflowDefinitionId',
  RteWorkflowContainsAssessment: 'workflowDefinitionId',
  ApplicationFormMissing: 'workflowDefinitionId',
  ApplicationFormNotPublished: 'workflowDefinitionId',
  ApplicationFormPurposeMismatch: 'workflowDefinitionId',
  ApplicationFormIdentityIncomplete: 'workflowDefinitionId',
  WorkflowFormMismatch: 'workflowDefinitionId',
  EligibilityFormMismatch: 'workflowDefinitionId',
  InquiryCounsellorUnavailable: 'workflowDefinitionId',
  ReviewAssigneeUnavailable: 'workflowDefinitionId',
  InquiryFormMissing: 'inquiryFormDefinitionId',
  InquiryFormNotPublished: 'inquiryFormDefinitionId',
  InquiryFormPurposeMismatch: 'inquiryFormDefinitionId',
  InquiryIntakeProfileMissing: 'inquiryIntakeProfileId',
  InquiryIntakeProfileInvalid: 'inquiryIntakeProfileId',
  CounsellorAssignmentProfileMissing: 'inquiryIntakeProfileId',
  CounsellorAssignmentProfileInvalid: 'inquiryIntakeProfileId',
};

export const bulkOfferingFieldLabels: Partial<Record<keyof BulkOfferingValues, string>> = {
  admissionCycle: 'Admission Cycle',
  track: 'Admission Type',
  entryMode: 'Admission Route',
  standardIds: 'Class',
  workflowDefinitionId: 'Published Workflow',
  inquiryFormDefinitionId: 'Inquiry Form',
  inquiryIntakeProfileId: 'Intake & Assignment Setup',
};

// The setup form already validates these required selections before requesting a preview.
const requiredWorkflowIssues = new Set(['WorkflowMissing', 'WorkflowRequired']);

// Some API checks apply only when activating an offering.
const activationRequirements = new Set([
  'CycleUnavailable',
  'ApplicationFormMissing',
  'InquiryIntakeProfileMissing',
  'CounsellorAssignmentProfileMissing',
]);

export function getBulkOfferingFieldIssues(
  preview: BulkAdmissionOfferingResult | null,
  standardNameById: Record<string, string>
): BulkOfferingFieldIssues {
  const items = preview?.items ?? [];
  const grouped = new Map<
    string,
    { field: keyof BulkOfferingValues; message: string; ids: Set<string>; blocking: boolean }
  >();
  items.forEach((item) => {
    const missingWorkflow = item.errors.some((error) => requiredWorkflowIssues.has(error.code));
    item.errors.forEach((error) => {
      if (
        requiredWorkflowIssues.has(error.code) ||
        error.code === 'InquiryFormMissing' ||
        (missingWorkflow && error.code === 'ApplicationFormMissing')
      ) return;
      const field = bulkOfferingValidationFields[error.code];
      if (!field) return;
      const key = `${field}:${error.message}`;
      const entry = grouped.get(key) ?? {
        field,
        message: error.message,
        ids: new Set<string>(),
        blocking: false,
      };
      entry.ids.add(item.standardId);
      entry.blocking ||= !item.canSaveInactive && !activationRequirements.has(error.code);
      grouped.set(key, entry);
    });
  });
  const issues: BulkOfferingFieldIssues = {};
  grouped.forEach(({ field, message, ids, blocking }) => {
    const classes = [...ids].map((id) => standardNameById[id] || 'Selected class').join(', ');
    const detail = `${field === 'standardIds' || ids.size < items.length ? `${classes}: ` : ''}${message}`;
    const previous = issues[field];
    issues[field] = {
      message: previous ? `${previous.message}\n${detail}` : detail,
      blocking: Boolean(previous?.blocking || blocking),
    };
  });
  return issues;
}

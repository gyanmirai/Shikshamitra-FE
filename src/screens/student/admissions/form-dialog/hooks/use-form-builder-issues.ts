import type { CreateUpdateAdmissionForm } from 'src/redux/student/admissions/admission-forms-api';

import { useGetAdmissionFormSystemFieldsQuery } from 'src/redux/student/admissions/admission-forms-api';

import { getBuilderIssues } from '../form-builder-issues';
import { useFormInheritance } from './use-form-inheritance';
import { getRegistrationStudentNameIssue } from '../../admission-inquiry-field-bindings';

export function useFormBuilderIssues(form: CreateUpdateAdmissionForm) {
  const inheritance = useFormInheritance();
  const hasLinkedFields = form.sections.some((section) =>
    section.fields.some((field) => field.bindingType === 0 && field.fieldType !== 12)
  );
  const catalogue = useGetAdmissionFormSystemFieldsQuery(undefined, { skip: !hasLinkedFields });
  const issues = getBuilderIssues(form, {
    fields: catalogue.data,
    isLoading: catalogue.isLoading,
    isError: catalogue.isError,
  });
  const registrationIssue = form.inheritance?.enabled
    ? inheritance?.blockReason
    : getRegistrationStudentNameIssue(form);
  if (registrationIssue && !issues.some(({ message }) => message === registrationIssue))
    issues.unshift({ message: registrationIssue });
  return issues;
}

import type {
  AdmissionFormSection,
  AdmissionApplicationForm,
} from 'src/redux/student/admissions/admission-applications-api';

import { readRepeatableValues } from '../form-repeatable-values';
import { getDynamicAdmissionValidationErrors } from '../admission-form-validation';
import { isAdmissionRuleVisible, readAdmissionFormValue } from '../admission-visibility-rules';

import type { AdmissionFormStepGroup } from '../form-dialog/form-step-groups';

export function getSavedRegistrationStepIds(
  form: AdmissionApplicationForm,
  visibleSteps: Pick<AdmissionFormStepGroup<AdmissionFormSection>, 'id' | 'sections'>[],
  values: Record<string, string>,
  contextFieldIds: ReadonlySet<string>
) {
  const projectedCodes = new Set(form.autoFilledFieldCodes);
  const storedAnswers =
    form.persistedValues ??
    (form.values ?? []).filter(({ fieldCode }) => !projectedCodes.has(fieldCode));
  const storedValues = Object.fromEntries(
    storedAnswers.map(({ fieldCode, valueJson }) => [fieldCode, readAdmissionFormValue(valueJson)])
  );

  return new Set(
    visibleSteps
      .filter((step) => {
        const sections = step.sections.map(({ section }) => ({
          ...section,
          fields: section.fields.filter(
            (field) => !field.readOnly && !contextFieldIds.has(field.id)
          ),
        }));
        const visibleAnswers = sections.flatMap(({ fields, isRepeatable }) =>
          fields
            .filter((field) => isAdmissionRuleVisible(field.visibilityRuleJson, values))
            .map(({ code }) => ({
              current: values[code] ?? '',
              stored: storedValues[code] ?? '',
              isRepeatable,
            }))
        );
        if (visibleAnswers.some(({ current, stored }) => current !== stored)) return false;
        const hasStoredAnswer = visibleAnswers.some(({ stored, isRepeatable }) =>
          (isRepeatable ? readRepeatableValues(stored) : [stored]).some((answer) => answer.trim())
        );
        return (
          hasStoredAnswer &&
          Object.keys(getDynamicAdmissionValidationErrors({ sections }, values, form)).length === 0
        );
      })
      .map(({ id }) => id)
  );
}

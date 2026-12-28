import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { StudentFeedback } from 'src/components/student-feedback';

import {
  matchRuleChoice,
  getRuleChoiceValues,
  getManualChoiceRuleOptions,
} from '../field-choice-options';
import {
  parseEditableAdmissionVisibilityRule,
  type EditableAdmissionVisibilityRule,
  serializeEditableAdmissionVisibilityRule,
} from '../field-visibility-rules';

import type { FieldSettingsProps } from '../types/field-settings';

const ALWAYS_VISIBLE = '__always_visible__';

const CONDITIONS = [
  ['Equals', 'is equal to'],
  ['NotEquals', 'is not equal to'],
  ['Contains', 'contains'],
  ['NotContains', 'does not contain'],
  ['StartsWith', 'starts with'],
  ['EndsWith', 'ends with'],
  ['GreaterThan', 'is greater than'],
  ['GreaterThanOrEqual', 'is greater than or equal to'],
  ['LessThan', 'is less than'],
  ['LessThanOrEqual', 'is less than or equal to'],
  ['In', 'is one of'],
  ['NotIn', 'is not one of'],
  ['IsEmpty', 'is empty'],
  ['IsNotEmpty', 'is not empty'],
].map(([value, label]) => ({ value, label }));

export function FieldVisibilitySettings({ formik, sectionIndex, fieldIndex }: FieldSettingsProps) {
  const field = formik.values.sections[sectionIndex].fields[fieldIndex];
  const path = `sections[${sectionIndex}].fields[${fieldIndex}]`;
  const sources = formik.values.sections
    .flatMap((section) => section.fields)
    .filter((item) => item.code.toUpperCase() !== field.code.toUpperCase());
  const otherFields = sources.filter((item) => ![10, 12].includes(item.fieldType));
  const parsedRule = parseEditableAdmissionVisibilityRule(field.visibilityRuleJson);
  const { rule } = parsedRule;
  const updateRule = (patch: Partial<EditableAdmissionVisibilityRule>) => {
    const next = {
      field: rule?.field ?? '',
      operator: rule?.operator ?? 'Equals',
      value: rule?.value ?? '',
      ...patch,
    };
    formik.setFieldValue(
      `${path}.visibilityRuleJson`,
      serializeEditableAdmissionVisibilityRule(next)
    );
  };
  if (parsedRule.error) {
    return (
      <Stack spacing={1.5}>
        <StudentFeedback notificationKey="STU-0361" presentation="inline" severity="warning">
          {parsedRule.error} It has not been changed.
        </StudentFeedback>
        <TextField
          fullWidth
          size="small"
          multiline
          minRows={2}
          label="Compatibility rule"
          value={field.visibilityRuleJson ?? ''}
          onChange={(event) =>
            formik.setFieldValue(`${path}.visibilityRuleJson`, event.target.value || undefined)
          }
        />
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Iconify icon="mdi:refresh" />}
            disabled={!otherFields.length}
            onClick={() =>
              formik.setFieldValue(
                `${path}.visibilityRuleJson`,
                serializeEditableAdmissionVisibilityRule({
                  field: otherFields[0].code,
                  operator: 'Equals',
                  value: '',
                })
              )
            }
          >
            Replace with Simple Condition
          </Button>
          <Button
            size="small"
            color="inherit"
            startIcon={<Iconify icon="mdi:close" />}
            onClick={() => formik.setFieldValue(`${path}.visibilityRuleJson`, undefined)}
          >
            Clear Rule
          </Button>
        </Stack>
      </Stack>
    );
  }

  const currentField = sources.find((item) => item.code === rule?.field);
  const currentFieldIsMissing = Boolean(rule?.field && !currentField);
  const currentFieldIsUnavailable = Boolean(
    currentField && [10, 12].includes(currentField.fieldType)
  );
  const choices = rule ? getManualChoiceRuleOptions(currentField, rule.operator) : [];
  const useChoiceValues = choices.length > 0 && Boolean(rule);
  const multipleChoices = useChoiceValues && ['In', 'NotIn'].includes(rule!.operator);
  const selectedAnswers = rule
    ? getRuleChoiceValues(rule.value, rule.operator).map(
        (answer) => matchRuleChoice(answer, choices)?.value ?? answer
      )
    : [];
  const currentAnswer = selectedAnswers[0] ?? '';
  const missingAnswers = selectedAnswers.filter((answer) => !matchRuleChoice(answer, choices));
  return (
    <Stack spacing={1.5}>
      <CustomSelect
        size="small"
        label="Show field when"
        value={rule?.field ?? ALWAYS_VISIBLE}
        options={[
          { value: ALWAYS_VISIBLE, label: 'Always visible' },
          ...(currentFieldIsMissing || currentFieldIsUnavailable
            ? [
                {
                  value: rule?.field ?? '',
                  label: currentFieldIsUnavailable
                    ? `${currentField?.label} (No answer)`
                    : `${rule?.field} (Field Not Found)`,
                },
              ]
            : []),
          ...otherFields.map((item) => ({ value: item.code, label: item.label })),
        ]}
        onChange={(value) => updateRule({ field: value === ALWAYS_VISIBLE ? '' : String(value) })}
      />
      {rule?.field && (
        <>
          <CustomSelect
            size="small"
            label="Condition"
            value={rule.operator}
            options={CONDITIONS}
            onChange={(value) =>
              updateRule({
                operator: String(value),
                ...(Array.isArray(rule.value) && !['In', 'NotIn'].includes(String(value))
                  ? { value: rule.value[0] ?? '' }
                  : {}),
              })
            }
          />
          {currentFieldIsUnavailable && (
            <StudentFeedback notificationKey="STU-0361" presentation="inline" severity="warning">
              This field cannot collect an answer. Choose another field.
            </StudentFeedback>
          )}
          {rule.operator !== 'IsEmpty' &&
            rule.operator !== 'IsNotEmpty' &&
            (useChoiceValues && multipleChoices ? (
              <CustomSelect
                size="small"
                label="Answer to match"
                multiple
                options={[
                  ...choices,
                  ...missingAnswers.map((answer) => ({
                    value: answer,
                    label: `${answer} (Review answer)`,
                  })),
                ]}
                value={selectedAnswers}
                error={missingAnswers.length > 0}
                helperText={
                  missingAnswers.length ? 'Choose current answers from the list.' : undefined
                }
                onChange={(value) => updateRule({ value: value.map(String) })}
              />
            ) : useChoiceValues ? (
              <CustomSelect
                size="small"
                label="Answer to match"
                options={[
                  ...choices,
                  ...missingAnswers.map((answer) => ({
                    value: answer,
                    label: `${answer} (Review answer)`,
                  })),
                ]}
                value={currentAnswer}
                error={missingAnswers.length > 0}
                helperText={
                  missingAnswers.length ? 'Choose a current answer from the list.' : undefined
                }
                onChange={(value) => updateRule({ value: String(value) })}
              />
            ) : (
              <TextField
                fullWidth
                size="small"
                label="Answer to match"
                value={String(rule.value ?? '')}
                onChange={(event) => updateRule({ value: event.target.value })}
              />
            ))}
          <Button
            size="small"
            color="inherit"
            startIcon={<Iconify icon="mdi:close" />}
            onClick={() => formik.setFieldValue(`${path}.visibilityRuleJson`, undefined)}
            sx={{ alignSelf: 'flex-start', minHeight: 44 }}
          >
            Clear Condition
          </Button>
        </>
      )}
    </Stack>
  );
}

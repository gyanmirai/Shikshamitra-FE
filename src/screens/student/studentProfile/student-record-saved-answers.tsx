import type { RecordSavedAnswer } from 'src/redux/student/records/student-record-details-api';

import { GlobalIcons } from 'src/utils/icons';
import { Box, Stack, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';
import { recordDiffValue } from 'src/screens/student/records/record-diff';

import { parseEditableAdmissionChoices } from '../admissions/form-dialog/field-choice-options';

function savedAnswer({ value, optionsJson }: RecordSavedAnswer) {
  if (!optionsJson) return recordDiffValue('', value);
  const { choices } = parseEditableAdmissionChoices(optionsJson);
  const label = (answer: unknown): string =>
    Array.isArray(answer)
      ? answer.map(label).join(', ')
      : (choices.find((choice) => choice.value === String(answer))?.label ??
        recordDiffValue('', answer));
  return label(value);
}

export function StudentRecordSavedAnswers({
  title,
  help,
  answers,
}: {
  title: string;
  help: string;
  answers: RecordSavedAnswer[];
}) {
  return (
    <FormSectionCard
      icon={GlobalIcons.history}
      title={title}
      descriptionTooltip={help}
      collapsible
      defaultExpanded={false}
      sx={{ flexShrink: 0 }}
    >
      <Stack component="dl" spacing={1} sx={{ my: 1, maxHeight: 220, overflow: 'auto' }}>
        {answers.map((item, index) => (
          <Box key={`${item.label}-${index}`}>
            <Typography component="dt" variant="caption" color="text.secondary">
              {item.label}
            </Typography>
            <Typography component="dd" variant="body2" sx={{ m: 0 }}>
              {savedAnswer(item)}
            </Typography>
          </Box>
        ))}
      </Stack>
    </FormSectionCard>
  );
}

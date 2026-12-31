import type { FormikProps } from 'formik';

import { varAlpha } from 'src/theme/styles';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { LanguageInputField } from 'src/screens/academic/components/language-typing';
import {
  Box,
  Alert,
  Paper,
  Radio,
  Stack,
  Button,
  Tooltip,
  Checkbox,
  IconButton,
  RadioGroup,
  Typography,
  FormControl,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';

import type { QuestionFormValues } from './questionFormModel';

export function ObjectiveAnswerEditor({ formik }: { formik: FormikProps<QuestionFormValues> }) {
  const questionType = Number(formik.values.questionType);
  const isSingleCorrect = questionType === 1;
  const isTrueFalse = questionType === 3;
  const optionsError = typeof formik.errors.options === 'string' ? formik.errors.options : '';

  const updateCorrectAnswer = (index: number, checked: boolean) => {
    const options = formik.values.options.map((option, optionIndex) => ({
      ...option,
      isCorrect:
        isSingleCorrect || isTrueFalse
          ? checked && optionIndex === index
          : optionIndex === index
            ? checked
            : option.isCorrect,
    }));
    formik.setFieldValue('options', options);
  };

  if (isTrueFalse) {
    const selectedIndex = Math.max(
      0,
      formik.values.options.findIndex((option) => option.isCorrect)
    );

    return (
      <FormControl error={Boolean(optionsError)}>
        <Typography variant="body2" fontWeight={600} sx={{ mb: 0.5 }}>
          Correct answer
        </Typography>
        <RadioGroup
          row
          value={selectedIndex}
          onChange={(event) => updateCorrectAnswer(Number(event.target.value), true)}
          aria-label="Correct answer"
        >
          {formik.values.options.map((option, index) => (
            <FormControlLabel
              key={option.optionText}
              value={index}
              control={<Radio size="small" />}
              label={option.optionText}
            />
          ))}
        </RadioGroup>
        {optionsError && <FormHelperText>{optionsError}</FormHelperText>}
      </FormControl>
    );
  }

  return (
    <Stack spacing={1}>
      <Box>
        <Typography variant="body2" fontWeight={600}>
          Options
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {isSingleCorrect ? 'Select the correct answer.' : 'Select all correct answers.'}
        </Typography>
      </Box>
      {formik.values.options.map((option, index) => {
        const error = formik.errors.options?.[index];
        const optionError = typeof error === 'object' ? error.optionText : undefined;
        const showOptionError = Boolean(formik.submitCount && optionError);

        return (
          <Paper
            key={index}
            variant="outlined"
            sx={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 1,
              p: 1,
              borderRadius: 1.25,
              borderColor: option.isCorrect ? 'success.main' : 'divider',
              bgcolor: option.isCorrect
                ? (theme) => varAlpha(theme.vars.palette.success.mainChannel, 0.06)
                : 'background.paper',
            }}
          >
            {isSingleCorrect ? (
              <Radio
                size="small"
                checked={option.isCorrect}
                onChange={() => updateCorrectAnswer(index, true)}
                inputProps={{ 'aria-label': `Mark option ${index + 1} as correct` }}
              />
            ) : (
              <Checkbox
                size="small"
                checked={option.isCorrect}
                onChange={(_, checked) => updateCorrectAnswer(index, checked)}
                inputProps={{ 'aria-label': `Mark option ${index + 1} as correct` }}
              />
            )}
            <LanguageInputField
              fullWidth
              size="small"
              label={`Option ${String.fromCharCode(65 + index)}`}
              name={`options[${index}].optionText`}
              value={option.optionText}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={showOptionError}
              helperText={showOptionError ? optionError : ''}
            />
            {formik.values.options.length > 2 && (
              <Tooltip title="Remove option">
                <IconButton
                  type="button"
                  size="small"
                  color="error"
                  aria-label={`Remove option ${index + 1}`}
                  onClick={() =>
                    formik.setFieldValue(
                      'options',
                      formik.values.options.filter((_, optionIndex) => optionIndex !== index)
                    )
                  }
                >
                  <Iconify icon={GlobalIcons.delete} />
                </IconButton>
              </Tooltip>
            )}
          </Paper>
        );
      })}
      <Button
        type="button"
        size="small"
        variant="outlined"
        startIcon={<Iconify icon={GlobalIcons.addIcon} />}
        onClick={() =>
          formik.setFieldValue('options', [
            ...formik.values.options,
            {
              optionText: '',
              isCorrect: false,
              sortOrder: formik.values.options.length + 1,
            },
          ])
        }
        sx={{ alignSelf: 'flex-start' }}
      >
        Add option
      </Button>
      {formik.submitCount > 0 && optionsError && <Alert severity="error">{optionsError}</Alert>}
    </Stack>
  );
}

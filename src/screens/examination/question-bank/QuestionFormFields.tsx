import type { FormikProps } from 'formik';

import { varAlpha } from 'src/theme/styles';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import { LanguageInputField } from 'src/screens/academic/components/language-typing';
import {
  Box,
  Grid,
  Paper,
  Stack,
  Alert,
  Button,
  Switch,
  Tooltip,
  TextField,
  Typography,
  IconButton,
} from '@mui/material';

import {
  BLOOM_OPTIONS,
  DIFFICULTY_OPTIONS,
  QUESTION_TYPE_OPTIONS,
} from './question-bank-filter-labels';

import type { QuestionFormValues, QuestionBankFormSettings } from './components/questionFormModel';

const SectionPaper = ({
  title,
  caption,
  icon,
  children,
  action,
}: {
  title: string;
  caption?: string;
  icon: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) => (
  <Paper
    variant="outlined"
    sx={{
      p: { xs: 1.5, md: 2 },
      borderRadius: 1.5,
      bgcolor: (theme) => varAlpha(theme.vars.palette.grey['500Channel'], 0.04),
      borderColor: 'divider',
    }}
  >
    <Stack spacing={1.5}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        gap={1}
      >
        <Stack direction="row" spacing={1.25} alignItems="center">
          <Box
            sx={{
              width: 32,
              height: 32,
              borderRadius: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'primary.main',
              bgcolor: (theme) => varAlpha(theme.vars.palette.primary.mainChannel, 0.08),
            }}
          >
            <Iconify icon={icon} width={18} height={18} />
          </Box>
          <Stack spacing={0.2}>
            <Typography variant="subtitle2" fontWeight={700} color="text.primary">
              {title}
            </Typography>
            {caption && (
              <Typography variant="caption" color="text.secondary">
                {caption}
              </Typography>
            )}
          </Stack>
        </Stack>
        {action}
      </Stack>
      {children}
    </Stack>
  </Paper>
);

type Choice = { value: string; label: string };
type EditFieldsProps = {
  formik: FormikProps<QuestionFormValues>;
  classOptions: Choice[];
  subjectOptions: Choice[];
  chapterOptions: Choice[];
  isSubjectLoading: boolean;
  isChapterLoading: boolean;
  onTypeChange: (type: number) => void;
  onOptionChange: (
    index: number,
    field: 'isCorrect' | 'optionText',
    value: string | boolean
  ) => void;
  settings?: QuestionBankFormSettings;
};
export default function QuestionFormFields({
  formik,
  classOptions,
  subjectOptions,
  chapterOptions,
  isSubjectLoading,
  isChapterLoading,
  onTypeChange,
  onOptionChange,
  settings,
}: EditFieldsProps) {
  const showOptions = [1, 2, 3].includes(formik.values.questionType);
  const requireChapter = !!settings?.requireChapter;
  const requireTopic = !!settings?.requireTopic;

  return (
    <Stack spacing={2}>
      {/* ── 1. Classification & Scope ─────────────────────────────── */}
      <SectionPaper
        title="Classification & Scope"
        caption="Select the target class, subject, chapter, and topic for categorization"
        icon="solar:box-minimalistic-bold-duotone"
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <ShakingTextField error={formik.touched.standardId && !!formik.errors.standardId}>
              <CustomSelect
                label="Class *"
                options={classOptions}
                value={formik.values.standardId}
                onChange={(val) => {
                  formik.setFieldValue('standardId', val);
                  formik.setFieldValue('subjectId', '');
                  formik.setFieldValue('chapterId', '');
                }}
                error={formik.touched.standardId && !!formik.errors.standardId}
                helperText={(formik.touched.standardId && formik.errors.standardId) || ''}
              />
            </ShakingTextField>
          </Grid>

          <Grid size={{ xs: 12, sm: 6 }}>
            <ShakingTextField error={formik.touched.subjectId && !!formik.errors.subjectId}>
              <CustomSelect
                label="Subject *"
                options={subjectOptions}
                value={formik.values.subjectId}
                disabled={!formik.values.standardId}
                isLoading={isSubjectLoading}
                onChange={(val) => {
                  formik.setFieldValue('subjectId', val);
                  formik.setFieldValue('chapterId', '');
                }}
                error={formik.touched.subjectId && !!formik.errors.subjectId}
                helperText={(formik.touched.subjectId && formik.errors.subjectId) || ''}
              />
            </ShakingTextField>
          </Grid>

          <Grid size={{ xs: 12, sm: 6 }}>
            <ShakingTextField error={formik.touched.chapterId && !!formik.errors.chapterId}>
              <CustomSelect
                label={requireChapter ? 'Chapter *' : 'Chapter'}
                options={[{ value: '', label: 'None' }, ...chapterOptions]}
                value={formik.values.chapterId || ''}
                disabled={!formik.values.subjectId}
                isLoading={isChapterLoading}
                onChange={(val) => formik.setFieldValue('chapterId', val)}
                error={formik.touched.chapterId && !!formik.errors.chapterId}
                helperText={(formik.touched.chapterId && formik.errors.chapterId) || ''}
              />
            </ShakingTextField>
          </Grid>

          <Grid size={{ xs: 12, sm: 6 }}>
            <ShakingTextField error={formik.touched.topicName && !!formik.errors.topicName}>
              <LanguageInputField
                fullWidth
                size="small"
                label={requireTopic ? 'Topic *' : 'Topic'}
                name="topicName"
                value={formik.values.topicName || ''}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                placeholder="Enter topic name"
                error={formik.touched.topicName && !!formik.errors.topicName}
                helperText={(formik.touched.topicName && formik.errors.topicName) || ''}
              />
            </ShakingTextField>
          </Grid>
        </Grid>
      </SectionPaper>

      {/* ── 2. Question Content ──────────────────────────────────── */}
      <SectionPaper
        title="Question Content"
        caption="Enter the main statement or prompt for this question"
        icon="solar:pen-bold-duotone"
      >
        <ShakingTextField error={formik.touched.questionText && !!formik.errors.questionText}>
          <LanguageInputField
            fullWidth
            size="small"
            multiline
            minRows={4}
            label="Question Text *"
            name="questionText"
            value={formik.values.questionText}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.questionText && !!formik.errors.questionText}
            helperText={(formik.touched.questionText && formik.errors.questionText) || ''}
          />
        </ShakingTextField>
      </SectionPaper>

      {/* ── 3. Question Properties ───────────────────────────────── */}
      <SectionPaper
        title="Question Properties"
        caption="Configure question type, scoring rules, difficulty level, and taxonomy"
        icon="solar:tuning-square-bold-duotone"
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 3 }}>
            <CustomSelect
              label="Question Type"
              options={QUESTION_TYPE_OPTIONS}
              value={formik.values.questionType}
              onChange={(val) => onTypeChange(Number(val))}
            />
          </Grid>

          <Grid size={{ xs: 6, sm: 2 }}>
            <ShakingTextField error={formik.touched.marks && !!formik.errors.marks}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label="Marks *"
                name="marks"
                value={formik.values.marks}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                error={formik.touched.marks && !!formik.errors.marks}
                helperText={(formik.touched.marks && formik.errors.marks) || ''}
                inputProps={{ min: 0.5, step: 0.5 }}
              />
            </ShakingTextField>
          </Grid>

          <Grid size={{ xs: 6, sm: 2 }}>
            <TextField
              fullWidth
              size="small"
              type="number"
              label="Neg. Marks"
              name="negativeMarks"
              value={formik.values.negativeMarks}
              onChange={formik.handleChange}
              inputProps={{ min: 0, step: 0.25 }}
            />
          </Grid>

          <Grid size={{ xs: 6, sm: 2 }}>
            <CustomSelect
              label="Difficulty"
              options={DIFFICULTY_OPTIONS}
              value={formik.values.difficultyLevel ?? ''}
              onChange={(val) => formik.setFieldValue('difficultyLevel', Number(val))}
            />
          </Grid>

          <Grid size={{ xs: 6, sm: 3 }}>
            <CustomSelect
              label="Bloom Level"
              options={BLOOM_OPTIONS}
              value={formik.values.bloomLevel || 1}
              onChange={(val) => formik.setFieldValue('bloomLevel', Number(val))}
            />
          </Grid>
        </Grid>
      </SectionPaper>

      {/* ── 4. Answer Options ────────────────────────────────────── */}
      {showOptions && (
        <SectionPaper
          title="Answer Options"
          caption="Define choice options and toggle the correct answer(s)"
          icon="solar:checklist-bold-duotone"
        >
          <Stack spacing={1}>
            {formik.values.options.map((option, index: number) => (
              <Box
                key={index}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  p: 1.5,
                  borderRadius: 1.5,
                  border: '1px solid',
                  borderColor: option.isCorrect ? 'success.main' : 'divider',
                  bgcolor: option.isCorrect
                    ? (t) => varAlpha(t.vars.palette.success.mainChannel, 0.08)
                    : (t) => varAlpha(t.vars.palette.background.paperChannel, 0.4),
                  transition: 'all 0.2s',
                }}
              >
                <LanguageInputField
                  fullWidth
                  size="small"
                  label={`Option ${index + 1}`}
                  value={option.optionText}
                  disabled={formik.values.questionType === 3}
                  onChange={(e) => onOptionChange(index, 'optionText', e.target.value)}
                />
                <Tooltip title={option.isCorrect ? 'Correct answer' : 'Mark as correct'}>
                  <Switch
                    size="small"
                    checked={option.isCorrect}
                    color="success"
                    onChange={(_, checked) => onOptionChange(index, 'isCorrect', checked)}
                  />
                </Tooltip>
                {formik.values.options.length > 2 && formik.values.questionType !== 3 && (
                  <Tooltip title="Remove option">
                    <IconButton
                      type="button"
                      size="small"
                      color="error"
                      onClick={() =>
                        formik.setFieldValue(
                          'options',
                          formik.values.options.filter((_, i: number) => i !== index)
                        )
                      }
                    >
                      <Iconify icon="mingcute:delete-2-line" />
                    </IconButton>
                  </Tooltip>
                )}
              </Box>
            ))}
            {formik.values.questionType !== 3 && (
              <Button
                type="button"
                size="small"
                variant="outlined"
                startIcon={<Iconify icon="mingcute:add-line" />}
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
                sx={{ alignSelf: 'flex-start', mt: 0.5 }}
              >
                Add Option
              </Button>
            )}
          </Stack>
          {formik.submitCount > 0 && typeof formik.errors.options === 'string' && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {formik.errors.options}
            </Alert>
          )}
        </SectionPaper>
      )}

      {/* ── 5. Additional Details ─────────────────────────────────── */}
      <SectionPaper
        title="Additional Metadata & Marking Scheme"
        caption="Provide optional answer key, learning outcome, tags, and explanation"
        icon="solar:info-square-bold-duotone"
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <LanguageInputField
              fullWidth
              size="small"
              label="Answer Key"
              name="answerKey"
              value={formik.values.answerKey}
              onChange={formik.handleChange}
              helperText="For short / long answer question types"
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 6 }}>
            <LanguageInputField
              fullWidth
              size="small"
              label="Learning Outcome"
              name="learningOutcome"
              value={formik.values.learningOutcome}
              onChange={formik.handleChange}
              placeholder="What will students learn?"
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              fullWidth
              size="small"
              label="Tags (comma separated)"
              name="tagsText"
              value={formik.values.tagsText}
              onChange={formik.handleChange}
              placeholder="algebra, quadratic, class10"
            />
          </Grid>

          <Grid size={12}>
            <LanguageInputField
              fullWidth
              size="small"
              multiline
              minRows={2}
              label="Explanation / Marking Scheme"
              name="explanation"
              value={formik.values.explanation}
              onChange={(e) => {
                formik.setFieldValue('explanation', e.target.value);
                formik.setFieldValue('markingScheme', e.target.value);
              }}
            />
          </Grid>
        </Grid>
      </SectionPaper>
    </Stack>
  );
}

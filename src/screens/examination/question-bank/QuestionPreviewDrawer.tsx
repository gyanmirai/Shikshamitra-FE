import { useState, useEffect } from 'react';
import { varAlpha } from 'src/theme/styles';
import { Label } from 'src/components/label';
import { fDate } from 'src/utils/format-time';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import {
  Box,
  Chip,
  Grid,
  Paper,
  Stack,
  Button,
  Drawer,
  Tooltip,
  Typography,
  IconButton,
} from '@mui/material';

import { STATUS_COLOR, DIFFICULTY_COLOR } from './question-list';
import {
  BLOOM_OPTIONS,
  STATUS_OPTIONS,
  DIFFICULTY_OPTIONS,
  QUESTION_TYPE_OPTIONS,
} from './question-bank-filter-labels';

import type { QuestionRow } from './question-list';

export default function QuestionPreviewDrawer({
  question,
  onClose,
  onEdit,
  onDuplicate,
  onDelete,
  onSubmit,
}: {
  question: QuestionRow | null;
  onClose: () => void;
  onEdit: (question: QuestionRow) => void;
  onDuplicate: (question: QuestionRow) => void;
  onDelete: (question: QuestionRow) => void;
  onSubmit?: (id: string) => void;
}) {
  const [cachedQuestion, setCachedQuestion] = useState(question);

  useEffect(() => {
    if (question) {
      setCachedQuestion(question);
    }
  }, [question]);

  const targetQuestion = question || cachedQuestion;
  if (!targetQuestion) return null;

  const typeObj = QUESTION_TYPE_OPTIONS.find(
    (item) => item.value === Number(targetQuestion.questionType)
  );
  const difficultyObj = DIFFICULTY_OPTIONS.find(
    (item) => item.value === Number(targetQuestion.difficultyLevel)
  );
  const bloomObj = BLOOM_OPTIONS.find((item) => item.value === Number(targetQuestion.bloomLevel));
  const statusObj = STATUS_OPTIONS.find((item) => item.value === Number(targetQuestion.status));

  return (
    <Drawer
      anchor="right"
      open={Boolean(question)}
      onClose={onClose}
      transitionDuration={{ enter: 350, exit: 250 }}
      slotProps={{
        backdrop: {
          sx: {
            bgcolor: (theme) => varAlpha(theme.vars.palette.grey['900Channel'], 0.28),
            backdropFilter: 'blur(3px)',
            transition: 'all 0.3s cubic-bezier(0.22, 1, 0.36, 1) !important',
          },
        },
      }}
      PaperProps={{
        sx: {
          width: { xs: '100%', sm: 480 },
          boxShadow: (theme) =>
            `-12px 0 40px -4px ${varAlpha(theme.vars.palette.grey['900Channel'], 0.24)}`,
        },
      }}
    >
      <Stack height="100%" minHeight={0} bgcolor="background.paper">
        {/* Top Header */}
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{
            px: 2.5,
            py: 2,
            flexShrink: 0,
            borderBottom: '1px solid',
            borderColor: 'divider',
            background: (theme) =>
              `linear-gradient(135deg, ${varAlpha(theme.vars.palette.primary.mainChannel, 0.08)} 0%, ${varAlpha(theme.vars.palette.info.mainChannel, 0.04)} 100%)`,
          }}
        >
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <Box
              sx={{
                width: 38,
                height: 38,
                borderRadius: 1.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: (t) => varAlpha(t.vars.palette.primary.mainChannel, 0.14),
                color: 'primary.main',
              }}
            >
              <Iconify icon="solar:document-text-bold-duotone" width={22} />
            </Box>
            <Box>
              <Typography variant="subtitle1" fontWeight={700} lineHeight={1.2}>
                Question Preview
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Assessment detail and properties
              </Typography>
            </Box>
          </Stack>
          <IconButton
            onClick={onClose}
            aria-label="Close question preview"
            size="small"
            sx={{
              color: 'text.secondary',
              '&:hover': { bgcolor: 'action.hover', color: 'text.primary' },
            }}
          >
            <Iconify icon="mingcute:close-line" width={20} />
          </IconButton>
        </Stack>

        <Scrollbar sx={{ flex: 1, minHeight: 0 }}>
          <Stack spacing={2} sx={{ p: 2.5 }}>
            {/* Quick Status / Properties Badges */}
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
              <Label
                variant="filled"
                color={STATUS_COLOR[Number(targetQuestion.status)] || 'default'}
                sx={{ fontWeight: 700, textTransform: 'uppercase', fontSize: '0.72rem' }}
              >
                {statusObj?.label || 'Draft'}
              </Label>
              <Label
                variant="soft"
                color={DIFFICULTY_COLOR[Number(targetQuestion.difficultyLevel)] || 'default'}
                sx={{ fontWeight: 600 }}
              >
                {difficultyObj?.label || 'Easy'}
              </Label>
              {bloomObj && (
                <Label variant="soft" color="info" sx={{ fontWeight: 600 }}>
                  Bloom: {bloomObj.label}
                </Label>
              )}
              <Label variant="soft" color="primary" sx={{ fontWeight: 700, ml: 'auto' }}>
                {targetQuestion.marks ?? 1} {targetQuestion.marks === 1 ? 'Mark' : 'Marks'}
                {targetQuestion.negativeMarks ? ` (-${targetQuestion.negativeMarks})` : ''}
              </Label>
            </Stack>

            {/* Question Statement Card */}
            <Paper
              variant="outlined"
              sx={{
                p: 2.25,
                borderRadius: 2,
                bgcolor: (t) => varAlpha(t.vars.palette.primary.mainChannel, 0.02),
                borderColor: (t) => varAlpha(t.vars.palette.primary.mainChannel, 0.2),
                boxShadow: (t) =>
                  `0 4px 16px 0 ${varAlpha(t.vars.palette.primary.mainChannel, 0.05)}`,
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <Box
                sx={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: 4,
                  height: '100%',
                  bgcolor: 'primary.main',
                }}
              />
              <Stack spacing={1.25}>
                <Stack direction="row" alignItems="center" justifyContent="space-between">
                  <Chip
                    size="small"
                    icon={<Iconify icon="solar:notes-bold-duotone" width={14} />}
                    label={typeObj?.label || 'Question'}
                    color="primary"
                    variant="soft"
                    sx={{ fontWeight: 600, fontSize: '0.72rem' }}
                  />
                  {targetQuestion.createdAt && (
                    <Typography variant="caption" color="text.disabled">
                      {fDate(targetQuestion.createdAt, 'dd MMM yyyy')}
                    </Typography>
                  )}
                </Stack>
                <Typography
                  variant="subtitle1"
                  fontWeight={600}
                  sx={{
                    lineHeight: 1.6,
                    color: 'text.primary',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {targetQuestion.questionText || '—'}
                </Typography>
                {!!targetQuestion.tags?.length && (
                  <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ pt: 0.5 }}>
                    {targetQuestion.tags.map((tag: string) => (
                      <Chip
                        key={tag}
                        size="small"
                        label={`#${tag}`}
                        variant="outlined"
                        sx={{ fontSize: '0.72rem', height: 22 }}
                      />
                    ))}
                  </Stack>
                )}
              </Stack>
            </Paper>

            {/* Academic Classification Grid */}
            <Stack spacing={1}>
              <Typography
                variant="overline"
                color="text.secondary"
                sx={{ letterSpacing: 0.8, fontSize: '0.7rem' }}
              >
                Curriculum Hierarchy
              </Typography>
              <Grid container spacing={1.25}>
                <Grid size={6}>
                  <Box
                    sx={{
                      p: 1.5,
                      borderRadius: 1.5,
                      bgcolor: (t) => varAlpha(t.vars.palette.info.mainChannel, 0.06),
                      border: '1px solid',
                      borderColor: (t) => varAlpha(t.vars.palette.info.mainChannel, 0.16),
                    }}
                  >
                    <Stack direction="row" spacing={0.75} alignItems="center" mb={0.5}>
                      <Iconify icon="solar:buildings-2-bold-duotone" width={16} color="info.main" />
                      <Typography variant="caption" color="text.secondary">
                        Class
                      </Typography>
                    </Stack>
                    <Typography variant="body2" fontWeight={700} color="text.primary" noWrap>
                      {targetQuestion.standardName || targetQuestion.standard?.name || '—'}
                    </Typography>
                  </Box>
                </Grid>

                <Grid size={6}>
                  <Box
                    sx={{
                      p: 1.5,
                      borderRadius: 1.5,
                      bgcolor: (t) => varAlpha(t.vars.palette.primary.mainChannel, 0.06),
                      border: '1px solid',
                      borderColor: (t) => varAlpha(t.vars.palette.primary.mainChannel, 0.16),
                    }}
                  >
                    <Stack direction="row" spacing={0.75} alignItems="center" mb={0.5}>
                      <Iconify icon="solar:notebook-bold-duotone" width={16} color="primary.main" />
                      <Typography variant="caption" color="text.secondary">
                        Subject
                      </Typography>
                    </Stack>
                    <Typography variant="body2" fontWeight={700} color="text.primary" noWrap>
                      {targetQuestion.subjectName || targetQuestion.subject?.name || '—'}
                    </Typography>
                  </Box>
                </Grid>

                <Grid size={6}>
                  <Box
                    sx={{
                      p: 1.5,
                      borderRadius: 1.5,
                      bgcolor: (t) => varAlpha(t.vars.palette.warning.mainChannel, 0.06),
                      border: '1px solid',
                      borderColor: (t) => varAlpha(t.vars.palette.warning.mainChannel, 0.16),
                    }}
                  >
                    <Stack direction="row" spacing={0.75} alignItems="center" mb={0.5}>
                      <Iconify
                        icon="solar:bookmark-opened-bold-duotone"
                        width={16}
                        color="warning.main"
                      />
                      <Typography variant="caption" color="text.secondary">
                        Chapter
                      </Typography>
                    </Stack>
                    <Typography variant="body2" fontWeight={700} color="text.primary" noWrap>
                      {targetQuestion.chapterName ||
                        targetQuestion.chapter?.chapterName ||
                        targetQuestion.chapter?.name ||
                        '—'}
                    </Typography>
                  </Box>
                </Grid>

                <Grid size={6}>
                  <Box
                    sx={{
                      p: 1.5,
                      borderRadius: 1.5,
                      bgcolor: (t) => varAlpha(t.vars.palette.secondary.mainChannel, 0.06),
                      border: '1px solid',
                      borderColor: (t) => varAlpha(t.vars.palette.secondary.mainChannel, 0.16),
                    }}
                  >
                    <Stack direction="row" spacing={0.75} alignItems="center" mb={0.5}>
                      <Iconify
                        icon="solar:hashtag-bold-duotone"
                        width={16}
                        color="secondary.main"
                      />
                      <Typography variant="caption" color="text.secondary">
                        Topic
                      </Typography>
                    </Stack>
                    <Typography variant="body2" fontWeight={700} color="text.primary" noWrap>
                      {targetQuestion.topicName || targetQuestion.topic?.name || '—'}
                    </Typography>
                  </Box>
                </Grid>
              </Grid>
            </Stack>

            {/* Options List */}
            {!!targetQuestion.options?.length && (
              <Stack spacing={1}>
                <Typography
                  variant="overline"
                  color="text.secondary"
                  sx={{ letterSpacing: 0.8, fontSize: '0.7rem' }}
                >
                  Choice Options ({targetQuestion.options.length})
                </Typography>
                <Stack spacing={1}>
                  {targetQuestion.options.map((option, index: number) => {
                    const isCorrect = Boolean(option.isCorrect);
                    const letter = String.fromCharCode(65 + index);
                    return (
                      <Box
                        key={`${option.optionText}-${index}`}
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1.5,
                          p: 1.25,
                          borderRadius: 1.5,
                          border: '1px solid',
                          borderColor: isCorrect ? 'success.main' : 'divider',
                          bgcolor: (t) =>
                            isCorrect
                              ? varAlpha(t.vars.palette.success.mainChannel, 0.08)
                              : varAlpha(
                                  t.vars.palette.background.neutralChannel ||
                                    t.vars.palette.grey['500Channel'],
                                  0.04
                                ),
                          transition: 'all 0.2s',
                        }}
                      >
                        <Box
                          sx={{
                            width: 26,
                            height: 26,
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            bgcolor: isCorrect ? 'success.main' : 'action.selected',
                            color: isCorrect ? 'success.contrastText' : 'text.secondary',
                            flexShrink: 0,
                          }}
                        >
                          {letter}
                        </Box>
                        <Typography
                          variant="body2"
                          fontWeight={isCorrect ? 700 : 500}
                          color={isCorrect ? 'success.darker' : 'text.primary'}
                          sx={{ flex: 1 }}
                        >
                          {option.optionText || '—'}
                        </Typography>
                        {isCorrect && (
                          <Chip
                            size="small"
                            color="success"
                            icon={<Iconify icon="solar:check-circle-bold" width={14} />}
                            label="Correct"
                            sx={{ height: 22, fontWeight: 700, fontSize: '0.7rem' }}
                          />
                        )}
                      </Box>
                    );
                  })}
                </Stack>
              </Stack>
            )}

            {/* Answer Key */}
            {targetQuestion.answerKey && (
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: 1.5,
                  bgcolor: (t) => varAlpha(t.vars.palette.success.mainChannel, 0.08),
                  border: '1px solid',
                  borderColor: (t) => varAlpha(t.vars.palette.success.mainChannel, 0.24),
                }}
              >
                <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
                  <Iconify icon="solar:key-bold-duotone" width={18} color="success.main" />
                  <Typography variant="subtitle2" fontWeight={700} color="success.darker">
                    Answer Key
                  </Typography>
                </Stack>
                <Typography variant="body2" fontWeight={600} color="text.primary">
                  {targetQuestion.answerKey}
                </Typography>
              </Box>
            )}

            {/* Explanation / Marking Scheme */}
            {(targetQuestion.explanation || targetQuestion.markingScheme) && (
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: 1.5,
                  bgcolor: (t) => varAlpha(t.vars.palette.info.mainChannel, 0.06),
                  border: '1px solid',
                  borderColor: (t) => varAlpha(t.vars.palette.info.mainChannel, 0.2),
                }}
              >
                <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
                  <Iconify icon="solar:lightbulb-bolt-bold-duotone" width={18} color="info.main" />
                  <Typography variant="subtitle2" fontWeight={700} color="info.darker">
                    Explanation & Marking Scheme
                  </Typography>
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
                  {targetQuestion.explanation || targetQuestion.markingScheme}
                </Typography>
              </Box>
            )}

            {/* Learning outcome */}
            {targetQuestion.learningOutcome && (
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: 1.5,
                  bgcolor: (t) => varAlpha(t.vars.palette.secondary.mainChannel, 0.06),
                  border: '1px solid',
                  borderColor: (t) => varAlpha(t.vars.palette.secondary.mainChannel, 0.2),
                }}
              >
                <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
                  <Iconify
                    icon="solar:star-fall-minimalistic-2-bold-duotone"
                    width={18}
                    color="secondary.main"
                  />
                  <Typography variant="subtitle2" fontWeight={700} color="secondary.darker">
                    Learning Outcome
                  </Typography>
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  {targetQuestion.learningOutcome}
                </Typography>
              </Box>
            )}

            {/* Usage stats & Teacher Metadata */}
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ pt: 0.5 }}>
              <Chip
                size="small"
                variant="outlined"
                icon={<Iconify icon="solar:history-bold-duotone" width={14} />}
                label={`Times Used: ${targetQuestion.usedCount ?? 0}`}
                sx={{ fontSize: '0.75rem' }}
              />
              {(targetQuestion.createdByName || targetQuestion.createdByTeacher?.name) && (
                <Chip
                  size="small"
                  variant="outlined"
                  icon={<Iconify icon="solar:user-rounded-bold-duotone" width={14} />}
                  label={`Created by: ${targetQuestion.createdByName || targetQuestion.createdByTeacher?.name}`}
                  sx={{ fontSize: '0.75rem' }}
                />
              )}
            </Stack>
          </Stack>
        </Scrollbar>

        {/* Footer Actions */}
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{
            p: 2,
            flexShrink: 0,
            borderTop: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
          }}
        >
          <Button
            fullWidth
            variant="contained"
            size="small"
            onClick={() => onEdit(targetQuestion)}
            startIcon={<Iconify icon="solar:pen-bold" />}
            sx={{ height: 36 }}
          >
            Edit
          </Button>
          {(targetQuestion.status === 1 || targetQuestion.status === 4) && onSubmit && (
            <Button
              fullWidth
              variant="soft"
              color="info"
              size="small"
              onClick={() => onSubmit(targetQuestion.id)}
              startIcon={<Iconify icon="solar:plain-bold" />}
              sx={{ height: 36 }}
            >
              Submit
            </Button>
          )}
          <Button
            fullWidth
            variant="outlined"
            size="small"
            onClick={() => onDuplicate(targetQuestion)}
            startIcon={<Iconify icon="solar:copy-bold" />}
            sx={{ height: 36 }}
          >
            Duplicate
          </Button>
          <Tooltip title="Delete question">
            <IconButton
              color="error"
              size="small"
              onClick={() => onDelete(targetQuestion)}
              aria-label="Delete question"
              sx={{
                width: 36,
                height: 36,
                flexShrink: 0,
                border: '1px solid',
                borderColor: (t) => varAlpha(t.vars.palette.error.mainChannel, 0.24),
                bgcolor: (t) => varAlpha(t.vars.palette.error.mainChannel, 0.08),
                borderRadius: 1,
                '&:hover': {
                  bgcolor: (t) => varAlpha(t.vars.palette.error.mainChannel, 0.16),
                },
              }}
            >
              <Iconify icon="solar:trash-bin-trash-bold" width={18} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Stack>
    </Drawer>
  );
}

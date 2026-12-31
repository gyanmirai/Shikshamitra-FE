import { varAlpha } from 'src/theme/styles';
import { Label } from 'src/components/label';
import { fDate } from 'src/utils/format-time';
import { Iconify } from 'src/components/iconify';
import { Box, Card, Chip, Stack, Checkbox, Typography } from '@mui/material';

import { STATUS_COLOR, DIFFICULTY_COLOR } from './question-list';
import {
  STATUS_OPTIONS,
  DIFFICULTY_OPTIONS,
  QUESTION_TYPE_OPTIONS,
} from './question-bank-filter-labels';

import type { QuestionRow } from './question-list';

export default function QuestionCardsGrid({
  rows,
  selectedIds,
  density,
  onToggle,
  onPreview,
}: {
  rows: QuestionRow[];
  selectedIds: Set<string>;
  density: 'compact' | 'comfortable';
  onToggle: (id: string) => void;
  onPreview: (row: QuestionRow) => void;
}) {
  if (!rows.length) {
    return (
      <Card
        variant="outlined"
        sx={{
          p: 6,
          textAlign: 'center',
          borderRadius: 2,
          bgcolor: (theme) => varAlpha(theme.vars.palette.grey['500Channel'], 0.02),
        }}
      >
        <Stack alignItems="center" spacing={1.5}>
          <Box
            sx={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              bgcolor: (t) => varAlpha(t.vars.palette.primary.mainChannel, 0.08),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'primary.main',
            }}
          >
            <Iconify icon="solar:document-text-bold-duotone" width={32} />
          </Box>
          <Typography variant="subtitle1" fontWeight={700}>
            No questions found
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 360 }}>
            Adjust your scope filters above or create a new question to populate the question bank.
          </Typography>
        </Stack>
      </Card>
    );
  }

  return (
    <Stack spacing={1}>
      {rows.map((row, index) => {
        const isEligible = row.status === 1 || row.status === 4;
        const isSelected = selectedIds.has(row.id);
        const difficulty = DIFFICULTY_OPTIONS.find(
          (item) => item.value === Number(row.difficultyLevel)
        )?.label;
        const status = STATUS_OPTIONS.find((item) => item.value === Number(row.status));
        const questionType = QUESTION_TYPE_OPTIONS.find(
          (item) => item.value === Number(row.questionType)
        )?.label;
        const hierarchyText = [row.subjectName, row.chapterName, row.topicName]
          .filter(Boolean)
          .join(' › ');

        return (
          <Card
            key={row.id}
            variant="outlined"
            onClick={() => onPreview(row)}
            sx={{
              p: { xs: 1.5, sm: 1.75 },
              borderRadius: 1.5,
              cursor: 'pointer',
              borderColor: isSelected ? 'primary.main' : 'divider',
              bgcolor: isSelected
                ? (theme) => varAlpha(theme.vars.palette.primary.mainChannel, 0.04)
                : 'background.paper',
              boxShadow: isSelected ? (theme) => `0 0 0 1px ${theme.palette.primary.main}` : 'none',
              transition: 'all 0.2s ease',
              position: 'relative',
              overflow: 'hidden',
              '&:hover': {
                borderColor: isSelected ? 'primary.main' : 'text.disabled',
                bgcolor: (theme) =>
                  isSelected
                    ? varAlpha(theme.vars.palette.primary.mainChannel, 0.06)
                    : 'action.hover',
              },
            }}
          >
            {/* Left Status Indicator Stripe */}
            <Box
              sx={{
                position: 'absolute',
                top: 0,
                left: 0,
                bottom: 0,
                width: 3,
                bgcolor: (theme) => {
                  if (isSelected) return theme.palette.primary.main;
                  const statusColor = STATUS_COLOR[Number(row.status)];
                  if (!statusColor || statusColor === 'default') return theme.palette.divider;
                  return theme.palette[statusColor].main;
                },
              }}
            />

            <Stack
              direction={{ xs: 'column', md: 'row' }}
              alignItems={{ xs: 'flex-start', md: 'center' }}
              justifyContent="space-between"
              spacing={1.5}
            >
              {/* Left Info */}
              <Stack
                direction="row"
                spacing={1.25}
                alignItems="flex-start"
                sx={{ minWidth: 0, flex: 1 }}
              >
                {/* Checkbox */}
                <Box sx={{ pt: 0.25, flexShrink: 0 }}>
                  <Checkbox
                    size="small"
                    checked={isSelected}
                    disabled={!isEligible}
                    onClick={(event) => event.stopPropagation()}
                    onChange={() => onToggle(row.id)}
                    inputProps={{ 'aria-label': `Select question ${row.questionText}` }}
                    sx={{ p: 0.25 }}
                  />
                </Box>

                {/* Index Pill */}
                <Box
                  sx={{
                    width: 32,
                    height: 32,
                    borderRadius: 1,
                    display: { xs: 'none', sm: 'flex' },
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    bgcolor: (t) =>
                      isSelected
                        ? varAlpha(t.vars.palette.primary.mainChannel, 0.12)
                        : varAlpha(t.vars.palette.grey['500Channel'], 0.08),
                    color: isSelected ? 'primary.main' : 'text.secondary',
                    fontWeight: 600,
                    fontSize: '0.75rem',
                  }}
                >
                  #{index + 1}
                </Box>

                {/* Question Details */}
                <Stack spacing={0.5} sx={{ minWidth: 0, flex: 1 }}>
                  {/* Question Text */}
                  <Typography
                    variant="subtitle2"
                    fontWeight={600}
                    sx={{
                      lineHeight: 1.45,
                      color: 'text.primary',
                      display: '-webkit-box',
                      WebkitBoxOrient: 'vertical',
                      WebkitLineClamp: 2,
                      overflow: 'hidden',
                    }}
                  >
                    {row.questionText || '—'}
                  </Typography>

                  {/* Taxonomy / Hierarchy */}
                  <Stack
                    direction="row"
                    spacing={0.75}
                    alignItems="center"
                    flexWrap="wrap"
                    useFlexGap
                  >
                    {questionType && (
                      <Chip
                        size="small"
                        label={questionType}
                        variant="soft"
                        sx={{ height: 20, fontSize: '0.7rem', fontWeight: 500 }}
                      />
                    )}
                    {row.standardName && (
                      <Chip
                        size="small"
                        variant="outlined"
                        icon={<Iconify icon="solar:buildings-2-bold-duotone" width={12} />}
                        label={row.standardName}
                        sx={{ height: 20, fontSize: '0.7rem' }}
                      />
                    )}
                    {hierarchyText && (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 0.5,
                          maxWidth: { xs: '100%', md: 380 },
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <Iconify
                          icon="solar:notebook-bold-duotone"
                          width={13}
                          sx={{ flexShrink: 0 }}
                        />
                        {hierarchyText}
                      </Typography>
                    )}
                    {!!row.tags?.length && (
                      <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                        {row.tags.slice(0, 3).map((tag: string) => (
                          <Chip
                            key={tag}
                            size="small"
                            label={`#${tag}`}
                            variant="soft"
                            sx={{ height: 18, fontSize: '0.65rem', px: 0.25 }}
                          />
                        ))}
                      </Stack>
                    )}
                  </Stack>
                </Stack>
              </Stack>

              {/* Right Badges & Metrics */}
              <Stack
                direction="row"
                spacing={1.25}
                alignItems="center"
                justifyContent={{ xs: 'space-between', md: 'flex-end' }}
                sx={{
                  flexShrink: 0,
                  width: { xs: '100%', md: 'auto' },
                  pt: { xs: 0.75, md: 0 },
                  borderTop: { xs: '1px dashed', md: 'none' },
                  borderColor: 'divider',
                  pl: { xs: 4, md: 0 },
                }}
              >
                {/* Difficulty & Status */}
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <Label
                    variant="soft"
                    color={DIFFICULTY_COLOR[Number(row.difficultyLevel)] || 'default'}
                    sx={{ fontWeight: 600, fontSize: '0.72rem' }}
                  >
                    {difficulty || '—'}
                  </Label>
                  <Label
                    variant="soft"
                    color={STATUS_COLOR[Number(row.status)] || 'default'}
                    sx={{ fontWeight: 600, fontSize: '0.72rem' }}
                  >
                    {status?.label || '—'}
                  </Label>
                </Stack>

                {/* Marks */}
                <Typography
                  variant="caption"
                  sx={{
                    px: 1,
                    py: 0.35,
                    borderRadius: 0.75,
                    fontWeight: 700,
                    bgcolor: 'action.hover',
                    color: 'text.secondary',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {row.marks ?? '—'} mk
                </Typography>

                {/* Created Date */}
                {row.createdAt && (
                  <Typography
                    variant="caption"
                    color="text.disabled"
                    sx={{
                      minWidth: 70,
                      textAlign: 'right',
                      display: { xs: 'none', lg: 'block' },
                    }}
                  >
                    {fDate(row.createdAt, 'dd MMM yyyy')}
                  </Typography>
                )}
              </Stack>
            </Stack>
          </Card>
        );
      })}
    </Stack>
  );
}

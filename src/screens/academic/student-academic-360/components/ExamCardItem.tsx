import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { alpha, useTheme } from '@mui/material/styles';
import { Box, Chip, Stack, Button, Tooltip, Typography, IconButton } from '@mui/material';

import {
  type ExamItem,
  getStatusBadgeConfig,
  getParsedExamDetails,
  isExamGradingCompleted,
} from './exam-result-model';

function getExamIcon(exam: ExamItem): string {
  const typeStr = (exam.examType || exam.examName || '').toLowerCase();
  if (typeStr.includes('practical') || typeStr.includes('lab')) return 'mdi:flask-outline';
  if (typeStr.includes('oral') || typeStr.includes('viva') || typeStr.includes('speech'))
    return 'mdi:microphone-outline';
  if (typeStr.includes('assignment') || typeStr.includes('quiz'))
    return 'mdi:clipboard-text-outline';
  if (
    typeStr.includes('final') ||
    typeStr.includes('annual') ||
    typeStr.includes('term') ||
    typeStr.includes('board')
  )
    return 'mdi:trophy-outline';
  return 'mdi:file-document-outline';
}

// ─── Subcomponent for Individual Exam Card Item ──────────────────────────────

type ExamCardItemProps = {
  exam: ExamItem;
  innerRef?: ((node: HTMLDivElement | null) => void) | null;
  onOpenPreview: (exam: ExamItem) => void;
  onOpenResultModal: (exam: ExamItem) => void;
};

export function ExamCardItem({
  exam,
  innerRef,
  onOpenPreview,
  onOpenResultModal,
}: ExamCardItemProps) {
  const theme = useTheme();
  const statusBadge = getStatusBadgeConfig(exam);
  const isCompleted = isExamGradingCompleted(exam);
  const iconName = getExamIcon(exam);
  const examTitle = exam.examName || 'Exam';
  const details = getParsedExamDetails(exam);

  // Score text computation
  let scoreText = '—';
  if (statusBadge.label === 'Absent') {
    scoreText = 'AB';
  } else if (typeof exam.percentage === 'number') {
    scoreText = `${exam.percentage}%`;
  } else if (
    typeof exam.obtainedMarks === 'number' &&
    typeof exam.totalMarks === 'number' &&
    exam.totalMarks > 0
  ) {
    scoreText = `${exam.obtainedMarks} / ${exam.totalMarks}`;
  } else if (exam.score !== undefined && exam.score !== null) {
    scoreText = `${exam.score}%`;
  }

  const handleCardClick = () => {
    if (isCompleted) {
      onOpenResultModal(exam);
    } else {
      onOpenPreview(exam);
    }
  };

  return (
    <Box
      ref={innerRef}
      onClick={handleCardClick}
      sx={{
        p: 2,
        borderRadius: 1.75,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
        '&:hover': {
          bgcolor: 'action.hover',
          borderColor: isCompleted ? 'success.main' : 'primary.main',
          boxShadow: (t) => t.customShadows?.z1 || '0 2px 8px 0 rgba(0,0,0,0.06)',
          transform: 'translateY(-1px)',
        },
      }}
    >
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', md: 'center' }}
        gap={1.75}
      >
        {/* Left Side: Avatar Icon + Exam Header + Subjects + Schedule / Marks */}
        <Stack direction="row" spacing={1.75} alignItems="flex-start" sx={{ minWidth: 0, flex: 1 }}>
          {/* Avatar Icon */}
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: 1.5,
              display: 'grid',
              placeItems: 'center',
              bgcolor: isCompleted
                ? alpha(theme.palette.success.main, 0.1)
                : alpha(theme.palette.info.main, 0.1),
              color: isCompleted ? 'success.main' : 'info.main',
              flexShrink: 0,
              mt: 0.25,
            }}
          >
            <Iconify icon={iconName} width={24} />
          </Box>

          {/* Exam Details Stack */}
          <Stack spacing={0.75} sx={{ minWidth: 0, flex: 1 }}>
            {/* Title & Exam Type */}
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              <Typography
                variant="subtitle2"
                fontWeight={700}
                color="text.primary"
                sx={{ fontSize: '0.9375rem', lineHeight: 1.3 }}
              >
                {examTitle}
              </Typography>
              {exam.examType && (
                <Chip
                  size="small"
                  variant="outlined"
                  label={exam.examType}
                  sx={{
                    height: 20,
                    fontSize: 10.5,
                    fontWeight: 700,
                    borderColor: 'divider',
                    bgcolor: (t) => alpha(t.palette.text.primary, 0.04),
                  }}
                />
              )}
            </Stack>

            {/* Subjects Row */}
            {details.subjectSummary && (
              <Stack direction="row" spacing={0.75} alignItems="center">
                <Box
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 0.5,
                    color: 'text.secondary',
                  }}
                >
                  <Iconify
                    icon="mdi:book-open-page-variant-outline"
                    width={15}
                    sx={{ color: 'text.secondary', flexShrink: 0 }}
                  />
                  {details.allSubjectsTooltip ? (
                    <Tooltip title={details.allSubjectsTooltip} arrow placement="top">
                      <Typography
                        variant="body2"
                        sx={{
                          fontSize: 12.5,
                          fontWeight: 600,
                          color: 'text.primary',
                          cursor: 'help',
                        }}
                      >
                        {details.subjectSummary}
                      </Typography>
                    </Tooltip>
                  ) : (
                    <Typography
                      variant="body2"
                      sx={{ fontSize: 12.5, fontWeight: 600, color: 'text.primary' }}
                    >
                      {details.subjectSummary}
                    </Typography>
                  )}
                </Box>
              </Stack>
            )}

            {/* Metadata Row: Dates, Time & Total Marks */}
            <Stack
              direction="row"
              spacing={{ xs: 1.5, sm: 2 }}
              alignItems="center"
              flexWrap="wrap"
              sx={{ rowGap: 0.5, pt: 0.25 }}
            >
              {/* Date Information */}
              {details.startDateStr && (
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <Iconify
                    icon={
                      details.isDateRange
                        ? 'mdi:calendar-range-outline'
                        : 'mdi:calendar-blank-outline'
                    }
                    width={15}
                    sx={{ color: 'text.secondary', flexShrink: 0 }}
                  />
                  {details.isDateRange ? (
                    <Typography
                      variant="caption"
                      sx={{ color: 'text.secondary', fontSize: 11.5, fontWeight: 500 }}
                    >
                      <Box component="span" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                        Start:
                      </Box>{' '}
                      <Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>
                        {details.startDateStr}
                      </Box>
                      {' — '}
                      <Box component="span" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                        End:
                      </Box>{' '}
                      <Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>
                        {details.endDateStr}
                      </Box>
                    </Typography>
                  ) : (
                    <Typography
                      variant="caption"
                      sx={{ color: 'text.secondary', fontSize: 11.5, fontWeight: 500 }}
                    >
                      <Box component="span" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                        Date:
                      </Box>{' '}
                      <Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>
                        {details.startDateStr}
                      </Box>
                    </Typography>
                  )}
                </Stack>
              )}

              {/* Time Information */}
              {details.timeStr && (
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <Iconify
                    icon="mdi:clock-outline"
                    width={15}
                    sx={{ color: 'text.secondary', flexShrink: 0 }}
                  />
                  <Typography
                    variant="caption"
                    sx={{ color: 'text.secondary', fontSize: 11.5, fontWeight: 500 }}
                  >
                    <Box component="span" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                      Time:
                    </Box>{' '}
                    <Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>
                      {details.timeStr}
                    </Box>
                  </Typography>
                </Stack>
              )}

              {/* Total Marks */}
              {details.totalMarksStr && (
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <Iconify
                    icon="mdi:certificate-outline"
                    width={15}
                    sx={{ color: 'text.secondary', flexShrink: 0 }}
                  />
                  <Typography
                    variant="caption"
                    sx={{ color: 'text.secondary', fontSize: 11.5, fontWeight: 500 }}
                  >
                    <Box component="span" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                      Total Marks:
                    </Box>{' '}
                    <Box component="span" sx={{ color: 'text.primary', fontWeight: 700 }}>
                      {details.totalMarksStr}
                    </Box>
                  </Typography>
                </Stack>
              )}
            </Stack>
          </Stack>
        </Stack>

        {/* Right Side: Score / Scheduled Info, Status Badge & Actions */}
        <Stack
          direction="row"
          spacing={1.5}
          alignItems="center"
          justifyContent={{ xs: 'space-between', md: 'flex-end' }}
          sx={{
            width: { xs: '100%', md: 'auto' },
            flexShrink: 0,
            pt: { xs: 1, md: 0 },
            borderTop: { xs: '1px dashed', md: 'none' },
            borderColor: 'divider',
          }}
        >
          {/* Score display for completed, Neutral Date for upcoming */}
          <Box sx={{ textAlign: { xs: 'left', md: 'right' }, minWidth: { xs: 'auto', md: 80 } }}>
            {isCompleted ? (
              <>
                <Typography variant="subtitle2" fontWeight={800} color="text.primary">
                  {scoreText}
                </Typography>
                <Stack
                  direction="row"
                  spacing={0.75}
                  justifyContent={{ xs: 'flex-start', md: 'flex-end' }}
                >
                  {exam.grade && (
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: 11 }}>
                      Grade {exam.grade}
                    </Typography>
                  )}
                  {exam.rank && (
                    <Typography
                      variant="caption"
                      color="primary.main"
                      fontWeight={700}
                      sx={{ fontSize: 11 }}
                    >
                      Rank #{exam.rank}
                    </Typography>
                  )}
                </Stack>
              </>
            ) : (
              <>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  fontWeight={600}
                  display="block"
                >
                  Scheduled
                </Typography>
                <Typography variant="subtitle2" fontWeight={700} color="text.primary">
                  {details.startDateStr || 'TBD'}
                </Typography>
              </>
            )}
          </Box>

          {/* Status Label Badge */}
          <Label
            color={statusBadge.color}
            variant="soft"
            sx={{ fontWeight: 700, minWidth: 80, textAlign: 'center' }}
          >
            {statusBadge.label}
          </Label>

          {/* View Exam Details Icon Button */}
          <Tooltip title="View Exam Details" arrow placement="top">
            <IconButton
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPreview(exam);
              }}
              sx={{
                p: 0.75,
                borderRadius: 1,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.neutral',
                color: 'text.secondary',
                transition: 'all 0.15s ease',
                '&:hover': {
                  bgcolor: 'primary.softBg',
                  borderColor: 'primary.main',
                  color: 'primary.main',
                  transform: 'scale(1.05)',
                },
              }}
            >
              <Iconify icon={GlobalIcons.eye} width={18} height={18} />
            </IconButton>
          </Tooltip>

          {/* View Result button for completed exams */}
          {isCompleted && (
            <Button
              size="small"
              variant="soft"
              color="primary"
              startIcon={<Iconify icon="mdi:chart-box-outline" width={16} />}
              endIcon={<Iconify icon="mdi:chevron-right" width={16} />}
              onClick={(e) => {
                e.stopPropagation();
                onOpenResultModal(exam);
              }}
              sx={{
                fontWeight: 700,
                textTransform: 'none',
                fontSize: 12,
                px: 1.25,
                whiteSpace: 'nowrap',
              }}
            >
              View result
            </Button>
          )}
        </Stack>
      </Stack>
    </Box>
  );
}

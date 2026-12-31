'use client';

import { Label } from 'src/components/label';
import { alpha } from '@mui/material/styles';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { useId, useRef, useMemo, useState, useEffect, useCallback } from 'react';
import StudentDetailsDialog from 'src/screens/examination/resultCreation/StudentDetailsDialog';
import ScheduleExamPreviewDrawer from 'src/screens/examination/scheduleExam/components/ScheduleExamPreviewDrawer';
import {
  Box,
  Tab,
  Card,
  Chip,
  Tabs,
  Alert,
  Stack,
  Button,
  Divider,
  TextField,
  Typography,
  DialogActions,
  InputAdornment,
  CircularProgress,
} from '@mui/material';

import { ExamCardItem } from './ExamCardItem';
import { ExamListSkeleton } from './ExamListSkeleton';
import { Academic360EmptyState } from './Academic360EmptyState';
import { getStudentId, getRecordedExamPercentage } from '../types';
import { Academic360SectionHeader } from './Academic360SectionHeader';
import { type ExamItem, isExamGradingCompleted } from './exam-result-model';

import type { Academic360StudentRow } from '../types';
import type { Academic360DetailFilters } from '../hooks/useStudentAcademic360Detail';

export {
  type ExamItem,
  getStatusBadgeConfig,
  getParsedExamDetails,
  getExamStatusCategory,
  isExamGradingCompleted,
  type ParsedExamDetails,
  type ExamStatusCategory,
} from './exam-result-model';

type ExamsResultsDashboardCardProps = {
  exams?: ExamItem[];
  isLoading?: boolean;
  isError?: boolean;
  student?: Academic360StudentRow | null;
  fullView?: boolean;
  onRetry?: () => void;
  onViewAll?: () => void;
  filters?: Academic360DetailFilters;
  onFilterChange?: (filters: Partial<Academic360DetailFilters>) => void;
  summary?: { total: number; upcoming: number; completed: number; average: number | null };
};

const PAGE_SIZE = 6;

// ─── Main Exams & Results Component ──────────────────────────────────────────

export function ExamsResultsDashboardCard({
  exams = [],
  isLoading = false,
  isError = false,
  student,
  fullView = false,
  onRetry,
  onViewAll,
  filters,
  onFilterChange,
  summary,
}: ExamsResultsDashboardCardProps) {
  const [localStatusTab, setLocalStatusTab] = useState<'all' | 'upcoming' | 'completed'>('all');
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const activeStatusTab = filters?.examStatus ?? localStatusTab;
  const panelId = useId();
  const activeTabId = `${panelId}-${activeStatusTab}`;
  const loadingLabel =
    activeStatusTab === 'all' ? 'Loading exams…' : `Loading ${activeStatusTab} exams…`;
  const showMetrics = Boolean(summary) || (!isLoading && !isError);
  const searchQuery = filters?.examSearch ?? localSearchQuery;
  const setActiveStatusTab = (examStatus: 'all' | 'upcoming' | 'completed') =>
    onFilterChange ? onFilterChange({ examStatus }) : setLocalStatusTab(examStatus);
  const setSearchQuery = (examSearch: string) =>
    onFilterChange ? onFilterChange({ examSearch }) : setLocalSearchQuery(examSearch);
  const [activeModalExam, setActiveModalExam] = useState<ExamItem | null>(null);
  const resultExamId = activeModalExam?.examId || activeModalExam?.id;
  const resultStudentId = student ? getStudentId(student) : activeModalExam?.studentId;
  const [previewExam, setPreviewExam] = useState<ExamItem | null>(null);
  const [showAllDialog, setShowAllDialog] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const handleOpenPreviewDrawer = (exam: ExamItem) => {
    setPreviewExam({
      ...exam,
      standardName: exam.standardName || student?.standardName || student?.standard,
      standard: exam.standard || student?.standard || student?.standardName,
      standardId: exam.standardId || student?.standardId,
      divisionName: exam.divisionName || student?.divisionName || student?.division,
      division: exam.division || student?.division || student?.divisionName,
      divisionId: exam.divisionId || student?.divisionId,
      divisions:
        exam.divisions ||
        (student?.divisionName || student?.division
          ? [student.divisionName || student.division]
          : []),
    });
  };

  // Deduplicate and enrich exams
  const deduplicatedExams = useMemo(() => {
    const map = new Map<string, ExamItem>();
    exams.forEach((exam) => {
      const key =
        exam.id ||
        exam.examId ||
        `${(exam.examName || '').trim().toLowerCase()}_${(exam.subjectName || '').trim().toLowerCase()}_${exam.examDate || ''}`;
      if (!map.has(key)) {
        map.set(key, exam);
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      const dateA = a.examDate ? new Date(a.examDate).getTime() : 0;
      const dateB = b.examDate ? new Date(b.examDate).getTime() : 0;
      return dateB - dateA;
    });
  }, [exams]);

  // Metrics summary
  const metrics = useMemo(() => {
    if (summary) return { ...summary, published: summary.upcoming };
    let upcomingCount = 0;
    let completedCount = 0;
    let totalScoreSum = 0;
    let scoreCount = 0;

    deduplicatedExams.forEach((exam) => {
      const isCompleted = isExamGradingCompleted(exam);
      if (!isCompleted) {
        upcomingCount += 1;
      } else {
        completedCount += 1;
        const score = getRecordedExamPercentage(exam);
        if (score !== null) {
          totalScoreSum += score;
          scoreCount += 1;
        } else if (
          exam.resultAvailable === undefined &&
          exam.resultStatus?.toLowerCase() !== 'absent' &&
          typeof exam.obtainedMarks === 'number' &&
          typeof exam.totalMarks === 'number' &&
          exam.totalMarks > 0
        ) {
          totalScoreSum += (exam.obtainedMarks / exam.totalMarks) * 100;
          scoreCount += 1;
        } else if (exam.resultAvailable === undefined && typeof exam.score === 'number') {
          totalScoreSum += exam.score;
          scoreCount += 1;
        }
      }
    });

    const average = scoreCount > 0 ? Math.round(totalScoreSum / scoreCount) : null;

    return {
      total: deduplicatedExams.length,
      upcoming: upcomingCount,
      published: upcomingCount,
      completed: completedCount,
      average,
    };
  }, [deduplicatedExams, summary]);

  // Filtered exams according to active status tab and search
  const filteredExams = useMemo(
    () =>
      filters
        ? deduplicatedExams
        : deduplicatedExams.filter((exam) => {
            const isCompleted = isExamGradingCompleted(exam);

            // Status tab check
            if (activeStatusTab === 'upcoming' && isCompleted) return false;
            if (activeStatusTab === 'completed' && !isCompleted) return false;

            // Search query check
            if (searchQuery.trim()) {
              const query = searchQuery.toLowerCase().trim();
              const examName = (exam.examName || '').toLowerCase();
              const subjectName = (exam.subjectName || '').toLowerCase();
              const subjectsStr = (exam.subjects || [])
                .map((s) => s.subjectName || '')
                .join(' ')
                .toLowerCase();
              const examType = (exam.examType || '').toLowerCase();
              return (
                examName.includes(query) ||
                subjectName.includes(query) ||
                subjectsStr.includes(query) ||
                examType.includes(query)
              );
            }

            return true;
          }),
    [deduplicatedExams, activeStatusTab, searchQuery, filters]
  );

  // Reset pagination on filter or tab change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [activeStatusTab, searchQuery]);

  const hasMore = visibleCount < filteredExams.length;

  // Infinite scroll observer for loading exams on scroll
  const observer = useRef<IntersectionObserver | null>(null);
  const lastExamRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (!fullView) return;
      if (observer.current) observer.current.disconnect();
      if (!node || !hasMore) return;
      observer.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasMore) {
          setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredExams.length));
        }
      });
      observer.current.observe(node);
    },
    [fullView, hasMore, filteredExams.length]
  );

  const visibleExams = useMemo(() => {
    if (!fullView) {
      return filteredExams.slice(0, 4);
    }
    return filteredExams.slice(0, visibleCount);
  }, [filteredExams, fullView, visibleCount]);

  const handleOpenExamModal = (exam: ExamItem) => {
    setActiveModalExam(exam);
  };

  const handleCloseExamModal = () => {
    setActiveModalExam(null);
  };

  return (
    <>
      <Card
        variant="outlined"
        sx={{
          p: { xs: 1.5, sm: 2 },
          borderRadius: 2,
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        <Stack spacing={2}>
          {/* HEADER SECTION */}
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            flexWrap="wrap"
            gap={1.5}
          >
            <Box sx={{ flex: { xs: '1 1 100%', sm: 1 }, minWidth: 0 }}>
              <Academic360SectionHeader
                icon={GlobalIcons.rubricFile}
                title="Exams & Performance"
                description="Exam schedules, timetable details and student evaluation results by status."
              />
            </Box>

            <Stack
              direction="row"
              gap={1.5}
              alignItems="center"
              justifyContent="flex-end"
              flexWrap="wrap"
              sx={{ ml: 'auto', '&:empty': { display: 'none' } }}
            >
              {showMetrics && (
                <Label color="primary" variant="soft" sx={{ fontWeight: 600 }}>
                  {`${metrics.total} Total Exams`}
                </Label>
              )}

              {showMetrics && metrics.average !== null && (
                <Box
                  sx={{
                    py: 0.6,
                    px: 1.5,
                    borderRadius: 1.5,
                    bgcolor: (theme) => alpha(theme.palette.warning.main, 0.1),
                    border: '1px solid',
                    borderColor: (theme) => alpha(theme.palette.warning.main, 0.3),
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                  }}
                >
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      fontWeight={600}
                      display="block"
                      sx={{ fontSize: 10, lineHeight: 1.1 }}
                    >
                      Average Score
                    </Typography>
                    <Typography
                      variant="subtitle2"
                      fontWeight={800}
                      color="warning.dark"
                      sx={{ lineHeight: 1.2 }}
                    >
                      {metrics.average}%
                    </Typography>
                  </Box>
                  <Iconify icon="mdi:trending-up" width={20} color="warning.main" />
                </Box>
              )}

              {!fullView && deduplicatedExams.length > 4 && (
                <Button
                  size="small"
                  variant="text"
                  color="primary"
                  endIcon={<Iconify icon="mdi:arrow-right" width={16} />}
                  onClick={() => {
                    if (onViewAll) onViewAll();
                    else setShowAllDialog(true);
                  }}
                  sx={{ fontWeight: 600, textTransform: 'none' }}
                >
                  View All
                </Button>
              )}
            </Stack>
          </Stack>

          <Divider />

          {/* STATUS FILTER TABS & SEARCH BAR */}
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'stretch', sm: 'center' }}
            spacing={1.5}
          >
            <Tabs
              aria-label="Exam status"
              value={activeStatusTab}
              onChange={(_e, val) => setActiveStatusTab(val)}
              sx={{
                minHeight: 36,
                '& .MuiTabs-flexContainer': {
                  gap: 0.75,
                },
                '& .MuiTab-root': {
                  minHeight: 36,
                  minWidth: 0,
                  py: 0.5,
                  px: 1,
                  mr: 0,
                  textTransform: 'none',
                  fontWeight: 600,
                  fontSize: 13,
                },
              }}
            >
              <Tab
                id={`${panelId}-all`}
                aria-controls={panelId}
                value="all"
                label={
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <span>All</span>
                    {showMetrics && (
                      <Chip
                        size="small"
                        label={metrics.total}
                        sx={{ height: 18, fontSize: 10, fontWeight: 700 }}
                      />
                    )}
                  </Stack>
                }
              />
              <Tab
                id={`${panelId}-upcoming`}
                aria-controls={panelId}
                value="upcoming"
                label={
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <span>Upcoming</span>
                    {showMetrics && (
                      <Label
                        color="info"
                        variant="soft"
                        sx={{ height: 18, fontSize: 10, fontWeight: 700, px: 0.75 }}
                      >
                        {metrics.upcoming}
                      </Label>
                    )}
                  </Stack>
                }
              />
              <Tab
                id={`${panelId}-completed`}
                aria-controls={panelId}
                value="completed"
                label={
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <span>Completed</span>
                    {showMetrics && (
                      <Label
                        color="success"
                        variant="soft"
                        sx={{ height: 18, fontSize: 10, fontWeight: 700, px: 0.75 }}
                      >
                        {metrics.completed}
                      </Label>
                    )}
                  </Stack>
                }
              />
            </Tabs>

            <TextField
              size="small"
              placeholder="Search exam or subject..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              slotProps={{
                htmlInput: { 'aria-label': 'Search exam or subject' },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Iconify icon="mdi:magnify" width={18} color="text.secondary" />
                    </InputAdornment>
                  ),
                },
              }}
              sx={{ minWidth: { xs: '100%', sm: 220 } }}
            />
          </Stack>

          <Box
            role="status"
            sx={{
              position: 'absolute',
              width: '1px',
              height: '1px',
              overflow: 'hidden',
              clipPath: 'inset(50%)',
              whiteSpace: 'nowrap',
            }}
          >
            {isLoading ? loadingLabel : ''}
          </Box>
          <Box id={panelId} role="tabpanel" aria-labelledby={activeTabId} aria-busy={isLoading}>
            {isLoading ? (
              <ExamListSkeleton />
            ) : isError ? (
              <Alert
                severity="error"
                variant="outlined"
                action={
                  onRetry && (
                    <Button
                      size="small"
                      variant="outlined"
                      color="inherit"
                      onClick={onRetry}
                      startIcon={<Iconify icon={GlobalIcons.refresh} width={16} />}
                    >
                      Retry
                    </Button>
                  )
                }
              >
                Unable to load exams.
              </Alert>
            ) : visibleExams.length > 0 ? (
              <Stack spacing={1.25}>
                {visibleExams.map((exam, index) => {
                  const isLastItem = index === visibleExams.length - 1;
                  const key =
                    exam.id ||
                    exam.examId ||
                    `${exam.examName || 'exam'}-${exam.startDate || exam.examDate || ''}-${index}`;

                  return (
                    <ExamCardItem
                      key={key}
                      exam={exam}
                      innerRef={isLastItem ? lastExamRef : null}
                      onOpenPreview={handleOpenPreviewDrawer}
                      onOpenResultModal={handleOpenExamModal}
                    />
                  );
                })}

                {/* Scroll Pagination Spinner / End indicator for fullView */}
                {fullView && hasMore && (
                  <Stack alignItems="center" justifyContent="center" sx={{ py: 2 }}>
                    <CircularProgress size={24} thickness={4} />
                  </Stack>
                )}

                {fullView && !hasMore && filteredExams.length > PAGE_SIZE && (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ textAlign: 'center', py: 1.5, display: 'block', fontWeight: 500 }}
                  >
                    All {filteredExams.length} exams loaded
                  </Typography>
                )}

                {/* Compact view view-all button */}
                {!fullView && filteredExams.length > 4 && (
                  <Button
                    fullWidth
                    size="small"
                    variant="outlined"
                    color="inherit"
                    onClick={() => {
                      if (onViewAll) onViewAll();
                      else setShowAllDialog(true);
                    }}
                    endIcon={<Iconify icon="mdi:arrow-right" width={16} />}
                    sx={{ mt: 1, textTransform: 'none', fontWeight: 600 }}
                  >
                    View all {filteredExams.length} exams
                  </Button>
                )}
              </Stack>
            ) : (
              <Academic360EmptyState
                title={
                  searchQuery
                    ? 'No matching exams found'
                    : activeStatusTab === 'upcoming'
                      ? 'No upcoming exams'
                      : activeStatusTab === 'completed'
                        ? 'No completed exams'
                        : 'No exams scheduled'
                }
                description={
                  searchQuery
                    ? `No exams found matching "${searchQuery}". Try a different keyword.`
                    : activeStatusTab === 'upcoming'
                      ? 'There are no active or upcoming exams currently scheduled.'
                      : activeStatusTab === 'completed'
                        ? 'No examination results have been completed or published yet.'
                        : 'Upcoming exams and results will appear here as soon as they are configured.'
                }
                compact
              />
            )}
          </Box>
        </Stack>
      </Card>

      {/* SCHEDULE EXAM PREVIEW DRAWER */}
      <ScheduleExamPreviewDrawer
        open={Boolean(previewExam)}
        exam={previewExam}
        onClose={() => setPreviewExam(null)}
      />

      {/* COMPLETED EXAM DIALOG */}
      {activeModalExam &&
        isExamGradingCompleted(activeModalExam) &&
        resultExamId &&
        resultStudentId && (
          <StudentDetailsDialog
            onClose={handleCloseExamModal}
            studentId={resultStudentId}
            examId={resultExamId}
            examName={activeModalExam.examName}
          />
        )}

      {/* ALL EXAMS POPUP (When opened from compact view) */}
      {showAllDialog && (
        <CustomDialog
          open={showAllDialog}
          handleClose={() => setShowAllDialog(false)}
          title={
            <Box display="flex" flexDirection="row" gap={1} alignItems="center" component="span">
              <Iconify icon="mdi:trophy-outline" width={20} color="primary.main" />
              <Box component="span" sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
                All Student Exams ({deduplicatedExams.length})
              </Box>
            </Box>
          }
          maxWidth="md"
        >
          <DialogScrollContent>
            <Stack spacing={1.25} sx={{ py: 1 }}>
              {deduplicatedExams.map((exam, index) => {
                const key =
                  exam.id ||
                  exam.examId ||
                  `${exam.examName || 'exam'}-${exam.startDate || exam.examDate || ''}-${index}`;

                return (
                  <ExamCardItem
                    key={key}
                    exam={exam}
                    onOpenPreview={(ex) => {
                      setShowAllDialog(false);
                      handleOpenPreviewDrawer(ex);
                    }}
                    onOpenResultModal={(ex) => {
                      setShowAllDialog(false);
                      handleOpenExamModal(ex);
                    }}
                  />
                );
              })}
            </Stack>
          </DialogScrollContent>
          <DialogActions>
            <Button
              startIcon={<Iconify icon={GlobalIcons.cancel} />}
              onClick={() => setShowAllDialog(false)}
              variant="outlined"
              size="small"
            >
              Close
            </Button>
          </DialogActions>
        </CustomDialog>
      )}
    </>
  );
}

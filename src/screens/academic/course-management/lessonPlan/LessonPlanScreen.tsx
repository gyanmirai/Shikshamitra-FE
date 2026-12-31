'use client';

import dayjs from 'dayjs';
import { Label } from 'src/components/label';
import { alpha } from '@mui/material/styles';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionCard } from 'src/components/form-section-card';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { AcademicDateTimePicker as DateTimePicker } from 'src/components/academic-date-picker';
import {
  Box,
  Chip,
  Stack,
  Alert,
  Paper,
  Button,
  TextField,
  Typography,
  DialogActions,
} from '@mui/material';

import { todayIso } from './lessonPlanData';
import { useLessonColumns } from './useLessonColumns';
import { LessonLogsTab } from './components/LessonLogsTab';
import { ReviewQueueTab } from './components/ReviewQueueTab';
import DailyTimelineTab from './components/DailyTimelineTab';
import TeachingKpiCards from './components/TeachingKpiCards';
import SubmitDiaryModal from './components/SubmitDiaryModal';
import AddLessonPlanModal from './components/AddLessonPlanModal';
import { LessonLogHeatmapTab } from './components/LessonLogHeatmapTab';
import AiLessonBuilderDrawer from './components/AiLessonBuilderDrawer';
import LessonDiaryDetailsDrawer from './components/LessonDiaryDetailsDrawer';
import { getPlannedSlotTime, QUICK_FILTER_LABELS } from './lesson-presentation';
import {
  LESSON_PLAN_TABS,
  canShowLessonPlanTab,
  LessonPlanNavigationTabs,
} from './components/LessonPlanNavigationTabs';

const LessonPlanScreen = () => {
  const lessonColumns = useLessonColumns();

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: { md: 1 },
        minHeight: 0,
        minWidth: 0,
        overflow: { md: 'hidden' },
      }}
    >
      {/* Sticky Top Header Area */}
      <Box sx={{ flexShrink: 0 }}>
        <CustomBreadcrumbs
          heading="Lesson Plan / Teacher Diary"
          description="Plan lessons, record daily teaching evidence, review diary submissions, and track syllabus progress in one place."
          links={[
            { name: 'Academics', href: '/academic/dashboard' },
            { name: 'Curriculum', href: '/academic/curriculumSubjects' },
            { name: 'Lesson Plan / Teacher Diary' },
          ]}
        />

        {/* Tab Navigation & Filters */}
        <Paper
          variant="outlined"
          sx={{
            mb: 1,
            px: 1,
            py: 0.5,
            display: 'flex',
            alignItems: { xs: 'stretch', sm: 'center' },
            justifyContent: 'space-between',
            flexDirection: { xs: 'column', sm: 'row' },
            gap: 1,
            borderRadius: 2,
            boxShadow: 'none',
          }}
        >
          <LessonPlanNavigationTabs
            value={lessonColumns.activeTab}
            idPrefix={lessonColumns.tabIds}
            canView={lessonColumns.canView}
            canViewHeatmap={lessonColumns.canViewHeatmap}
            canReviewSubmissions={lessonColumns.canReviewSubmissions}
            pendingReviewCount={lessonColumns.pendingReviewCount}
            getHref={lessonColumns.getWorkspaceHref}
          />

          {!lessonColumns.isLessonLogTab && !lessonColumns.hasClassPlanLink && (
            <TeachingKpiCards
              lessonPlans={lessonColumns.lessonPlans}
              diaryEntries={lessonColumns.diaryEntries}
              counts={lessonColumns.workspace.summary?.quickCounts}
              onCardClick={(key) => {
                if (key === 'pending_approvals') {
                  if (lessonColumns.canReviewSubmissions) {
                    lessonColumns.setReviewStatusFilter('pending');
                    lessonColumns.setActiveTab('reviewQueue');
                  } else {
                    lessonColumns.setQuickFilter('pending_approval');
                    lessonColumns.setActiveTab('lessonList');
                  }
                } else if (key === 'missed_lessons') {
                  lessonColumns.setQuickFilter('missed_lessons');
                  lessonColumns.setActiveTab('lessonList');
                } else if (key === 'syllabus_delay') {
                  lessonColumns.setQuickFilter('delayed_progress');
                  lessonColumns.setActiveTab('lessonList');
                }
              }}
            />
          )}
        </Paper>
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <Box
          key={lessonColumns.activeTab}
          role="tabpanel"
          id={`${lessonColumns.tabIds}-${lessonColumns.activeTab}-panel`}
          aria-labelledby={`${lessonColumns.tabIds}-${lessonColumns.activeTab}-tab`}
          sx={{
            display: 'flex',
            flex: 1,
            flexDirection: 'column',
            minHeight: 0,
            minWidth: 0,
            overflow: {
              md:
                lessonColumns.activeTab === 'dailyTimeline' ||
                lessonColumns.activeTab === 'lessonLogs'
                  ? 'auto'
                  : 'hidden',
            },
          }}
        >
          {lessonColumns.activeTab === 'dailyTimeline' && (
            <DailyTimelineTab
              selectedDate={lessonColumns.selectedDate}
              onChangeDate={(newDate) => {
                if (newDate?.isValid()) {
                  lessonColumns.setSelectedDate(newDate.startOf('day'));
                }
              }}
              slots={
                lessonColumns.isReconciledTimelineBusy ? [] : lessonColumns.reconciledTimelineSlots
              }
              isLoading={lessonColumns.isReconciledTimelineBusy}
              hasError={lessonColumns.isTimelineError}
              onRetry={() => lessonColumns.refetchTimeline()}
              onAddLesson={(date, prefill) => {
                lessonColumns.setEditPlan(null);
                lessonColumns.setPrefillDate(date ?? null);
                lessonColumns.setTimelinePrefill({
                  ...(prefill ?? {}),
                  plannedDate: date ?? dayjs(todayIso),
                  teacherId: lessonColumns.currentTeacherOption?.value || '',
                  teacherName: lessonColumns.currentTeacherOption?.label || '',
                });
                lessonColumns.setLessonModalOpen(true);
              }}
              onViewDetails={lessonColumns.openDetails}
              onEditLesson={(plan) => {
                lessonColumns.openEditLesson({
                  id: plan.id || plan.Id || '',
                  academicYear: plan.academicYear || '2026-27',
                  teacherId: plan.teacherId || '',
                  teacherName: plan.teacherName || '',
                  classId: plan.classId || plan.standardId || '',
                  className: plan.className || plan.standardName || '',
                  divisionId: plan.divisionId || '',
                  divisionName: plan.divisionName || '',
                  subjectId: plan.subjectId || '',
                  subjectName: plan.subjectName || '',
                  chapterId: plan.chapterId || '',
                  chapterName: plan.chapterName || '',
                  plannedDate: plan.plannedDate || todayIso,
                  timetableSlotId: plan.timetableSlotId,
                  periodId: plan.timetableSlotId || 'Manual',
                  period: plan.period || (plan.timetableSlotId ? 'Period 1' : 'Manual'),
                  plannedTime: plan.plannedTime || getPlannedSlotTime(plan),
                  topic: plan.topic || '',
                  learningObjective: plan.learningObjective || '',
                  teachingMethod: plan.teachingMethod || 'ExplanationBoardWork',
                  resourcesRequired: plan.resourcesRequired || '',
                  plannedCompletionPercentage: plan.plannedCompletionPercentage || 0,
                  planStatus: plan.planStatus || plan.status || 'Draft',
                  status: plan.status || plan.planStatus || 'Draft',
                  diaryStatus: plan.diaryStatus || 'NotSubmitted',
                  approvalStatus: plan.status === 'Approved' ? 'Approved' : 'Pending',
                  reviewStatus: plan.status === 'Approved' ? 'Plan Approved' : 'Draft',
                  reviewRemarks: plan.reviewRemarks,
                  actualCompletionPercentage: plan.plannedCompletionPercentage || 0,
                  existingChapterProgress: 0,
                  source: plan.source || 'Manual',
                  isAiGenerated: plan.source === 'AiGenerated' || Boolean(plan.isAiGenerated),
                  executionStatus: 'OnTrack',
                  standardId: plan.standardId || plan.classId || '',
                });
              }}
              onSubmitDiary={lessonColumns.openDiary}
              onSubmitPlan={lessonColumns.submitPlan}
              onCreateLesson={lessonColumns.handleSaveLesson}
              onCreateHomework={lessonColumns.openHomeworkFromPlan}
              academicYearId={lessonColumns.currentYear?.id}
              academicYearName={lessonColumns.currentYear?.name || ''}
              teacherId={
                lessonColumns.timelineData?.teacherId ||
                lessonColumns.currentTeacherOption?.value ||
                ''
              }
              teacherName={lessonColumns.currentTeacherOption?.label || ''}
              lessonPlans={lessonColumns.lessonPlans}
              canView={lessonColumns.canView}
              canManage={lessonColumns.canAdd}
            />
          )}

          {lessonColumns.hasClassPlanLink && (
            <Box sx={{ px: 1, pb: 1 }}>
              <Chip
                label={
                  lessonColumns.linkedClassName
                    ? `${lessonColumns.classPlanLabel} · ${lessonColumns.linkedClassName}`
                    : lessonColumns.classPlanLabel
                }
                size="small"
                aria-label={
                  lessonColumns.wantsOverduePlans
                    ? 'Clear overdue lesson plan filter'
                    : 'Clear weekly lesson plan filter'
                }
                onDelete={lessonColumns.clearClassPlanFilter}
              />
            </Box>
          )}

          {lessonColumns.activeTab === 'lessonList' &&
            !lessonColumns.hasClassPlanLink &&
            lessonColumns.quickFilter && (
              <Box sx={{ px: 1, pb: 1 }}>
                <Chip
                  label={QUICK_FILTER_LABELS[lessonColumns.quickFilter]}
                  size="small"
                  onDelete={() => lessonColumns.setQuickFilter(null)}
                />
              </Box>
            )}

          {lessonColumns.hasClassPlanLink && !lessonColumns.classPlanScope && (
            <Alert severity="error">
              This lesson plan link has an invalid academic scope or date.
            </Alert>
          )}

          {lessonColumns.activeTab === 'lessonList' &&
            (!lessonColumns.hasClassPlanLink || lessonColumns.classPlanScope) && (
              <CustomizableTable
                {...lessonColumns.workspace.tableProps}
                wrapperProps={{ sx: { flex: 1, minHeight: 0, overflow: 'hidden' } }}
                tableContainerProps={{ sx: { height: 1 } }}
                tableId="lesson-plan-list-table"
                tableTitle={`Lesson Plans (${lessonColumns.workspace.totalCount})`}
                data={lessonColumns.filteredPlans}
                columns={lessonColumns.visibleLessonColumns}
                isLoading={lessonColumns.tabLoadingState.lessonList}
                noDataText={
                  lessonColumns.wantsOverduePlans
                    ? 'No overdue lesson plans match the current filters.'
                    : 'No lesson plans match the current filters. Try adjusting or clearing filters, or add a new lesson plan.'
                }
              />
            )}

          {lessonColumns.activeTab === 'teacherDiary' && (
            <CustomizableTable
              {...lessonColumns.workspace.tableProps}
              wrapperProps={{ sx: { flex: 1, minHeight: 0, overflow: 'hidden' } }}
              tableContainerProps={{ sx: { height: 1 } }}
              tableId="teacher-diary-tab-table"
              tableTitle="Teacher Diary"
              data={lessonColumns.lessonPlans}
              columns={lessonColumns.visibleDiaryColumns}
              isLoading={lessonColumns.tabLoadingState.teacherDiary}
              noDataText="No past or today lessons available for diary."
            />
          )}

          {lessonColumns.activeTab === 'lessonLogs' && (
            <LessonLogsTab
              key={`${lessonColumns.currentYear?.id}:${lessonColumns.currentMedium?.id}:${lessonColumns.logDate.format('YYYY-MM-DD')}`}
              academicYearId={lessonColumns.currentYear?.id}
              academicMediumId={lessonColumns.currentMedium?.id}
              selectedDate={lessonColumns.logDate}
              onDateChange={(day) =>
                lessonColumns.router.push(lessonColumns.getWorkspaceHref('lessonLogs', day), {
                  scroll: false,
                })
              }
              canAdd={lessonColumns.canAdd}
              navigate={lessonColumns.router.push}
            />
          )}

          {lessonColumns.classLogScope && (
            <Box sx={{ px: 1, pb: 1 }}>
              <Chip
                label="Selected class"
                size="small"
                aria-label="Clear lesson log class filter"
                onDelete={lessonColumns.clearClassLogFilter}
              />
            </Box>
          )}

          {lessonColumns.wantsClassLogs && !lessonColumns.linkedLogScope && (
            <Alert severity="error">This lesson log link has an invalid academic scope.</Alert>
          )}

          {lessonColumns.activeTab === 'lessonLogHeatmap' &&
            (!lessonColumns.wantsClassLogs || lessonColumns.linkedLogScope) && (
              <LessonLogHeatmapTab
                academicYearId={lessonColumns.currentYear?.id}
                academicMediumId={lessonColumns.currentMedium?.id}
                standardId={lessonColumns.classLogScope?.standardId}
                divisionId={lessonColumns.classLogScope?.divisionId}
                selectedDate={lessonColumns.logDate}
                onDateChange={(day) =>
                  lessonColumns.router.push(
                    lessonColumns.getWorkspaceHref('lessonLogHeatmap', day),
                    { scroll: false }
                  )
                }
                canView={lessonColumns.canView && lessonColumns.canViewHeatmap}
              />
            )}

          {lessonColumns.activeTab === 'reviewQueue' && (
            <ReviewQueueTab
              lessonPlans={lessonColumns.reviewQueuePlans}
              workspace={{
                tableProps: lessonColumns.workspace.tableProps,
                summary: lessonColumns.workspace.summary,
                criteria: lessonColumns.reviewCriteria,
                change: (patch) =>
                  lessonColumns.setReviewCriteria((previous) => ({ ...previous, ...patch })),
              }}
              canReviewSubmissions={lessonColumns.canAdd && lessonColumns.canReviewSubmissions}
              currentTeacherId={lessonColumns.currentTeacherOption?.value}
              statusFilter={lessonColumns.reviewStatusFilter}
              onStatusFilterChange={lessonColumns.setReviewStatusFilter}
              onApprove={lessonColumns.handleApprove}
              onReject={lessonColumns.handleReject}
              onRequestChanges={lessonColumns.handleRequestChanges}
              onViewDetails={lessonColumns.openDetails}
              isApproving={lessonColumns.isApproving}
              isRejecting={lessonColumns.isRejecting}
              isRequesting={lessonColumns.isRequestingPlanChanges}
              isLoading={lessonColumns.tabLoadingState.reviewQueue}
              isRefreshing={lessonColumns.isPlansFetching}
              onRefresh={() => {
                lessonColumns.workspace.refresh();
              }}
            />
          )}
        </Box>
        {LESSON_PLAN_TABS.filter(
          ({ value }) =>
            value !== lessonColumns.activeTab &&
            canShowLessonPlanTab(
              value,
              lessonColumns.canView,
              lessonColumns.canReviewSubmissions,
              lessonColumns.canViewHeatmap
            )
        ).map(({ value }) => (
          <Box
            key={value}
            role="tabpanel"
            hidden
            id={`${lessonColumns.tabIds}-${value}-panel`}
            aria-labelledby={`${lessonColumns.tabIds}-${value}-tab`}
          />
        ))}
      </Box>

      {/* Modals */}
      <AddLessonPlanModal
        key={
          lessonColumns.editPlan?.id ??
          lessonColumns.timelinePrefill?.timetableSlotId ??
          lessonColumns.prefillDate?.format('YYYY-MM-DD') ??
          'new-lesson-plan'
        }
        open={lessonColumns.lessonModalOpen}
        academicYearId={lessonColumns.planYearId}
        editData={lessonColumns.editPlan}
        prefillDate={lessonColumns.prefillDate}
        timelinePrefill={lessonColumns.timelinePrefill}
        currentTeacher={lessonColumns.currentTeacherOption}
        lessonPlans={lessonColumns.lessonPlans}
        onClose={() => lessonColumns.setLessonModalOpen(false)}
        onSave={lessonColumns.handleSaveLesson}
        isLoading={lessonColumns.isSavingLesson}
      />

      {lessonColumns.diaryModalOpen && (
        <SubmitDiaryModal
          key={lessonColumns.activePlanForDiary?.id ?? 'new-teacher-diary'}
          open={lessonColumns.diaryModalOpen}
          plan={lessonColumns.activePlanForDiary}
          existingDiary={
            lessonColumns.activePlanForDiary
              ? lessonColumns.getDiaryForLesson(lessonColumns.activePlanForDiary.id)
              : null
          }
          allowBackdated
          maxBackdateDays={3}
          loading={lessonColumns.isSavingDiary}
          onClose={() => lessonColumns.setDiaryModalOpen(false)}
          onSave={lessonColumns.handleSaveDiary}
        />
      )}

      <LessonDiaryDetailsDrawer
        open={lessonColumns.detailDrawerOpen}
        plan={lessonColumns.detailPlan}
        diary={
          lessonColumns.detailPlan
            ? lessonColumns.getDiaryForLesson(lessonColumns.detailPlan.id)
            : null
        }
        onClose={() => lessonColumns.setDetailDrawerOpen(false)}
      />

      <CustomDialog
        open={Boolean(lessonColumns.homeworkPlan)}
        title="Create Homework From Lesson Plan"
        titleInfo="The lesson topic and objectives prefill the homework. Review them before saving."
        maxWidth="sm"
        handleClose={lessonColumns.requestHomeworkClose}
        guardUnsavedChanges={false}
        disableClose={lessonColumns.isSavingHomeworkFromPlan}
      >
        <DialogScrollContent
          inert={lessonColumns.isSavingHomeworkFromPlan || undefined}
          aria-busy={lessonColumns.isSavingHomeworkFromPlan}
        >
          <Stack spacing={2}>
            {lessonColumns.homeworkError && (
              <Alert severity="error">{lessonColumns.homeworkError}</Alert>
            )}
            {lessonColumns.homeworkPlan && (
              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  borderRadius: 2,
                  border: '1px solid',
                  borderColor: 'divider',
                  bgcolor: (theme) => alpha(theme.palette.primary.main, 0.04),
                }}
              >
                <Stack spacing={1}>
                  <Stack direction="row" alignItems="center" spacing={1}>
                    <Iconify
                      icon="solar:notebook-bold-duotone"
                      width={20}
                      sx={{ color: 'primary.main' }}
                    />
                    <Typography variant="subtitle2" fontWeight={700}>
                      {lessonColumns.homeworkPlan.topic}
                    </Typography>
                  </Stack>
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" alignItems="center">
                    <Label variant="soft" color="primary">
                      {lessonColumns.homeworkPlan.className}-
                      {lessonColumns.homeworkPlan.divisionName}
                    </Label>
                    <Label variant="soft" color="info">
                      {lessonColumns.homeworkPlan.subjectName}
                    </Label>
                    {lessonColumns.homeworkPlan.chapterName && (
                      <Typography variant="caption" color="text.secondary">
                        Chapter: {lessonColumns.homeworkPlan.chapterName}
                      </Typography>
                    )}
                  </Stack>
                  {lessonColumns.homeworkPlan.insightMessage && (
                    <Alert
                      severity={
                        lessonColumns.homeworkPlan.insightSeverity === 'error' ? 'error' : 'warning'
                      }
                      icon={<Iconify icon="mdi:information-outline" />}
                      sx={{ py: 0.25, px: 1, borderRadius: 1 }}
                    >
                      {lessonColumns.homeworkPlan.insightMessage}
                    </Alert>
                  )}
                </Stack>
              </Paper>
            )}

            <FormSectionCard title="Homework Details" icon={GlobalIcons.notebook}>
              <Stack spacing={2}>
                <CustomSelect
                  label="Homework type"
                  required
                  options={lessonColumns.homeworkTypeOptions}
                  isLoading={lessonColumns.isHomeworkTypesLoading}
                  value={lessonColumns.homeworkForm.homeworkTypeId}
                  onChange={(value) =>
                    lessonColumns.setHomeworkForm((current) => ({
                      ...current,
                      homeworkTypeId: value as string,
                    }))
                  }
                  formControlProps={{ fullWidth: true }}
                  error={
                    lessonColumns.homeworkTouched &&
                    Boolean(lessonColumns.homeworkFieldErrors.homeworkTypeId)
                  }
                  helperText={
                    lessonColumns.homeworkTouched
                      ? lessonColumns.homeworkFieldErrors.homeworkTypeId
                      : undefined
                  }
                />

                <TextField
                  size="small"
                  label="Homework title"
                  required
                  value={lessonColumns.homeworkForm.title}
                  onChange={(event) =>
                    lessonColumns.setHomeworkForm((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  fullWidth
                  error={
                    lessonColumns.homeworkTouched &&
                    Boolean(lessonColumns.homeworkFieldErrors.title)
                  }
                  helperText={
                    lessonColumns.homeworkTouched
                      ? lessonColumns.homeworkFieldErrors.title
                      : undefined
                  }
                />

                <TextField
                  size="small"
                  label="Description"
                  required
                  value={lessonColumns.homeworkForm.description}
                  onChange={(event) =>
                    lessonColumns.setHomeworkForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  fullWidth
                  multiline
                  minRows={3}
                  error={
                    lessonColumns.homeworkTouched &&
                    Boolean(lessonColumns.homeworkFieldErrors.description)
                  }
                  helperText={
                    lessonColumns.homeworkTouched
                      ? lessonColumns.homeworkFieldErrors.description
                      : undefined
                  }
                />

                <CustomSelect
                  label="Submission type"
                  required
                  options={[
                    { value: 0, label: 'Online Text' },
                    { value: 1, label: 'File Upload' },
                    { value: 2, label: 'In-Person' },
                  ]}
                  value={lessonColumns.homeworkForm.submissionType}
                  onChange={(value) =>
                    lessonColumns.setHomeworkForm((current) => ({
                      ...current,
                      submissionType: Number(value),
                    }))
                  }
                  formControlProps={{ fullWidth: true }}
                />

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <DateTimePicker
                    label="Publish date"
                    value={lessonColumns.homeworkForm.publishAt}
                    onChange={(value) =>
                      lessonColumns.setHomeworkForm((current) => ({ ...current, publishAt: value }))
                    }
                    format="DD/MM/YYYY HH:mm"
                    ampm={false}
                    minDate={lessonColumns.mediumMinDate}
                    maxDate={lessonColumns.mediumMaxDate}
                    disablePast
                    slotProps={{
                      popper: { placement: 'top-start', sx: { zIndex: 1300 } },
                      textField: {
                        size: 'small',
                        fullWidth: true,
                        required: true,
                        error:
                          lessonColumns.homeworkTouched &&
                          Boolean(lessonColumns.homeworkFieldErrors.publishAt),
                        helperText: lessonColumns.homeworkTouched
                          ? lessonColumns.homeworkFieldErrors.publishAt
                          : undefined,
                      },
                    }}
                  />
                  <DateTimePicker
                    label="Due date"
                    value={lessonColumns.homeworkForm.dueAt}
                    onChange={(value) =>
                      lessonColumns.setHomeworkForm((current) => ({ ...current, dueAt: value }))
                    }
                    format="DD/MM/YYYY HH:mm"
                    ampm={false}
                    minDate={
                      lessonColumns.homeworkForm.publishAt &&
                      lessonColumns.homeworkForm.publishAt.isValid()
                        ? lessonColumns.homeworkForm.publishAt
                        : lessonColumns.mediumMinDate
                    }
                    maxDate={lessonColumns.mediumMaxDate}
                    disablePast
                    slotProps={{
                      popper: { placement: 'top-start', sx: { zIndex: 1300 } },
                      textField: {
                        size: 'small',
                        fullWidth: true,
                        required: true,
                        error:
                          lessonColumns.homeworkTouched &&
                          Boolean(lessonColumns.homeworkFieldErrors.dueAt),
                        helperText: lessonColumns.homeworkTouched
                          ? lessonColumns.homeworkFieldErrors.dueAt
                          : undefined,
                      },
                    }}
                  />
                </Stack>
              </Stack>
            </FormSectionCard>
          </Stack>
        </DialogScrollContent>

        <DialogActions sx={{ flexWrap: 'wrap', rowGap: 1 }}>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            onClick={lessonColumns.requestHomeworkClose}
            disabled={lessonColumns.isSavingHomeworkFromPlan}
          >
            Cancel
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            loading={lessonColumns.homeworkSaveMode === 'draft'}
            disabled={
              lessonColumns.isSavingHomeworkFromPlan || lessonColumns.isHomeworkTypesLoading
            }
            startIcon={<Iconify icon={GlobalIcons.submit} width={18} height={18} />}
            onClick={() => lessonColumns.saveHomeworkFromPlan('draft')}
          >
            Save draft
          </Button>
          <Button
            size="small"
            variant="contained"
            loading={
              lessonColumns.homeworkSaveMode !== null && lessonColumns.homeworkSaveMode !== 'draft'
            }
            disabled={
              lessonColumns.isSavingHomeworkFromPlan || lessonColumns.isHomeworkTypesLoading
            }
            startIcon={
              <Iconify
                icon={
                  lessonColumns.shouldScheduleHomework
                    ? 'solar:calendar-mark-bold'
                    : GlobalIcons.publish
                }
              />
            }
            onClick={() =>
              lessonColumns.saveHomeworkFromPlan(
                lessonColumns.shouldScheduleHomework ? 'schedule' : 'publish'
              )
            }
          >
            {lessonColumns.shouldScheduleHomework ? 'Schedule publish' : 'Publish now'}
          </Button>
        </DialogActions>
      </CustomDialog>
      {lessonColumns.homeworkConfirmation}

      <AiLessonBuilderDrawer
        open={lessonColumns.aiDrawerOpen}
        onClose={() => lessonColumns.setAiDrawerOpen(false)}
        contextPlan={lessonColumns.editPlan}
      />
    </Box>
  );
};

export default LessonPlanScreen;

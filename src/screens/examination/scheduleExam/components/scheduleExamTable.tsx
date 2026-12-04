import type { KeyboardEvent } from 'react';
import type { RootState } from 'src/redux/store';
import type { LabelColor } from 'src/components/label';
import type { Standards, Organization } from 'src/types/school';

import dayjs from 'dayjs';
import { LoadingButton } from '@mui/lab';
import { Add } from '@mui/icons-material';
import { useSelector } from 'react-redux';
import { useTabs } from 'src/hooks/use-tabs';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { useMemo, useState, useEffect } from 'react';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { formatWallClockTime } from 'src/utils/time-of-day';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { academicPermissions } from 'src/constants/academic-menu';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { examScheduledStatus } from 'src/enums/exam-scheduled-status';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { AcademicInsights } from 'src/screens/academic/components/academic-insights';
import { Box, Tab, Chip, Tabs, Paper, Stack, Alert, Button, Typography } from '@mui/material';
import {
  usePublishExamMutation,
  useLazyGetExamScheduleQuery,
  useUpdateExamStatusMutation,
} from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/schedule-examApi';

import { EXAM_STATUS_META } from '../scheduleExamStatus';
import { formatExamDateRange } from '../schedule-exam-date-range';
import ScheduleExamPreviewDrawer from './ScheduleExamPreviewDrawer';
import { buildScheduleExamInsightMetrics } from './scheduleExamInsightMetrics';
import { getScheduleExamPrimaryAction } from '../schedule-exam-primary-action';

import type { IExamFormValues, IScheduledExamTableProps } from '../type';

function flattenScheduledSubjects(subjects: any[]): any[] {
  return subjects.flatMap((subject) => {
    if (
      subject.electiveGroupId &&
      Array.isArray(subject.electiveGroupSubjects) &&
      subject.electiveGroupSubjects.length > 0
    ) {
      return subject.electiveGroupSubjects.map((electiveSubject: any) => ({
        ...subject,
        ...electiveSubject,
        subjectName: electiveSubject.subjectName || '',
        subjectCode: electiveSubject.subjectCode || electiveSubject.code || '',
        examDate: electiveSubject.examDate ?? subject.examDate,
        startTime: electiveSubject.startTime ?? subject.startTime,
        endTime: electiveSubject.endTime ?? subject.endTime,
        totalMarks: electiveSubject.totalMarks ?? subject.totalMarks,
        passingMarks: electiveSubject.passingMarks ?? subject.passingMarks,
        notes: electiveSubject.notes ?? subject.notes,
      }));
    }
    return [subject];
  });
}

function mergeTimetableSubjects(apiSubjects: any[], fallbackSubjects: any[]): any[] {
  const fallbackById = new Map(
    fallbackSubjects.map((subject) => [subject.subjectId || subject.subjectName, subject])
  );

  return apiSubjects.map((subject) => {
    const fallback = fallbackById.get(subject.subjectId || subject.subjectName) || {};
    return {
      ...fallback,
      ...subject,
      examDate: subject.examDate ?? subject.date ?? subject.scheduleDate ?? fallback.examDate,
      startTime: subject.startTime ?? subject.fromTime ?? subject.start ?? fallback.startTime,
      endTime: subject.endTime ?? subject.toTime ?? subject.end ?? fallback.endTime,
      totalMarks: subject.totalMarks ?? subject.marks ?? fallback.totalMarks,
      passingMarks: subject.passingMarks ?? subject.passingMark ?? fallback.passingMarks,
      notes: subject.notes ?? fallback.notes,
    };
  });
}

const ScheduledExamTable: React.FC<IScheduledExamTableProps> = ({
  openDialog,
  setOpenDialog,
  editData,
  setEditData,
  onDelete,
  onViewTimetable,
  isScheduleExamButton = true,
  isAction = true,
  getExams,
  activeStatus,
  onStatusChange,
  selectedClass = 'all',
  onClassChange,
  dateRange = [dayjs().startOf('week'), dayjs().endOf('week')],
  onDateRangeChange,
  page,
  rowsPerPage,
  totalCount,
  onServerPagination,
  insightsOpen = false,
  onOpenInsights,
  onCloseInsights,
}) => {
  const publishExamDialog = useBoolean();
  const { currentMedium: medium } = useSelector((state: RootState) => state.globalState);
  const { permissions } = useSelector((state: RootState) => state.auth);

  const canAdd = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.schedule}.Add`
  );
  const canView = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.schedule}.View`
  );
  const canDelete = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.schedule}.Delete`
  );

  const classOptions = useMemo(() => {
    const rawClasses =
      medium?.educationMediumStages?.flatMap((stage: Organization) => stage.standards || []) || [];
    const uniqueMap = new Map<string, string>();
    rawClasses.forEach((cls: Standards) => {
      if (cls?.id && !uniqueMap.has(cls.id)) {
        uniqueMap.set(cls.id, cls.name || (cls as any).standardName || 'Class');
      }
    });
    return [
      { label: 'All Classes', value: 'all' },
      ...Array.from(uniqueMap.entries()).map(([value, label]) => ({ label, value })),
    ];
  }, [medium]);

  const [publishExam] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePublishExamMutation,
  });

  const [updateExamStatus, { isLoading: isPublishing }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateExamStatusMutation,
  });
  // Initialize tabs with the current active status driven by the parent
  const tabs = useTabs(activeStatus ?? examScheduledStatus.Pending);
  // Add this outside your component
  // const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [selectedTimetable, setSelectedTimetable] = useState<IExamFormValues | null>(null);
  const [previewExam, setPreviewExam] = useState<IExamFormValues | null>(null);
  const [printingExamId, setPrintingExamId] = useState<string | null>(null);
  const [completedCountSnapshot, setCompletedCountSnapshot] = useState<number | null>(null);
  const [getExamSchedule] = useLazyGetExamScheduleQuery();
  const handlePublishExam = async () => {
    try {
      if (selectedTimetable?.examId) {
        await updateExamStatus({
          examId: selectedTimetable.examId,
          body: { status: examScheduledStatus.Published },
        }).unwrap();
        shikshaMitraToast.success({ message: 'Exam Time Table Published Successfully' });
        publishExamDialog.onFalse();
        setSelectedTimetable(null);
      }
    } catch (error) {
      const parsed = parseApiProblemDetail(error);
      shikshaMitraToast.error({ message: parsed.detail });
    }
  };

  const requestPublishExam = (row: any) => {
    publishExamDialog.onTrue();
    setSelectedTimetable(row);
  };

  const handlePreviewRowClick = (row: any) => {
    setPreviewExam(row as IExamFormValues);
  };

  const previewRowProps = (row: any) => ({
    tabIndex: 0,
    'aria-label': `View ${row.examName}`,
    onKeyDown: (event: KeyboardEvent<HTMLTableRowElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handlePreviewRowClick(row);
      }
    },
    sx: {
      cursor: 'pointer',
      '&:focus-visible': {
        outline: '2px solid',
        outlineColor: 'primary.main',
        outlineOffset: -2,
      },
    },
  });

  const handlePrintTimetable = async (row: IExamFormValues) => {
    if (!row.examId) return;

    setPrintingExamId(row.examId);
    try {
      const schedule = await getExamSchedule({ examId: row.examId }).unwrap();
      const apiSubjects = flattenScheduledSubjects(
        schedule?.subjects ?? schedule?.data?.subjects ?? []
      );
      const fallbackSubjects = flattenScheduledSubjects(row.subjects || []);
      const subjects = apiSubjects.length
        ? mergeTimetableSubjects(apiSubjects, fallbackSubjects)
        : fallbackSubjects;
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ]);
      // eslint-disable-next-line new-cap
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const title = row.examName || 'Exam Timetable';
      const filename = `${title.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'exam-timetable'}.pdf`;

      doc.setFontSize(16);
      doc.text(title, 14, 16);
      doc.setFontSize(10);
      doc.text(`${row.className || row.standardName || 'Class'} · Exam Timetable`, 14, 23);

      autoTable(doc, {
        startY: 30,
        columns: [
          { header: 'Subject', dataKey: 'subject' },
          { header: 'Date', dataKey: 'date' },
          { header: 'Start Time', dataKey: 'startTime' },
          { header: 'End Time', dataKey: 'endTime' },
          { header: 'Total Marks', dataKey: 'totalMarks' },
          { header: 'Passing Marks', dataKey: 'passingMarks' },
          { header: 'Notes', dataKey: 'notes' },
        ],
        head: [
          ['Subject', 'Date', 'Start Time', 'End Time', 'Total Marks', 'Passing Marks', 'Notes'],
        ],
        body: subjects.map((subject: any) => [
          `${subject.subjectName || '-'}${subject.subjectCode ? ` (${subject.subjectCode})` : ''}`,
          (subject.examDate ?? subject.date ?? subject.scheduleDate) &&
          dayjs(subject.examDate ?? subject.date ?? subject.scheduleDate).isValid()
            ? dayjs(subject.examDate ?? subject.date ?? subject.scheduleDate).format('DD-MM-YYYY')
            : '-',
          formatWallClockTime(subject.startTime ?? subject.fromTime ?? subject.start),
          formatWallClockTime(subject.endTime ?? subject.toTime ?? subject.end),
          subject.totalMarks ?? subject.marks ?? '-',
          subject.passingMarks ?? subject.passingMark ?? '-',
          subject.notes || '-',
        ]),
        styles: { fontSize: 9, cellPadding: 3 },
        headStyles: { fillColor: [35, 48, 61] },
        margin: { left: 14, right: 14 },
      });

      doc.save(filename);
      shikshaMitraToast.success({ message: 'Timetable downloaded successfully.' });
    } catch (error) {
      const parsed = parseApiProblemDetail(error);
      shikshaMitraToast.error({ message: parsed.detail || 'Unable to download the timetable.' });
    } finally {
      setPrintingExamId(null);
    }
  };

  // The API applies the effective schedule status before paging and returns
  // its matching counters. Keeping that response authoritative prevents a
  // client-side reclassification from hiding rows while totalCount still
  // reports them.
  const ongoingCount = Number(getExams?.data?.ongoingCount ?? 0);
  const publishedCount = Number(getExams?.data?.publishedCount ?? 0);
  const completedSummaryCount = Number(getExams?.data?.completedCount ?? 0);

  useEffect(() => {
    if (completedSummaryCount > 0) {
      setCompletedCountSnapshot(completedSummaryCount);
    }
    if (
      activeStatus === examScheduledStatus.Completed &&
      !getExams?.isFetching &&
      typeof totalCount === 'number'
    ) {
      setCompletedCountSnapshot(totalCount);
    }
  }, [activeStatus, completedSummaryCount, getExams?.isFetching, totalCount]);

  const completedTabCount =
    activeStatus === examScheduledStatus.Completed && getExams?.isFetching
      ? (completedCountSnapshot ?? completedSummaryCount)
      : activeStatus === examScheduledStatus.Completed
        ? (totalCount ?? completedSummaryCount)
        : completedSummaryCount;

  const TABS = useMemo(
    () => [
      {
        label: 'Pending',
        value: examScheduledStatus.Pending,
        count: getExams?.data?.pendingCount || 0,
        color: 'warning',
      },
      {
        label: 'Published',
        value: examScheduledStatus.Published,
        count: publishedCount,
        color: 'info',
      },
      {
        label: 'Ongoing',
        value: examScheduledStatus.Ongoing,
        count: ongoingCount,
        color: 'primary',
      },
      {
        label: 'Completed',
        value: examScheduledStatus.Completed,
        // The active tab's totalCount comes from the same server-side
        // status predicate as the rows shown in the grid. Prefer it while
        // viewing Completed so a stale summary response cannot disagree with
        // the current list response during a tab change/refetch.
        count: completedTabCount,
        color: 'success',
      },
    ],
    [getExams?.data?.pendingCount, ongoingCount, publishedCount, completedTabCount]
  );

  // Handle tab change event — update UI state, notify parent, and refetch with new Status
  const handleTabChange = (event: React.SyntheticEvent, newValue: string | number) => {
    tabs.onChange(event, newValue);
    onStatusChange?.(newValue as number);
  };

  const handleInsightClick = (id: string) => {
    const statusByMetric: Record<string, examScheduledStatus> = {
      'draft-exams': examScheduledStatus.Pending,
      'published-exams': examScheduledStatus.Published,
      'upcoming-exams': examScheduledStatus.Published,
      'unassigned-rooms': examScheduledStatus.Pending,
      'needs-attention': examScheduledStatus.Pending,
      'completed-exams': examScheduledStatus.Completed,
    };
    const status = statusByMetric[id];
    if (status === undefined) return;
    tabs.setValue(status);
    onStatusChange?.(status);
  };

  // The backend filters and paginates with the same effective status it
  // returns in each row. Do not filter again on the current client clock.
  const tableData = useMemo(() => {
    const rows = getExams?.data?.items || [];
    return rows.map((row: any) => ({
      ...row,
      effectiveStatus: row.status,
    }));
  }, [getExams?.data?.items]);
  const isInitialLoading = getExams?.isLoading || (getExams?.isFetching && !getExams?.data);
  const isRefreshing = getExams?.isFetching && Boolean(getExams?.data) && !getExams?.isError;
  const accessDenied = [401, 403].includes(getExams?.error?.status);
  const examListError = getExams?.isError ? (
    <Alert
      severity={accessDenied ? 'warning' : 'error'}
      action={!accessDenied && <Button size="small" color="inherit" onClick={() => getExams.refetch()}>Retry</Button>}
    >
      {accessDenied ? 'You do not have access to these exams.' : 'Scheduled exams could not be loaded.'}
    </Alert>
  ) : undefined;

  const insightMetrics = buildScheduleExamInsightMetrics({
    summary:
      activeStatus === examScheduledStatus.Completed
        ? { ...getExams?.data, completedCount: totalCount }
        : getExams?.data,
    rows: tableData,
  }).map((metric) => ({
    ...metric,
    onClick: () => handleInsightClick(metric.id),
  }));

  const classLabel =
    classOptions.find((option) => option.value === selectedClass)?.label ?? 'All Classes';
  const dateLabel =
    dateRange[0]?.isValid() && dateRange[1]?.isValid()
      ? `${dateRange[0].format('DD MMM YYYY')} – ${dateRange[1].format('DD MMM YYYY')}`
      : 'All dates';

  const statusChart = {
    title: 'Exam status overview',
    description: 'Scheduled exams by status for the selected class and date range.',
    categories: TABS.map((tab) => tab.label),
    values: TABS.map((tab) => tab.count),
    seriesName: 'Exams',
  };

  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: 1 }}>
        <Paper
          elevation={0}
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 1.5,
            px: 1,
            py: 0.75,
            minHeight: 62,
            borderRadius: 1,
            border: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ xs: 'stretch', sm: 'center' }}
            sx={{ width: { xs: '100%', sm: 'auto' }, gap: 1.5 }}
          >
            <Box sx={{ width: { xs: '100%', sm: 160 } }}>
              <CustomSelect
                label="Class"
                options={classOptions}
                labelKey="label"
                valueKey="value"
                value={selectedClass || 'all'}
                onChange={(val) => {
                  onClassChange?.(String(val));
                }}
                formControlProps={{ fullWidth: true, size: 'small', sx: { maxWidth: 'unset' } }}
              />
            </Box>

            <Box sx={{ width: { xs: '100%', sm: 230 } }}>
              <CustomDateRangePicker
                label="Date Range"
                value={dateRange}
                dateFormat="DD-MM-YYYY"
                onChange={(value) => {
                  onDateRangeChange?.(value);
                }}
              />
            </Box>
          </Stack>

          <Stack
            direction="row"
            alignItems="center"
            justifyContent="flex-end"
            sx={{ width: { xs: '100%', sm: 'auto' }, flexWrap: 'wrap', gap: 1.5, ml: 'auto' }}
          >
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<Iconify icon="solar:chart-2-outline" width={18} />}
              onClick={onOpenInsights}
              disabled={!medium?.id}
              sx={{ width: 160, whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              View all insights
            </Button>

            {isScheduleExamButton && canAdd && (
              <Button
                size="small"
                startIcon={<Add />}
                variant="contained"
                onClick={() => {
                  setOpenDialog?.(true);
                }}
                sx={{ width: 160, whiteSpace: 'nowrap', flexShrink: 0 }}
              >
                Schedule Exam
              </Button>
            )}
          </Stack>
        </Paper>

        <Paper
          elevation={0}
          sx={{
            px: 1,
            py: 0.75,
            minHeight: 62,
            borderRadius: 1,
            border: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Tabs
            value={tabs.value}
            onChange={handleTabChange}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ '& .MuiTabs-flexContainer': { gap: 1 }, maxWidth: '100%' }}
          >
            {TABS.map((tab) => (
              <Tab
                sx={{ fontSize: '12px' }}
                key={tab.value}
                label={
                  <Box display="flex" justifyContent="center" gap={1} alignItems="center">
                    {tab.label}{' '}
                    <Label color={(tab?.color as LabelColor) || 'default'}>{tab.count}</Label>
                  </Box>
                }
                value={tab.value}
              />
            ))}
          </Tabs>
        </Paper>
      </Box>
      <AcademicInsights
        title="Schedule exam insights"
        description={`Exam status and planning for ${classLabel} · ${dateLabel}.`}
        metrics={insightMetrics}
        chart={statusChart}
        isLoading={getExams?.isLoading || getExams?.isFetching}
        open={insightsOpen}
        onClose={onCloseInsights}
        hideTrigger
      />
      {isAction ? (
        <CustomizableTable
          tableId="schedule-exam-table"
          tableTitle="Scheduled Exams"
          isLoading={isInitialLoading}
          isRefreshing={isRefreshing}
          errorContent={examListError}
          serverSidePagination
          totalCount={getExams?.data?.totalCount ?? tableData.length}
          page={Math.max(0, (page ?? 1) - 1)}
          rowsPerPage={rowsPerPage}
          onServerPagination={onServerPagination}
          handleRowClick={handlePreviewRowClick}
          rowProps={previewRowProps}
          noDataText={
            <Box
              component="span"
              sx={{
                display: 'inline-flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 0.5,
              }}
            >
              <Box component="span">
                {activeStatus === examScheduledStatus.Ongoing
                  ? 'No exams are ongoing right now'
                  : `No ${EXAM_STATUS_META[tabs.value as examScheduledStatus]?.label.toLowerCase() ?? 'scheduled'} exams match these filters.`}
              </Box>
              {activeStatus === examScheduledStatus.Ongoing ? (
                <Typography variant="caption" color="text.secondary">
                  Published exams appear here automatically during their scheduled time.
                </Typography>
              ) : canAdd && tabs.value === examScheduledStatus.Pending ? (
                <Button
                  type="button"
                  size="small"
                  variant="text"
                  startIcon={<Iconify icon={GlobalIcons.addIcon} />}
                  onClick={() => {
                    setOpenDialog?.(true);
                    setEditData?.(null);
                  }}
                >
                  Create exam
                </Button>
              ) : null}
            </Box>
          }
          columns={[
            {
              id: 'examName',
              label: 'Exam Name',
              align: 'left',
              sticky: true,
              stickyPosition: 'left',
              minWidth: 260,
              render: (value, row) => (
                <Box>
                  <Typography variant="subtitle2">{value}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {row.subjectCount ?? 0} subjects
                    {row.lastUpdatedAt
                      ? ` · Updated ${dayjs(row.lastUpdatedAt).format('DD MMM')}`
                      : ''}
                  </Typography>
                </Box>
              ),
            },
            { id: 'examTypeName', label: 'Exam Type', align: 'left' },
            { id: 'standardName', label: 'Class', align: 'left' },
            {
              id: 'divisions',
              label: 'Divisions',
              align: 'left',
              isFilter: false,
              isSort: false,
              render: (value) => (
                <Stack direction="row" flexWrap="wrap" gap={1}>
                  {(value || []).slice(0, 2).map((division: string) => (
                    <Chip key={division} label={division} size="small" variant="soft" />
                  ))}
                  {(value || []).length > 2 && (
                    <Chip label={`+${(value || []).length - 2}`} size="small" variant="outlined" />
                  )}
                </Stack>
              ),
            },
            {
              id: 'startDate',
              label: 'Date Range',
              align: 'left',
              filterType: 'date',
              render: (_value, row) =>
                formatExamDateRange(row.startDate, row.endDate) || 'Not scheduled',
            },
            {
              id: 'issueCount',
              label: 'Issues',
              align: 'left',
              isFilter: false,
              isSort: false,
              render: (_value, row) => (
                <Stack direction="row" flexWrap="wrap" gap={1}>
                  {(row.issueCount ?? 0) > 0 ? (
                    <Chip
                      label={`${row.issueCount} issue${row.issueCount > 1 ? 's' : ''}`}
                      color="error"
                      size="small"
                      variant="soft"
                    />
                  ) : (
                    <Chip label="Ready" color="success" size="small" variant="soft" />
                  )}
                  {(row.missingRoomAssignmentCount ?? 0) > 0 && (
                    <Chip label="Missing rooms" color="warning" size="small" variant="outlined" />
                  )}
                </Stack>
              ),
            },
            { id: 'creatorName', label: 'Created By', align: 'left', isFilter: false },
            {
              id: 'effectiveStatus',
              label: 'Status',
              align: 'left',
              sticky: true,
              stickyPosition: 'right',
              minWidth: 120,
              filterType: 'enum',
              enumOptions: [
                { label: 'Draft', value: examScheduledStatus.Pending },
                { label: 'Published', value: examScheduledStatus.Published },
                { label: 'Ongoing', value: examScheduledStatus.Ongoing },
                { label: 'Completed', value: examScheduledStatus.Completed },
              ],
              render: (value) => {
                const meta =
                  EXAM_STATUS_META[Number(value) as examScheduledStatus] ??
                  EXAM_STATUS_META[examScheduledStatus.Pending];
                return <Label color={meta.color as LabelColor}>{meta.label}</Label>;
              },
            },
            {
              id: 'action',
              label: 'Action',
              minWidth: 210,
              align: 'left',
              isSort: false,
              sticky: true,
              stickyPosition: 'right',
              isFilter: false,
              render(value, row) {
                const primaryAction = getScheduleExamPrimaryAction(row.status, row.issueCount ?? 0);
                const isPending = tabs.value === examScheduledStatus.Pending;
                const actions = [
                  ...(canAdd && primaryAction?.kind === 'publish'
                    ? [
                        {
                          id: 'publish',
                          label: primaryAction.label,
                          icon: primaryAction.icon,
                          onClick: () => requestPublishExam(row),
                        },
                      ]
                    : []),
                  ...(isPending && canAdd
                    ? [
                        {
                          id: 'edit',
                          label: 'Edit exam',
                          icon: 'solar:pen-bold',
                          onClick: () => {
                            setOpenDialog?.(true);
                            setEditData?.(row as IExamFormValues);
                          },
                        },
                      ]
                    : []),
                  ...(isPending && canDelete
                    ? [
                        {
                          id: 'delete',
                          label: 'Delete exam',
                          icon: 'solar:trash-bin-trash-bold',
                          color: 'error.main',
                          onClick: () => onDelete?.(row as IExamFormValues),
                        },
                      ]
                    : []),
                  ...(canView || canAdd
                    ? [
                        {
                          id: 'timetable',
                          label: 'View timetable',
                          icon: 'solar:calendar-bold-duotone',
                          onClick: () => onViewTimetable?.(row as IExamFormValues),
                        },
                        {
                          id: 'print',
                          label: 'Print timetable',
                          icon: 'solar:printer-outline',
                          disabled: printingExamId === row.examId,
                          onClick: () => handlePrintTimetable(row as IExamFormValues),
                        },
                      ]
                    : []),
                ];

                return (
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    {canAdd && primaryAction?.kind === 'complete' && (
                      <Button
                        size="small"
                        variant="outlined"
                        aria-label={`${primaryAction.label} for ${row.examName}`}
                        startIcon={<Iconify icon={primaryAction.icon} width={18} />}
                        onClick={(event) => {
                          event.stopPropagation();
                          setOpenDialog?.(true);
                          setEditData?.(row as IExamFormValues);
                        }}
                        sx={{ whiteSpace: 'nowrap' }}
                      >
                        {primaryAction.label}
                      </Button>
                    )}
                    <AdaptiveThreeDotsActions
                      directActionLimit={2}
                      actions={actions}
                      placement="right-top"
                    />
                  </Stack>
                );
              },
            },
          ]}
          data={tableData || []}
        />
      ) : (
        <CustomizableTable
          tableId="schedule-exam-table"
          isLoading={isInitialLoading}
          isRefreshing={isRefreshing}
          errorContent={examListError}
          noDataText={
            <Box
              component="span"
              sx={{
                display: 'inline-flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 0.5,
              }}
            >
              <Box component="span">No scheduled exams match these filters.</Box>
              {canAdd && (
                <Button
                  type="button"
                  size="small"
                  variant="text"
                  startIcon={<Iconify icon={GlobalIcons.addIcon} />}
                  onClick={() => {
                    setOpenDialog?.(true);
                    setEditData?.(null);
                  }}
                >
                  Create exam
                </Button>
              )}
            </Box>
          }
          columns={[
            { id: 'examName', label: 'Exam Name', align: 'left', sticky: true },
            { id: 'examType', label: 'Exam Type', align: 'left' },
            { id: 'className', label: 'Class', align: 'left', filterType: 'number' },
            {
              id: 'divisions',
              label: 'Divisions',
              align: 'left',
              isFilter: false,
              isSort: false,
              render: (value) => <Box>{(value || []).join(', ')}</Box>,
            },
            { id: 'createdBy', label: 'Created By', align: 'left', isFilter: false },
          ]}
          data={tableData || []}
          handleRowClick={handlePreviewRowClick}
          rowProps={previewRowProps}
          serverSidePagination
          page={Math.max(0, (page ?? 1) - 1)}
          rowsPerPage={rowsPerPage}
          totalCount={totalCount}
          onServerPagination={onServerPagination}
        />
      )}

      <ConfirmDialog
        open={publishExamDialog.value}
        disableBackdropClick
        disableEscapeKeyDown
        disableCancel={isPublishing}
        onClose={() => {
          if (isPublishing) return;
          publishExamDialog.onFalse();
          setSelectedTimetable(null);
        }}
        icon={
          <Iconify icon="solar:check-circle-outline" width={24} sx={{ color: 'success.main' }} />
        }
        title="Publish exam?"
        content={
          <Stack spacing={1}>
            <Box>
              This will publish{' '}
              <Box component="span" fontWeight="bold" color="text.primary">
                {selectedTimetable?.examName}
              </Box>
              .
            </Box>
            {(selectedTimetable?.issueCount ?? 0) > 0 && (
              <Alert severity="warning" sx={{ mt: 1 }}>
                <Typography variant="subtitle2" fontWeight={700}>
                  {selectedTimetable?.issueCount} blocking issue
                  {(selectedTimetable?.issueCount ?? 0) > 1 ? 's' : ''} detected
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Publishing will fail. Open the exam schedule and fill in all required fields
                  first.
                </Typography>
              </Alert>
            )}
          </Stack>
        }
        action={
          <LoadingButton
            variant="contained"
            loading={isPublishing}
            disabled={isPublishing || (selectedTimetable?.issueCount ?? 0) > 0}
            startIcon={<Iconify icon="solar:cloud-upload-outline" />}
            onClick={handlePublishExam}
            size="small"
          >
            Publish
          </LoadingButton>
        }
      />
      <ScheduleExamPreviewDrawer
        open={!!previewExam}
        exam={previewExam}
        canEdit={canAdd}
        onClose={() => setPreviewExam(null)}
        onEdit={(row) => {
          setPreviewExam(null);
          setOpenDialog?.(true);
          setEditData?.(row as IExamFormValues);
        }}
        onViewTimetable={(row) => {
          setPreviewExam(null);
          onViewTimetable?.(row as IExamFormValues);
        }}
        onPublish={(row) => {
          setPreviewExam(null);
          requestPublishExam(row);
        }}
      />
    </>
  );
};

export default ScheduledExamTable;

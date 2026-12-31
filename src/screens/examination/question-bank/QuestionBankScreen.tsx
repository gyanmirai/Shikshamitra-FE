'use client';

import type { RootState } from 'src/redux/store';
import type { Standards, Organization } from 'src/types/school';
import type { IParams } from 'src/components/customizabaleTable/types';

import { useFormik } from 'formik';
import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { useMemo, useState } from 'react';
import { varAlpha } from 'src/theme/styles';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import CustomSelect from 'src/components/custom-select';
import SubmitButton from 'src/components/submit-button';
import CancelButton from 'src/components/cancel-button';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { academicPermissions } from 'src/constants/academic-menu';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { AcademicArchiveDialog } from 'src/screens/academic/components/AcademicArchiveDialog';
import { mergeQuestionPages } from 'src/redux/academicAPI/ExaminationApi/QuestionBankApi/question-pages';
import { useGetSubjectAssignmentsQuery } from 'src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/subject-assignment-api';
import { useGetChaptersByStandardQuery } from 'src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/Chapter-management-api';
import {
  Box,
  Card,
  Chip,
  Stack,
  Alert,
  Button,
  Tooltip,
  Checkbox,
  Skeleton,
  ToggleButton,
  DialogActions,
  ToggleButtonGroup,
} from '@mui/material';
import {
  useUpdateQuestionMutation,
  useQuestionPagesInfiniteQuery,
  useGetQuestionBankSettingsQuery,
  useGetQuestionBankDashboardQuery,
  useSaveQuestionBankSettingsMutation,
} from 'src/redux/academicAPI/ExaminationApi/QuestionBankApi/question-bank-api';

import StatCard from './StatCard';
import QuestionCardsGrid from './QuestionCardsGrid';
import QuestionFormFields from './QuestionFormFields';
import { QuestionPageNotice } from './QuestionPageNotice';
import { useQuestionActions } from './use-question-actions';
import QuestionPreviewDrawer from './QuestionPreviewDrawer';
import { useQuestionSelection } from './use-question-selection';
import { useQuestionBankColumns } from './question-bank-columns';
import QuestionSettings, { type Settings } from './QuestionSettings';
import CreateQuestionDialog from './components/CreateQuestionDialog';
import { useQuestionExport, questionTableParams } from './use-question-export';
import QuestionFilters, { type QuestionFiltersState } from './QuestionFilters';
import { formatQuestionBankAdvancedFilterLabel } from './question-bank-filter-labels';
import { ALL_SCOPE_VALUE, buildSubjectOptions, questionRowFormatter } from './question-list';
import {
  toQuestionBody,
  createInitialQuestionValues,
  buildQuestionValidationSchema,
  normalizeSingleCorrectOptions,
} from './components/questionFormModel';

import type { StatColor } from './StatCard';
import type { QuestionRow } from './question-list';

export default function QuestionBankScreen() {
  const { currentYear, currentMedium: medium } = useSelector(
    (state: RootState) => state.globalState
  );
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const questionBankPermission = academicPermissions.examination.questionBank;
  const canView = hasGrantedPermission(permissions, `${questionBankPermission}.View`);
  const canAdd = hasGrantedPermission(permissions, `${questionBankPermission}.Add`);
  const canDelete = hasGrantedPermission(permissions, `${questionBankPermission}.Delete`);
  const academicYearId = currentYear?.id;

  const [filters, setFilters] = useState<QuestionFiltersState>({});
  const [dialogOpen, setDialogOpen] = useState(false);
  const [settingsAnchorEl, setSettingsAnchorEl] = useState<HTMLButtonElement | null>(null);
  const [localSettings, setLocalSettings] = useState<Settings | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedQuestion, setSelectedQuestion] = useState<QuestionRow | null>(null);
  const [previewQuestion, setPreviewQuestion] = useState<QuestionRow | null>(null);
  const [advancedAnchorEl, setAdvancedAnchorEl] = useState<HTMLElement | null>(null);
  const [advancedDraft, setAdvancedDraft] = useState<QuestionFiltersState>({});
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  const allClass = useMemo<Standards[]>(
    () =>
      medium?.educationMediumStages?.flatMap((stage: Organization) => stage.standards || []) || [],
    [medium]
  );
  const classOptions = useMemo(
    () => allClass.map((cls) => ({ value: cls.id, label: cls.name })),
    [allClass]
  );

  const {
    data: filterSubjectData,
    isFetching: isFilterSubjectFetching,
    isLoading: isFilterSubjectLoading,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSubjectAssignmentsQuery,
    params: { standardId: filters.standardId },
    options: { skip: !filters.standardId },
  });
  const filterSubjectOptions = useMemo(
    () => buildSubjectOptions(filterSubjectData),
    [filterSubjectData]
  );

  const {
    data: filterChapters,
    isFetching: isFilterChapterFetching,
    isLoading: isFilterChapterLoading,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetChaptersByStandardQuery,
    params: { standardId: filters.standardId, subjectId: filters.subjectId },
    options: { skip: !filters.standardId || !filters.subjectId },
  });
  const filterChapterOptions = useMemo<{ value: string; label: string }[]>(
    () =>
      (filterChapters || []).map(
        (c: { id: string; chapterNumber: number; chapterName: string }) => ({
          value: c.id,
          label: `${c.chapterNumber}. ${c.chapterName}`,
        })
      ),
    [filterChapters]
  );

  const [search, setSearch] = useState('');
  const [keyword, setKeyword] = useState('');
  const [sorts, setSorts] = useState<IParams['sorts']>([]);
  const query = useMemo(
    () => ({
      ...filters,
      ...questionTableParams(keyword, sorts),
      academicYearId: academicYearId || undefined,
    }),
    [academicYearId, filters, keyword, sorts]
  );

  const {
    data: dashboard,
    isFetching: isDashboardFetching,
    isLoading: isDashboardLoading,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetQuestionBankDashboardQuery,
    params: { academicYearId },
    options: { skip: !academicYearId },
  });

  const {
    currentData: data,
    error: pageError,
    fetchNextPage,
    hasNextPage,
    isFetchNextPageError,
    refetch: retryQuestions,
    isFetching: isQuestionFetching,
    isLoading: isQuestionLoading,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useQuestionPagesInfiniteQuery,
    params: query,
    options: { skip: !academicYearId },
    popupConfig: { error: false },
  });

  const { data: settings } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetQuestionBankSettingsQuery,
    params: { academicYearId },
    options: { skip: !academicYearId },
  });

  const [saveSettings, { isLoading: isSaveSettingsLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSaveQuestionBankSettingsMutation,
  });
  const [updateQuestion, { isLoading: isUpdateLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateQuestionMutation,
  });
  const {
    submitQuestion,
    isApproveLoading,
    isRejectLoading,
    isDeleteLoading,
    isArchiveLoading,
    deleteQuestionId,
    setDeleteQuestionId,
    archiveQuestionId,
    setArchiveQuestionId,
    rejectQuestionId,
    setRejectQuestionId,
    handleSubmitQuestion,
    handleDuplicateQuestion,
    handleApproveQuestion,
    handleConfirmRejectQuestion,
    handleConfirmDeleteQuestion,
    handleConfirmArchiveQuestion,
  } = useQuestionActions();

  // Dynamic validation schema respects Settings toggles
  const questionValidationSchema = useMemo(
    () => buildQuestionValidationSchema(settings),
    [settings]
  );

  // Formik for edit question dialog
  const editFormik = useFormik({
    initialValues: createInitialQuestionValues(academicYearId),
    validationSchema: questionValidationSchema,
    onSubmit: async (values, helpers) => {
      if (!selectedQuestion) return;
      try {
        await updateQuestion({ id: selectedQuestion.id, body: toQuestionBody(values) }).unwrap();
        shikshaMitraToast.success({ message: 'Question updated successfully.' });
        helpers.resetForm();
        setEditDialogOpen(false);
        setSelectedQuestion(null);
      } catch (err: unknown) {
        const errorData = (err as { data?: { detail?: string; error?: { message?: string } } })
          ?.data;
        shikshaMitraToast.error({
          message: errorData?.detail || errorData?.error?.message || 'Failed to update question.',
        });
      }
    },
  });

  // Edit form cascade queries (driven by editFormik values)
  const {
    data: editSubjectData,
    isFetching: isEditSubjectFetching,
    isLoading: isEditSubjectLoading,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSubjectAssignmentsQuery,
    params: { standardId: editFormik.values.standardId },
    options: { skip: !editFormik.values.standardId },
  });
  const editSubjectOptions = useMemo(() => buildSubjectOptions(editSubjectData), [editSubjectData]);

  const {
    data: editChapters,
    isFetching: isEditChapterFetching,
    isLoading: isEditChapterLoading,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetChaptersByStandardQuery,
    params: { standardId: editFormik.values.standardId, subjectId: editFormik.values.subjectId },
    options: { skip: !editFormik.values.standardId || !editFormik.values.subjectId },
  });
  const editChapterOptions = useMemo<{ value: string; label: string }[]>(
    () =>
      (editChapters || []).map((c: { id: string; chapterNumber: number; chapterName: string }) => ({
        value: c.id,
        label: `${c.chapterNumber}. ${c.chapterName}`,
      })),
    [editChapters]
  );

  // ─── Handlers ───────────────────────────────────────────────────────────────

  const handleOpenCreate = () => {
    setDialogOpen(true);
  };

  const handleOpenEdit = (question: QuestionRow) => {
    setSelectedQuestion(question);
    editFormik.resetForm({
      values: {
        academicYearId: question.academicYearId || academicYearId || '',
        standardId: question.standardId || '',
        subjectId: question.subjectId || '',
        chapterId: question.chapterId || '',
        topicName: question.topicName || '',
        questionText: question.questionText || '',
        questionType: question.questionType || 1,
        difficultyLevel: question.difficultyLevel || 1,
        bloomLevel: question.bloomLevel || 1,
        marks: question.marks || 1,
        negativeMarks: question.negativeMarks ?? '',
        answerKey: question.answerKey || '',
        learningOutcome: question.learningOutcome || '',
        explanation: question.explanation || '',
        markingScheme: question.markingScheme || '',
        visibility: question.visibility || 2,
        tagsText: (question.tags || []).join(', '),
        options: question.options?.length
          ? question.options.map((o) => ({
              optionText: o.optionText,
              isCorrect: o.isCorrect,
              sortOrder: o.sortOrder,
            }))
          : [
              { optionText: '', isCorrect: true, sortOrder: 1 },
              { optionText: '', isCorrect: false, sortOrder: 2 },
            ],
        file: null,
      },
    });
    setEditDialogOpen(true);
  };

  const handleEditOptionChange = (
    index: number,
    field: 'optionText' | 'isCorrect',
    value: string | boolean
  ) => {
    const newOptions = editFormik.values.options.map((opt, i: number) => {
      if (i !== index) {
        if (
          field === 'isCorrect' &&
          value &&
          (editFormik.values.questionType === 1 || editFormik.values.questionType === 3)
        ) {
          return { ...opt, isCorrect: false };
        }
        return opt;
      }
      return { ...opt, [field]: value };
    });
    editFormik.setFieldValue('options', newOptions);
  };

  const handleEditQuestionTypeChange = (type: number) => {
    let newOptions = editFormik.values.options;
    if (type === 3) {
      newOptions = [
        { optionText: 'True', isCorrect: true, sortOrder: 1 },
        { optionText: 'False', isCorrect: false, sortOrder: 2 },
      ];
    } else if ((type === 1 || type === 2) && editFormik.values.questionType === 3) {
      newOptions = [
        { optionText: '', isCorrect: true, sortOrder: 1 },
        { optionText: '', isCorrect: false, sortOrder: 2 },
      ];
    } else if (type === 1) {
      newOptions = normalizeSingleCorrectOptions(newOptions);
    } else if (![1, 2, 3].includes(type)) {
      newOptions = [];
    }
    editFormik.setFieldValue('questionType', type);
    editFormik.setFieldValue('options', newOptions);
  };

  const handleOpenSettings = (e: React.MouseEvent<HTMLButtonElement>) => {
    setLocalSettings(settings ? { ...settings } : {});
    setSettingsAnchorEl(e.currentTarget);
  };

  const handleOpenAdvancedFilters = (event: React.MouseEvent<HTMLElement>) => {
    setAdvancedDraft({ ...filters });
    setAdvancedAnchorEl(event.currentTarget);
  };

  const handleApplyAdvancedFilters = () => {
    setFilters((current) => ({ ...current, ...advancedDraft }));
    setAdvancedAnchorEl(null);
  };

  const handleClearFilter = (key: string) => {
    setFilters((current) => {
      const next = { ...current };
      delete next[key];
      if (key === 'standardId') {
        delete next.subjectId;
        delete next.chapterId;
      }
      if (key === 'subjectId') delete next.chapterId;
      return next;
    });
  };
  const handleCloseSettings = () => setSettingsAnchorEl(null);
  const handleSaveSettings = async () => {
    if (!localSettings) return;
    try {
      await saveSettings(localSettings).unwrap();
      setSettingsAnchorEl(null);
    } catch (err) {
      console.error('Failed to save settings:', err);
    }
  };

  const statCards = [
    {
      label: 'Total Questions',
      value: dashboard?.totalQuestions || 0,
      icon: 'mingcute:book-2-line',
      color: 'primary' as StatColor,
    },
    {
      label: 'Approved',
      value: dashboard?.approvedQuestions || 0,
      status: 3,
      icon: 'mingcute:check-circle-line',
      color: 'success' as StatColor,
    },
    {
      label: 'Draft',
      value: dashboard?.draftQuestions || 0,
      status: 1,
      icon: 'mingcute:file-line',
      color: 'info' as StatColor,
    },
    {
      label: 'Pending Review',
      value: dashboard?.pendingReview || 0,
      status: 2,
      icon: 'mingcute:time-line',
      color: 'warning' as StatColor,
    },
    {
      label: 'Rejected',
      value: dashboard?.rejectedQuestions || 0,
      status: 4,
      icon: 'mingcute:close-circle-line',
      color: 'error' as StatColor,
    },
  ];

  const questionError = isFetchNextPageError ? undefined : pageError;
  const formatQuestion = useMemo(
    () => questionRowFormatter(classOptions, filterSubjectOptions, filterChapterOptions),
    [classOptions, filterSubjectOptions, filterChapterOptions]
  );
  const questionRows = useMemo(
    () => mergeQuestionPages<QuestionRow>(data?.pages ?? []).map(formatQuestion),
    [data?.pages, formatQuestion]
  );
  const {
    eligibleQuestionIds,
    selectedQuestionIds,
    isBulkSubmitting,
    handleToggleQuestion,
    handleToggleAllEligibleQuestions,
    handleBulkSubmitQuestions,
  } = useQuestionSelection(questionRows, submitQuestion);
  const questionColumns = useQuestionBankColumns({
    classOptions,
    eligibleQuestionIds,
    filterChapterOptions,
    filterSubjectOptions,
    selectedQuestionIds,
    canAdd,
    canDelete,
    canView,
    isApproveLoading,
    isRejectLoading,
    handleToggleAllEligibleQuestions,
    handleToggleQuestion,
    setPreviewQuestion,
    handleSubmitQuestion,
    handleApproveQuestion,
    setRejectQuestionId,
    handleDuplicateQuestion,
    setArchiveQuestionId,
    setDeleteQuestionId,
  });
  const exportQuestions = useQuestionExport(query, questionColumns, formatQuestion);
  const activeFilterEntries = useMemo(
    () => Object.entries(filters).filter(([, value]) => value !== undefined && value !== ''),
    [filters]
  );

  return (
    <Box height="100%" display="flex" flexDirection="column" gap={1}>
      <CustomBreadcrumbs
        sx={{ mb: 1 }}
        heading="Question Bank"
        description="Create, organize, submit, tag and reuse questions for assessment workflows."
        links={[
          { name: 'Academics', href: '/academic/dashboard' },
          { name: 'Examination' },
          { name: 'Question Bank' },
        ]}
        action={
          <Stack direction="row" spacing={1}>
            {canAdd && (
              <Button
                variant="outlined"
                size="small"
                startIcon={<Iconify icon="mingcute:settings-3-line" />}
                disabled={!academicYearId}
                onClick={handleOpenSettings}
              >
                Settings
              </Button>
            )}
            {canAdd && (
              <Button
                variant="contained"
                size="small"
                startIcon={<Iconify icon="mingcute:add-line" />}
                disabled={!academicYearId}
                onClick={handleOpenCreate}
              >
                Create Question
              </Button>
            )}
          </Stack>
        }
      />

      {!academicYearId && (
        <Alert severity="warning" sx={{ borderRadius: 2 }}>
          Please select an academic year to manage the question bank.
        </Alert>
      )}

      {/* Stat Cards */}
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        {statCards.map((card) => (
          <Box key={card.label} sx={{ flex: '1 1 180px', minWidth: 180 }}>
            <StatCard
              {...card}
              isSelected={card.status ? filters.status === card.status : !filters.status}
              onClick={() => {
                if (!card.status) {
                  setFilters((current) => {
                    const next = { ...current };
                    delete next.status;
                    return next;
                  });
                  return;
                }
                setFilters((current) => ({
                  ...current,
                  status: current.status === card.status ? undefined : card.status,
                }));
              }}
              isLoading={isDashboardLoading || isDashboardFetching}
            />
          </Box>
        ))}
      </Stack>

      {/* ── Cascade Scope Filters (API-driven) ──────────────────────────── */}
      <Card
        sx={{
          p: 1,
          borderRadius: 2,
          position: 'sticky',
          top: 0,
          zIndex: 10,
          bgcolor: 'background.paper',
          boxShadow: (t) => `0 4px 16px 0 ${varAlpha(t.vars.palette.grey['500Channel'], 0.08)}`,
          flexShrink: 0,
        }}
      >
        <Stack
          direction={{ xs: 'column', lg: 'row' }}
          spacing={1}
          alignItems={{ xs: 'stretch', lg: 'center' }}
          justifyContent="space-between"
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
            sx={{ flex: 1 }}
          >
            <Box sx={{ minWidth: 100, flex: 1 }}>
              <CustomSelect
                label="Class"
                options={[{ value: ALL_SCOPE_VALUE, label: 'All Classes' }, ...classOptions]}
                value={filters.standardId || ALL_SCOPE_VALUE}
                onChange={(val) =>
                  setFilters((prev) => ({
                    ...prev,
                    standardId:
                      typeof val === 'string' && val !== ALL_SCOPE_VALUE ? val : undefined,
                    subjectId: undefined,
                    chapterId: undefined,
                  }))
                }
              />
            </Box>
            <Box sx={{ minWidth: 100, flex: 1 }}>
              <CustomSelect
                label="Subject"
                options={[
                  { value: ALL_SCOPE_VALUE, label: 'All Subjects' },
                  ...filterSubjectOptions,
                ]}
                value={filters.subjectId || ALL_SCOPE_VALUE}
                isLoading={isFilterSubjectLoading || isFilterSubjectFetching}
                onChange={(val) =>
                  setFilters((prev) => ({
                    ...prev,
                    subjectId: typeof val === 'string' && val !== ALL_SCOPE_VALUE ? val : undefined,
                    chapterId: undefined,
                  }))
                }
              />
            </Box>
            <Box sx={{ minWidth: 100, flex: 1 }}>
              <CustomSelect
                label="Chapter"
                options={[
                  { value: ALL_SCOPE_VALUE, label: 'All Chapters' },
                  ...filterChapterOptions,
                ]}
                value={filters.chapterId || ALL_SCOPE_VALUE}
                isLoading={isFilterChapterLoading || isFilterChapterFetching}
                onChange={(val) =>
                  setFilters((prev) => ({
                    ...prev,
                    chapterId: typeof val === 'string' && val !== ALL_SCOPE_VALUE ? val : undefined,
                  }))
                }
              />
            </Box>
            {(filters.standardId || filters.subjectId || filters.chapterId) && (
              <Button
                size="small"
                variant="text"
                color="error"
                onClick={() => setFilters({})}
                startIcon={<Iconify icon="mingcute:close-line" width={14} />}
              >
                Clear
              </Button>
            )}
          </Stack>

          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            sx={{ alignSelf: { xs: 'flex-start', lg: 'center' } }}
          >
            <Tooltip
              title={
                viewMode === 'table'
                  ? 'Selection is controlled via table header in Table view'
                  : 'Select all draft or rejected questions'
              }
            >
              <span>
                <Checkbox
                  size="small"
                  checked={
                    eligibleQuestionIds.length > 0 &&
                    selectedQuestionIds.size === eligibleQuestionIds.length
                  }
                  indeterminate={
                    selectedQuestionIds.size > 0 &&
                    selectedQuestionIds.size < eligibleQuestionIds.length
                  }
                  disabled={viewMode === 'table' || !eligibleQuestionIds.length}
                  onChange={handleToggleAllEligibleQuestions}
                  inputProps={{ 'aria-label': 'Select all questions eligible for review' }}
                />
              </span>
            </Tooltip>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={viewMode}
              onChange={(_, value) => value && setViewMode(value)}
              aria-label="Question view"
            >
              <ToggleButton value="table">Table</ToggleButton>
              <ToggleButton value="cards">Cards</ToggleButton>
            </ToggleButtonGroup>
            <Button
              size="small"
              variant="soft"
              onClick={handleOpenAdvancedFilters}
              startIcon={<Iconify icon="mingcute:filter-line" />}
            >
              Filters
            </Button>
            <LoadingButton
              size="small"
              variant={selectedQuestionIds.size ? 'contained' : 'soft'}
              color={selectedQuestionIds.size ? 'primary' : 'inherit'}
              loading={isBulkSubmitting}
              disabled={!selectedQuestionIds.size || isBulkSubmitting}
              onClick={handleBulkSubmitQuestions}
              startIcon={<Iconify icon="mingcute:send-line" />}
              sx={{
                minWidth: 155,
                whiteSpace: 'nowrap',
                justifyContent: 'center',
                transition: 'all 0.2s ease',
              }}
            >
              {selectedQuestionIds.size
                ? `Submit (${selectedQuestionIds.size})`
                : 'Submit selected'}
            </LoadingButton>
          </Stack>
        </Stack>
        {!!activeFilterEntries.length && (
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ pt: 1 }}>
            {activeFilterEntries.map(([key, value]) => {
              const label =
                key === 'standardId'
                  ? classOptions.find((item) => item.value === value)?.label || value
                  : key === 'subjectId'
                    ? filterSubjectOptions.find((item) => item.value === value)?.label || value
                    : key === 'chapterId'
                      ? filterChapterOptions.find((item) => item.value === value)?.label || value
                      : formatQuestionBankAdvancedFilterLabel(key, value);
              return (
                <Chip
                  key={key}
                  size="small"
                  variant="outlined"
                  label={label}
                  onDelete={() => handleClearFilter(key)}
                />
              );
            })}
            <Button size="small" color="error" onClick={() => setFilters({})}>
              Clear all
            </Button>
          </Stack>
        )}
      </Card>

      {data && hasNextPage && (
        <QuestionPageNotice
          loaded={questionRows.length}
          total={data.pages[0].totalCount}
          failed={isFetchNextPageError}
          loading={isQuestionFetching}
          loadMore={fetchNextPage}
        />
      )}
      {viewMode === 'table' ? (
        <CustomizableTable
          tableId="question-bank-questions"
          tableTitle="Questions"
          serverSideSearch
          searchFieldProps={{ placeholder: 'Search question text' }}
          searchTerm={search}
          onSearchInputChange={setSearch}
          onServerSearch={setKeyword}
          serverSideSort
          serverSideSortMode="single"
          sorts={sorts}
          onServerSort={(_, next) => setSorts(next)}
          onExport={exportQuestions}
          exportDisabled={!academicYearId || isQuestionFetching || search !== keyword}
          columns={questionColumns}
          data={questionRows}
          isLoading={isQuestionLoading || (isQuestionFetching && !data)}
          isRefreshing={isQuestionFetching && Boolean(data)}
          error={questionError}
          onRetry={retryQuestions}
          getRowAction={(row) => ({
            label: `Preview question ${row.questionText}`,
            onClick: () => setPreviewQuestion(row as QuestionRow),
          })}
          noDataText="No questions found"
        />
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <Scrollbar sx={{ flex: 1, minHeight: 0, pr: 0.5 }}>
            <Box sx={{ pb: 3, pt: 0.5 }}>
              {questionError ? (
                <Alert
                  severity="error"
                  action={
                    <Button color="inherit" size="small" onClick={retryQuestions}>
                      Retry
                    </Button>
                  }
                >
                  Could not load questions.
                </Alert>
              ) : isQuestionFetching && !data ? (
                <Stack spacing={1} aria-label="Loading questions" aria-busy>
                  <Skeleton variant="rounded" height={120} />
                  <Skeleton variant="rounded" height={120} />
                </Stack>
              ) : (
                <QuestionCardsGrid
                  rows={questionRows}
                  selectedIds={selectedQuestionIds}
                  density="compact"
                  onToggle={handleToggleQuestion}
                  onPreview={setPreviewQuestion}
                />
              )}
            </Box>
          </Scrollbar>
        </Box>
      )}

      {/* ── Question Bank Settings Popover ────────────────────────────────── */}
      <QuestionPreviewDrawer
        question={previewQuestion}
        onClose={() => setPreviewQuestion(null)}
        onEdit={(q) => {
          handleOpenEdit(q || previewQuestion);
          setPreviewQuestion(null);
        }}
        onDuplicate={async (q) => {
          const id = (q || previewQuestion)?.id;
          if (id) await handleDuplicateQuestion(id);
          setPreviewQuestion(null);
        }}
        onDelete={(q) => {
          const id = (q || previewQuestion)?.id;
          if (id) setDeleteQuestionId(id);
          setPreviewQuestion(null);
        }}
        onSubmit={async (id) => {
          await handleSubmitQuestion(id);
          setPreviewQuestion(null);
        }}
      />

      <QuestionFilters
        advancedAnchorEl={advancedAnchorEl}
        setAdvancedAnchorEl={setAdvancedAnchorEl}
        advancedDraft={advancedDraft}
        setAdvancedDraft={setAdvancedDraft}
        handleApplyAdvancedFilters={handleApplyAdvancedFilters}
      />

      <QuestionSettings
        settingsAnchorEl={settingsAnchorEl}
        handleCloseSettings={handleCloseSettings}
        handleSaveSettings={handleSaveSettings}
        isSaveSettingsLoading={isSaveSettingsLoading}
        localSettings={localSettings}
        setLocalSettings={setLocalSettings}
      />

      {/* ── Create Question Dialog ─────────────────────────────────────────── */}
      <CreateQuestionDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        initialStandardId={filters.standardId || ''}
        initialSubjectId={filters.subjectId || ''}
        initialChapterId={filters.chapterId || ''}
      />

      {/* ── Edit Question Dialog ───────────────────────────────────────────── */}
      <CustomDialog
        open={editDialogOpen}
        handleClose={() => {
          setEditDialogOpen(false);
          setSelectedQuestion(null);
        }}
        title={
          <Box
            display="flex"
            flexDirection="row"
            gap={1}
            alignItems="center"
            component="span"
            sx={{ fontWeight: 'normal' }}
          >
            <Box component="span" sx={{ fontWeight: 700, fontSize: '1.15rem' }}>
              {`Edit Question${selectedQuestion?.isLocked ? ' (Locked – Versioning)' : ''}`}
            </Box>
            <CustomTooltip
              arrow
              placement="right"
              title="Modify question content, scoring properties, options, or marking schemes."
            >
              <Iconify
                icon={GlobalIcons.info}
                sx={{ cursor: 'pointer' }}
                color="info.main"
                width={16}
                height={16}
              />
            </CustomTooltip>
          </Box>
        }
        maxWidth="md"
        hasForm={false}
      >
        <form
          onSubmit={editFormik.handleSubmit}
          style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}
        >
          <DialogScrollContent>
            {selectedQuestion?.isLocked && (
              <Alert severity="info" sx={{ mb: 2, borderRadius: 1.5 }}>
                This question has been used in a published paper. Saving will create a new version
                (v{(selectedQuestion.versionNumber || 1) + 1}) and submit it for re-approval.
              </Alert>
            )}
            <QuestionFormFields
              formik={editFormik}
              classOptions={classOptions}
              subjectOptions={editSubjectOptions}
              chapterOptions={editChapterOptions}
              isSubjectLoading={isEditSubjectLoading || isEditSubjectFetching}
              isChapterLoading={isEditChapterLoading || isEditChapterFetching}
              onTypeChange={handleEditQuestionTypeChange}
              onOptionChange={handleEditOptionChange}
              settings={settings}
            />
          </DialogScrollContent>

          <DialogActions
            sx={{ px: 3, py: 2, borderTop: '1px solid', borderColor: 'divider', gap: 1 }}
          >
            <CancelButton
              onClick={() => {
                setEditDialogOpen(false);
                setSelectedQuestion(null);
              }}
            />
            <SubmitButton
              loading={isUpdateLoading}
              buttonText="Save Changes"
              startIcon={<Iconify icon="mingcute:save-line" />}
            />
          </DialogActions>
        </form>
      </CustomDialog>

      {/* ── Confirm Delete Question Dialog ── */}
      <ConfirmDialog
        open={!!deleteQuestionId}
        title="Delete Question?"
        content="This action cannot be undone. The question will be permanently deleted from the Question Bank."
        icon="warning"
        onClose={() => setDeleteQuestionId(null)}
        action={
          <LoadingButton
            variant="contained"
            color="error"
            size="small"
            loading={isDeleteLoading}
            onClick={handleConfirmDeleteQuestion}
          >
            Delete
          </LoadingButton>
        }
      />

      {/* ── Confirm Archive Question Dialog ── */}
      <AcademicArchiveDialog
        open={!!archiveQuestionId}
        title="Archive Question"
        titleInfo="Archived questions are unavailable when building new papers. Existing papers that use this question are preserved."
        content="Archive this question?"
        onClose={() => setArchiveQuestionId(null)}
        loading={isArchiveLoading}
        onConfirm={handleConfirmArchiveQuestion}
      />

      <ConfirmDialog
        open={!!rejectQuestionId}
        title="Reject Question?"
        content="This question will be marked as rejected and can be edited before resubmission."
        icon="warning"
        onClose={() => setRejectQuestionId(null)}
        action={
          <LoadingButton
            variant="contained"
            color="error"
            size="small"
            loading={isRejectLoading}
            onClick={handleConfirmRejectQuestion}
          >
            Reject
          </LoadingButton>
        }
      />
    </Box>
  );
}

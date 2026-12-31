'use client';

import type { RootState } from 'src/redux/store';
import type { TabComponentType } from 'src/screens/hr/leave-request';
import type { Division, Standards, Organization } from 'src/types/school';

import { motion } from 'framer-motion';
import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { useSession } from 'next-auth/react';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { academicPermissions } from 'src/constants/academic-menu';
import { useMemo, useState, useEffect, useCallback } from 'react';
import { useGetTenantByIdQuery } from 'src/redux/tenant/tenantApi';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { AcademicInsights } from 'src/screens/academic/components/academic-insights';
import { useGetExamsQuery } from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/schedule-examApi';
import {
  ITimetableSummaryCard,
  TimetableSettingsSummaryCards,
} from 'src/components/timetable-settings-summary-cards/TimetableSettingsSummaryCards';
import {
  Box,
  Card,
  Stack,
  Button,
  Divider,
  Tooltip,
  TextField,
  Accordion,
  Typography,
  Autocomplete,
  LinearProgress,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';
import {
  useGetResultHeaderQuery,
  useFreezeResultMutation,
  usePublishResultMutation,
  useGenerateResultMutation,
  useGetResultReadinessQuery,
} from 'src/redux/academicAPI/ExaminationApi/ResultApi/resultApi';

import { ReportCardDialog } from './ReportCardDialog';
import ResultStudentsTable from './ResultStudentsTable';
import { ExamProgressDialog } from './ExamProgressDialog';
import { getExamMonthRange, getDefaultExamMonth } from '../exam-month-filter';
import { buildResultExamQuery, buildResultExamMonthOptions } from './result-exam-filter';

type ResultHeader = { statusCode: number; status?: string };
type ResultReadiness = {
  checks?: { passed: boolean; severity?: string; label: string; hint?: string }[];
  pendingSubjects?: string[];
  percentage?: number;
  blockerCount?: number;
  warningCount?: number;
  isReady?: boolean;
};

const getWorkflowCopy = (resultHeaderData: ResultHeader | null | undefined) => {
  if (!resultHeaderData) {
    return {
      label: 'Not Generated',
      helper: 'Generate a preview after all required checks pass.',
      icon: 'mdi:file-search-outline',
      color: 'default' as const,
    };
  }

  if (resultHeaderData.statusCode === 0) {
    return {
      label: 'Draft Generated',
      helper: 'Review the preview and publish when it is correct.',
      icon: 'mdi:file-document-edit-outline',
      color: 'warning' as const,
    };
  }

  if (resultHeaderData.statusCode === 1) {
    return {
      label: 'Published',
      helper: 'Results are visible in downstream academic/report flows.',
      icon: 'mdi:publish',
      color: 'success' as const,
    };
  }

  return {
    label: 'Locked',
    helper: 'Published results are frozen for audit-safe reporting.',
    icon: 'mdi:lock-outline',
    color: 'error' as const,
  };
};

const getResultReadinessSummary = (readinessData: ResultReadiness | null | undefined) => {
  const checks = readinessData?.checks ?? [];
  const passedCount = checks.filter((check) => check.passed).length;
  const pendingSubjects: string[] = readinessData?.pendingSubjects ?? [];

  return {
    checks,
    passedCount,
    readinessPercentage:
      typeof readinessData?.percentage === 'number'
        ? readinessData.percentage
        : checks.length
          ? Math.round((passedCount / checks.length) * 100)
          : 0,
    blockerCount:
      readinessData?.blockerCount ??
      checks.filter((check) => !check.passed && check.severity !== 'warning').length,
    warningCount:
      readinessData?.warningCount ??
      checks.filter((check) => !check.passed && check.severity === 'warning').length,
    pendingSubjects,
  };
};

function ResultWorkflowPanel({
  readinessData,
  resultHeaderData,
  selectedExamName,
  selectedClassName,
  selectedDivisionName,
}: {
  readinessData: ResultReadiness | null | undefined;
  resultHeaderData: ResultHeader | null | undefined;
  selectedExamName: string;
  selectedClassName: string;
  selectedDivisionName: string;
}) {
  const workflow = getWorkflowCopy(resultHeaderData);
  const { checks, readinessPercentage, blockerCount, warningCount, pendingSubjects } =
    getResultReadinessSummary(readinessData);

  return (
    <Card variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
      <Stack spacing={1.5}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          justifyContent="space-between"
          spacing={1}
        >
          <Box minWidth={0}>
            <Typography variant="subtitle2" fontWeight={700}>
              Result readiness
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {selectedExamName || 'Selected exam'} · {selectedClassName || 'Class'} /{' '}
              {selectedDivisionName || 'Division'}
            </Typography>
          </Box>
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
            <Label variant="soft" color={workflow.color}>
              {workflow.label}
            </Label>
            <Label variant="soft" color={blockerCount ? 'error' : 'success'}>
              {blockerCount} Blockers
            </Label>
            <Label variant="soft" color={warningCount ? 'warning' : 'success'}>
              {warningCount} Warnings
            </Label>
          </Stack>
        </Stack>

        <Box>
          <Stack direction="row" justifyContent="space-between" spacing={1} sx={{ mb: 0.75 }}>
            <Typography variant="caption" color="text.secondary">
              {readinessData?.isReady ? 'Required checks are complete.' : workflow.helper}
            </Typography>
            <Typography variant="caption" color="text.secondary" fontWeight={700}>
              {readinessPercentage}%
            </Typography>
          </Stack>
          <LinearProgress
            variant="determinate"
            value={Math.min(100, Math.max(0, readinessPercentage))}
            sx={{ height: 8, borderRadius: 999 }}
            color={readinessData?.isReady ? 'success' : 'warning'}
          />
        </Box>

        <Stack divider={<Divider flexItem />}>
          {checks.map((check) => {
            const checkColor = check.passed
              ? 'success'
              : check.severity === 'warning'
                ? 'warning'
                : 'error';

            return (
              <Stack
                key={check.label}
                direction="row"
                alignItems="flex-start"
                spacing={1}
                sx={{ py: 1.25 }}
              >
                <Iconify
                  icon={check.passed ? 'mdi:check-circle' : 'mdi:alert-circle-outline'}
                  width={18}
                  sx={{ mt: 0.15, color: `${checkColor}.main`, flexShrink: 0 }}
                />
                <Box minWidth={0} flex={1}>
                  <Typography variant="body2" fontWeight={600}>
                    {check.label}
                  </Typography>
                  {check.hint && (
                    <Typography variant="caption" color="text.secondary" display="block">
                      {check.hint}
                    </Typography>
                  )}
                </Box>
                <Label variant="soft" color={checkColor}>
                  {check.passed ? 'Complete' : check.severity === 'warning' ? 'Warning' : 'Blocker'}
                </Label>
              </Stack>
            );
          })}
        </Stack>

        {pendingSubjects.length > 0 && (
          <Stack spacing={0.75}>
            <Typography variant="caption" color="text.secondary" fontWeight={600}>
              Subjects needing attention
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {pendingSubjects.slice(0, 5).map((subject) => (
                <Label key={subject} variant="soft" color="warning">
                  {subject}
                </Label>
              ))}
              {pendingSubjects.length > 5 && (
                <Label variant="soft" color="warning">
                  +{pendingSubjects.length - 5} more
                </Label>
              )}
            </Stack>
          </Stack>
        )}
      </Stack>
    </Card>
  );
}

// ─── Analytics Cards ────────────────────────────────────────────────────────

interface AnalyticsCardsProps {
  appeared: number;
  passed: number;
  failed: number;
  passPercentage: number;
  highestPercentage: number;
  averagePercentage: number;
}

function AnalyticsCards({
  appeared,
  passed,
  failed,
  passPercentage,
  highestPercentage,
  averagePercentage,
}: AnalyticsCardsProps) {
  const cards: ITimetableSummaryCard[] = [
    { label: 'Appeared', value: appeared, icon: 'mdi:account-group', color: 'info' },
    { label: 'Passed', value: passed, icon: 'mdi:check-decagram', color: 'success' },
    { label: 'Failed', value: failed, icon: 'mdi:close-circle', color: 'error' },
    { label: 'Pass %', value: `${passPercentage}%`, icon: 'mdi:chart-donut', color: 'primary' },
    { label: 'Highest %', value: `${highestPercentage}%`, icon: 'mdi:trophy', color: 'warning' },
    { label: 'Average %', value: `${averagePercentage}%`, icon: 'mdi:trending-up', color: 'info' },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
    >
      <Accordion
        defaultExpanded={false}
        disableGutters
        elevation={0}
        sx={{
          mb: 1,
          borderRadius: 1.5,
          border: '1px solid',
          borderColor: 'divider',
          overflow: 'hidden',
          '&:before': { display: 'none' },
        }}
      >
        <AccordionSummary
          expandIcon={<Iconify icon="eva:chevron-down-fill" width={18} />}
          sx={{
            px: 2,
            minHeight: 44,
            bgcolor: 'background.neutral',
            borderBottom: '1px solid',
            borderColor: 'divider',
            '&.Mui-expanded': { minHeight: 44 },
            '& .MuiAccordionSummary-content': {
              alignItems: 'center',
              my: 0.75,
              '&.Mui-expanded': { my: 0.75 },
            },
          }}
        >
          <Typography variant="subtitle2">Result Analytics Overview</Typography>
        </AccordionSummary>
        <AccordionDetails sx={{ p: 1, pb: 0.5 }}>
          <TimetableSettingsSummaryCards cards={cards} />
        </AccordionDetails>
      </Accordion>
    </motion.div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────

const ResultCreation = (_props: TabComponentType) => {
  const { permissions } = useSelector((state: RootState) => state.auth);
  const resultPermission = academicPermissions.examination.resultCreation;
  const canViewReportCard = hasGrantedPermission(permissions, `${resultPermission}.View`);
  const canGenerate = hasGrantedPermission(permissions, `${resultPermission}.Generate`);
  const canPublish = hasGrantedPermission(permissions, `${resultPermission}.Publish`);
  const canFreeze = hasGrantedPermission(permissions, `${resultPermission}.Freeze`);
  const canViewMarks = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.recordMarks}.View`
  );
  const insightsDrawer = useBoolean();
  const examProgress = useBoolean();
  const reportCardDemo = useBoolean();
  const { currentMedium: medium, currentYear } = useSelector(
    (state: RootState) => state.globalState
  );

  const session = useSession();
  const user = session.data as typeof session.data & { profile?: { tenantid?: string } };
  const { data: tenantData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetTenantByIdQuery,
    params: user?.profile?.tenantid,
    options: {
      skip: !user?.profile?.tenantid,
      refetchOnMountOrArgChange: false,
    },
  });
  const schoolName = tenantData?.extraProperties?.InstituteName || 'Shiksha Mitra Public School';

  // ─── Filter states ─────────────────────────────────────────────────────
  const [allClass, setAllClass] = useState<Standards[]>([]);
  const [allDivision, setAllDivision] = useState<Division[]>([]);
  const [classes, setClass] = useState<string>('');
  const [division, setDivision] = useState<string>('');
  const [examId, setExamId] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const monthOptions = useMemo(() => buildResultExamMonthOptions(currentYear), [currentYear]);
  const selectedMonthRange = useMemo(
    () => getExamMonthRange(monthOptions, selectedMonth),
    [monthOptions, selectedMonth]
  );

  useEffect(() => {
    const allClasses: Standards[] =
      medium?.educationMediumStages?.flatMap((stage: Organization) => stage.standards || []) || [];
    setAllClass(allClasses);
    if (allClasses.length > 0) setClass(allClasses[0]?.id || '');
  }, [medium]);

  useEffect(() => {
    const divs: Division[] = allClass.find((c) => c?.id === classes)?.divisions || [];
    setAllDivision(divs);
    setDivision(divs[0]?.id || '');
    setExamId('');
  }, [allClass, classes]);

  useEffect(() => {
    setExamId('');
  }, [division]);

  useEffect(() => {
    setSelectedMonth(getDefaultExamMonth(monthOptions));
    setExamId('');
  }, [monthOptions]);

  // ─── Exams dropdown ────────────────────────────────────────────────────
  const {
    currentData: examData,
    isLoading: isExamLoading,
    isFetching: isExamFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExamsQuery,
    params: buildResultExamQuery(medium?.id, classes, division, selectedMonthRange),
    options: { skip: !(medium?.id && classes && division && selectedMonthRange) },
  });

  const examOptions = useMemo<{ examId: string; examName: string }[]>(() => {
    const raw = examData?.data?.items ?? examData?.items ?? [];
    return raw.map((e: { examId?: string; id?: string; examName?: string; name?: string }) => ({
      examId: e.examId ?? e.id ?? '',
      examName: e.examName ?? e.name ?? '',
    }));
  }, [examData]);

  const allFiltersSet = Boolean(
    medium?.id &&
    classes &&
    division &&
    examId &&
    selectedMonthRange &&
    examOptions.some((option) => option.examId === examId)
  );

  // ─── Result header & analytics ─────────────────────────────────────────
  const { currentData: rawResultHeaderData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetResultHeaderQuery,
    params: { examId, divisionId: division },
    options: { skip: !allFiltersSet },
    popupConfig: { error: false },
  });

  const {
    currentData: rawReadinessData,
    isFetching: isReadinessFetching,
    error: readinessError,
    refetch: refetchReadiness,
  } = useQueryAndMutation<typeof useGetResultReadinessQuery>({
    type: 'query',
    currentQueryAndMutation: useGetResultReadinessQuery,
    params: { examId, divisionId: division, includeSubjectProgress: true },
    options: { skip: !allFiltersSet },
    popupConfig: { error: false },
  });

  const resultHeaderData = allFiltersSet ? rawResultHeaderData : null;
  const readinessData = allFiltersSet ? rawReadinessData : null;
  const readinessSummary = getResultReadinessSummary(readinessData);

  const [generateResult, { isLoading: isGenerating }] = useQueryAndMutation<
    typeof useGenerateResultMutation
  >({
    type: 'mutation',
    currentQueryAndMutation: useGenerateResultMutation,
    popupConfig: { error: true, errorMessage: 'Failed to generate result.' },
  });

  const [publishResult, { isLoading: isPublishing }] = useQueryAndMutation<
    typeof usePublishResultMutation
  >({
    type: 'mutation',
    currentQueryAndMutation: usePublishResultMutation,
    popupConfig: { error: true, errorMessage: 'Failed to publish result.' },
  });

  const [freezeResult, { isLoading: isFreezing }] = useQueryAndMutation<
    typeof useFreezeResultMutation
  >({
    type: 'mutation',
    currentQueryAndMutation: useFreezeResultMutation,
    popupConfig: { error: true, errorMessage: 'Failed to freeze result.' },
  });

  const handleGenerate = useCallback(async () => {
    if (!canGenerate || !allFiltersSet) return;
    try {
      const result = await generateResult({
        examId,
        divisionId: division,
        forceRegenerate: true,
      }).unwrap();
      shikshaMitraToast.success({
        message: `Result preview generated. ${result?.passed ?? 0} passed out of ${result?.totalStudents ?? 0} students.`,
      });
    } catch {
      // error handled by useQueryAndMutation popupConfig
    }
  }, [canGenerate, allFiltersSet, generateResult, examId, division]);

  const handlePublish = useCallback(async () => {
    if (!canPublish || !resultHeaderData?.id) return;
    try {
      await publishResult({ resultHeaderId: resultHeaderData.id }).unwrap();
      shikshaMitraToast.success({ message: 'Result published successfully!' });
    } catch {
      // error handled by useQueryAndMutation popupConfig
    }
  }, [canPublish, resultHeaderData, publishResult]);

  const handleFreeze = useCallback(async () => {
    if (!canFreeze || !resultHeaderData?.id) return;
    try {
      await freezeResult({ resultHeaderId: resultHeaderData.id }).unwrap();
      shikshaMitraToast.success({ message: 'Result frozen successfully.' });
    } catch {
      // error handled by useQueryAndMutation popupConfig
    }
  }, [canFreeze, resultHeaderData, freezeResult]);

  const selectedExamName = examOptions.find((o) => o.examId === examId)?.examName || '';
  const selectedClassName = allClass.find((c) => c?.id === classes)?.name || '';
  const selectedDivisionName = allDivision.find((d) => d?.id === division)?.name || '';
  const progressSelection = useMemo(
    () => ({
      academicYearId: currentYear?.id ?? '',
      academicMediumId: medium?.id ?? '',
      classId: classes,
      divisionId: division,
      examId,
      month: selectedMonth,
    }),
    [currentYear?.id, medium?.id, classes, division, examId, selectedMonth]
  );
  const selectedGroup = [selectedClassName, selectedDivisionName].filter(Boolean).join(' / ');
  const progressContext = [selectedExamName, selectedGroup].filter(Boolean).join(' · ');

  const statusChipColor = (
    code: number | undefined
  ): 'default' | 'warning' | 'success' | 'error' => {
    if (code === 0) return 'warning';
    if (code === 1) return 'success';
    if (code === 2) return 'error';
    return 'default';
  };

  // ─── Render ────────────────────────────────────────────────────────────
  return (
    <Box
      sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, minWidth: 0 }}
    >
      {/* Breadcrumbs */}
      <CustomBreadcrumbs
        sx={{ mb: 1 }}
        heading="Result Creation"
        description={
          <Box sx={{ p: 1.5, maxWidth: 350 }}>
            <Typography variant="subtitle2" fontWeight={700} gutterBottom>
              Result Creation Workflow
            </Typography>
            <Box component="ol" sx={{ m: 0, pl: 2.5, '& li': { mb: 0.5 } }}>
              <Typography component="li" variant="caption" color="text.secondary">
                <strong>Context Selection</strong> — Select Class, Division, and Exam to begin.
              </Typography>
              <Typography component="li" variant="caption" color="text.secondary">
                <strong>Readiness Check</strong> — Ensure all subject marks are entered and there
                are no blockers.
              </Typography>
              <Typography component="li" variant="caption" color="text.secondary">
                <strong>Draft Generation</strong> — Click &quot;Generate Result&quot; to compute
                totals, percentages, and ranks.
              </Typography>
              <Typography component="li" variant="caption" color="text.secondary">
                <strong>Publish</strong> — Review the draft. Click &quot;Publish&quot; to finalize,
                lock, and make results available for reporting.
              </Typography>
            </Box>
          </Box>
        }
        links={[
          { name: 'Academics', href: '/academic/dashboard' },
          { name: 'Examination' },
          { name: 'Result Creation' },
        ]}
        action={
          <Box display="flex" gap={1} flexWrap="wrap" alignItems="center">
            {canViewReportCard && (
              <Button
                variant="outlined"
                size="small"
                color="inherit"
                startIcon={<Iconify icon="mdi:file-document-outline" />}
                onClick={reportCardDemo.onTrue}
              >
                Report card demo
              </Button>
            )}
            {resultHeaderData && (
              <Label variant="soft" color={statusChipColor(resultHeaderData.statusCode)}>
                <Iconify
                  icon={
                    resultHeaderData.statusCode === 2
                      ? 'mdi:lock-outline'
                      : resultHeaderData.statusCode === 1
                        ? 'mdi:check-circle-outline'
                        : 'mdi:clock-outline'
                  }
                  width={14}
                  sx={{ mr: 0.5 }}
                />
                {resultHeaderData.status}
              </Label>
            )}

            {canGenerate && allFiltersSet && !resultHeaderData && (
              <LoadingButton
                variant="contained"
                size="small"
                loading={isGenerating}
                disabled={!readinessData?.isReady}
                startIcon={<Iconify icon="mdi:calculator-variant-outline" />}
                onClick={handleGenerate}
                sx={{ minWidth: 145 }}
              >
                Generate Preview
              </LoadingButton>
            )}

            {canPublish &&
              (!allFiltersSet || !resultHeaderData || resultHeaderData?.statusCode === 0) && (
                <Tooltip
                  title={
                    !allFiltersSet
                      ? 'Select class, division, and exam to publish results'
                      : !resultHeaderData
                        ? 'Generate result preview first'
                        : ''
                  }
                >
                  <span>
                    <LoadingButton
                      variant="contained"
                      size="small"
                      loading={isPublishing}
                      disabled={!allFiltersSet || !resultHeaderData}
                      startIcon={<Iconify icon="mdi:publish" />}
                      onClick={handlePublish}
                      sx={{ minWidth: 110 }}
                    >
                      Publish
                    </LoadingButton>
                  </span>
                </Tooltip>
              )}

            {canFreeze && resultHeaderData?.statusCode === 1 && (
              <LoadingButton
                variant="contained"
                color="error"
                size="small"
                loading={isFreezing}
                startIcon={<Iconify icon="mdi:lock-outline" />}
                onClick={handleFreeze}
                sx={{ minWidth: 110 }}
              >
                Freeze
              </LoadingButton>
            )}
          </Box>
        }
      />

      {/* Filter Box */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.4 }}
      >
        <Box
          display="flex"
          flexWrap="wrap"
          alignItems="center"
          sx={{
            borderRadius: '8px',
            bgcolor: 'background.paper',
            boxShadow: 'var(--shadows-3)',
            p: 1,
            gap: 1,
            mb: 1,
          }}
        >
          <CustomSelect
            options={allClass}
            label="Class"
            value={classes}
            onChange={(val) => setClass(val as string)}
            labelKey="name"
            valueKey="id"
            formControlProps={{ sx: { width: { xs: '100%', sm: 176 } } }}
          />
          <CustomSelect
            options={allDivision}
            label="Division"
            value={division}
            onChange={(val) => setDivision(val as string)}
            labelKey="name"
            valueKey="id"
            formControlProps={{ sx: { width: { xs: '100%', sm: 112 } } }}
            disabled={!classes}
          />
          <CustomSelect
            options={monthOptions}
            label="Month"
            value={selectedMonth}
            onChange={(val) => {
              setSelectedMonth(val as string);
              setExamId('');
            }}
            labelKey="label"
            valueKey="value"
            formControlProps={{ sx: { width: { xs: '100%', sm: 164 } } }}
            disabled={!division || monthOptions.length === 0}
          />
          <Autocomplete
            sx={{ width: { xs: '100%', sm: 224 } }}
            disabled={!division || !selectedMonth}
            loading={isExamLoading || isExamFetching}
            options={examOptions}
            getOptionLabel={(option) => option.examName || ''}
            isOptionEqualToValue={(option, value) => option.examId === value.examId}
            value={examOptions.find((opt) => opt.examId === examId) || null}
            onChange={(_event, newValue) => {
              setExamId(newValue?.examId || '');
            }}
            renderInput={(params) => <TextField {...params} label="Exam" size="small" fullWidth />}
          />
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ ml: 'auto' }}>
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<Iconify icon="solar:checklist-outline" width={18} />}
              onClick={examProgress.onTrue}
              disabled={!allFiltersSet}
            >
              Exam Progress
            </Button>
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<Iconify icon="solar:chart-2-outline" width={18} />}
              onClick={insightsDrawer.onTrue}
              disabled={!allFiltersSet || !readinessData?.checks?.length}
              sx={{ whiteSpace: 'nowrap' }}
            >
              View all insights
            </Button>
          </Stack>
        </Box>
      </motion.div>

      <ExamProgressDialog
        open={allFiltersSet && examProgress.value}
        onClose={examProgress.onFalse}
        progress={readinessData?.subjectProgress}
        isLoading={isReadinessFetching}
        error={readinessError}
        onRetry={refetchReadiness}
        canViewMarks={canViewMarks}
        selection={progressSelection}
        contextLabel={progressContext}
      />

      <AcademicInsights
        title="Result creation insights"
        description="Result readiness and validation checks for the selected exam, class and division."
        metrics={[]}
        chart={{
          title: 'Readiness check overview',
          description: 'Passed, blocked, and warning checks for result generation.',
          categories: ['Passed', 'Blockers', 'Warnings'],
          values: [
            readinessSummary.passedCount,
            readinessSummary.blockerCount,
            readinessSummary.warningCount,
          ],
          seriesName: 'Checks',
          monochrome: true,
          summary: [
            { label: 'Passed', value: readinessSummary.passedCount },
            { label: 'Blockers', value: readinessSummary.blockerCount },
            { label: 'Warnings', value: readinessSummary.warningCount },
          ],
          emptyMessage: 'No result readiness checks are available.',
        }}
        afterChart={
          allFiltersSet && readinessData?.checks?.length > 0 ? (
            <ResultWorkflowPanel
              readinessData={readinessData}
              resultHeaderData={resultHeaderData}
              selectedExamName={selectedExamName}
              selectedClassName={selectedClassName}
              selectedDivisionName={selectedDivisionName}
            />
          ) : null
        }
        open={insightsDrawer.value}
        onClose={insightsDrawer.onFalse}
        hideTrigger
      />

      {/* Analytics Cards — sourced directly from ResultHeaderDto (includes all counts) */}
      {resultHeaderData && (
        <AnalyticsCards
          appeared={resultHeaderData.appeared}
          passed={resultHeaderData.passed}
          failed={resultHeaderData.failed}
          passPercentage={resultHeaderData.passPercentage}
          highestPercentage={resultHeaderData.highestPercentage}
          averagePercentage={resultHeaderData.averagePercentage}
        />
      )}

      <ResultStudentsTable
        key={`${classes}-${division}-${examId}`}
        examId={allFiltersSet ? examId : ''}
        divisionId={division}
        examName={selectedExamName}
        schoolName={schoolName}
        canViewReportCard={canViewReportCard}
        canPublishReportCard={canPublish}
      />
      {canViewReportCard && reportCardDemo.value && (
        <ReportCardDialog mode="demo" onClose={reportCardDemo.onFalse} />
      )}
    </Box>
  );
};

export default ResultCreation;

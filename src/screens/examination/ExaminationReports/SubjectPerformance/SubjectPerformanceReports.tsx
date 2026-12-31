'use client';

import type { RootState } from 'src/redux/store';
import type { Medium, Division, Standards, Organization } from 'src/types/school';

import { useFormik } from 'formik';
import { cloneDeep } from 'lodash';
import { useSelector } from 'react-redux';
import { Box, Grid, Card } from '@mui/material';
import { useMemo, useState, useEffect } from 'react';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import ShakingTextField from 'src/components/shaking-text-field';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { examScheduledStatus } from 'src/enums/exam-scheduled-status';
import { ResponsiveMultiSelect } from 'src/components/responsiveMultiSelect';
import { useReportSubjects } from 'src/screens/academic/components/useReportSubjects';
import { ReportSubmitActions } from 'src/screens/academic/components/ReportSubmitActions';
import { useCreateAcademicReportExportMutation } from 'src/redux/academicAPI/AcademicReportApi';
import { useGetExamsQuery } from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/schedule-examApi';
import { useGetGradeScalingsQuery } from 'src/redux/academicAPI/ExaminationApi/examSetting/grade-scalling-api';
import {
  ExamReportTitle,
  ExamReportApiTypeMap,
  SubjectPerformanceAnalysisReportMap,
} from 'src/enums/examination-reports';

import { useValidGrades } from '../useExamReportFields';
import { ReportDivisionField } from '../ReportDivisionField';
import { reportExams, getApiItems } from '../report-selection';
import { getExamValidationSchema } from '../getExamReportValidationSchema';
import { ReportExamField, ReportScopeFields } from '../ExamReportScopeFields';
import ExaminationReportPreviewDrawer from '../ExaminationReportPreviewDrawer';

const SELECTABLE_SETTING_STATUSES = new Set([0, 2, 'Active', 'SystemDefault']);

type Scale = { status?: number | string; gradingScale?: { grade?: string }[] };
const isSelectableSetting = (item: unknown): item is Scale =>
  !!item &&
  typeof item === 'object' &&
  (!('status' in item) ||
    item.status == null ||
    ((typeof item.status === 'string' || typeof item.status === 'number') &&
      SELECTABLE_SETTING_STATUSES.has(item.status)));

const SubjectPerformanceReportFieldsMap: Record<ExamReportTitle, string[]> = {
  [ExamReportTitle.AverageSubjectMarkAnalysis]: [
    'organizations',
    'standards',
    'divisions',
    'exam',
    'subjects',
  ],
  [ExamReportTitle.SubjectAverageClassMarkAnalysisDivisionWise]: [
    'organizations',
    'standards',
    'divisions',
    'exam',
    'subjects',
  ],
  [ExamReportTitle.StudentGradeAnalysisSubjectWise]: [
    'organizations',
    'standards',
    'divisions',
    'subjects',
    'exam',
  ],
  [ExamReportTitle.SubjectWiseGradeList]: [
    'organizations',
    'standards',
    'divisions',
    'subject',
    'exam',
    'grade',
  ],
  [ExamReportTitle.ResultListPassFailAnalysisSubjectWise]: [
    'organizations',
    'standards',
    'divisions',
    'exam',
    'subjects',
  ],
  [ExamReportTitle.ResultListSubjectGradeAnalysis]: [
    'organizations',
    'standards',
    'divisions',
    'exam',
    'subjects',
  ],
  [ExamReportTitle.ResultListWithSubject]: ['organizations', 'standards', 'divisions', 'exam'],
  [ExamReportTitle.ResultListWithSubjectFailedDetails]: [
    'organizations',
    'standards',
    'divisions',
    'exam',
  ],
  [ExamReportTitle.ResultListWithSubjectGrade]: [
    'organizations',
    'standards',
    'divisions',
    'subjects',
    'exam',
  ],
  [ExamReportTitle.ResultListWithSubjectSmall]: ['organizations', 'standards', 'divisions', 'exam'],
  [ExamReportTitle.ResultListWithSubjectWithGrace]: [
    'organizations',
    'standards',
    'divisions',
    'exam',
    'subjects',
  ],
  [ExamReportTitle.BrightStudentAnalysis]: [],
  [ExamReportTitle.BrightStudentListSubjectWise]: [],
  [ExamReportTitle.GenderWiseGradeAnalysis]: [],
  [ExamReportTitle.MarkListWithAllSubject]: [],
  [ExamReportTitle.ResultList]: [],
  [ExamReportTitle.ResultListConsolidateVerify]: [],
  [ExamReportTitle.ResultListConsolidateWithMarkGrade]: [],
  [ExamReportTitle.ResultListConsolidateWithMarks]: [],
  [ExamReportTitle.ResultListConsolidateWithMarksSiddhiKrupa]: [],
  [ExamReportTitle.ResultListOneGrade]: [],
  [ExamReportTitle.ResultListOneMark]: [],
  [ExamReportTitle.ResultListTwoMark]: [],
  [ExamReportTitle.ResultOverAllSynopsis]: [],
  [ExamReportTitle.ResultStatisticsReport]: [],
  [ExamReportTitle.ResultWithAllSubjectList]: [],
  [ExamReportTitle.ResultListOverallGradeAnalysis]: [],
  [ExamReportTitle.ResultListPassFailOverAllAnalysis]: [],
  [ExamReportTitle.StudentAllBatchResult]: [],
  [ExamReportTitle.StudentAllExamResult]: [],
  [ExamReportTitle.StudentGradeAnalysis]: [],
  [ExamReportTitle.WeakStudentAnalysis]: [],
  [ExamReportTitle.WeakStudentAnalysisSubjectWise]: [],
};

const SubjectPerformanceReportRequiredFieldsMap: Record<ExamReportTitle, string[]> = {
  [ExamReportTitle.AverageSubjectMarkAnalysis]: ['organizations', 'standards', 'divisions', 'exam'],
  [ExamReportTitle.SubjectAverageClassMarkAnalysisDivisionWise]: [
    'organizations',
    'standards',
    'divisions',
    'exam',
  ],
  [ExamReportTitle.StudentGradeAnalysisSubjectWise]: [
    'organizations',
    'standards',
    'subjects',
    'exam',
  ],
  [ExamReportTitle.SubjectWiseGradeList]: ['organizations', 'standards', 'subject', 'exam'],
  [ExamReportTitle.ResultListPassFailAnalysisSubjectWise]: [
    'organizations',
    'standards',
    'subjects',
    'exam',
  ],
  [ExamReportTitle.ResultListSubjectGradeAnalysis]: [
    'organizations',
    'standards',
    'subjects',
    'exam',
  ],
  [ExamReportTitle.ResultListWithSubject]: ['organizations', 'standards', 'exam'],
  [ExamReportTitle.ResultListWithSubjectFailedDetails]: ['organizations', 'standards', 'exam'],
  [ExamReportTitle.ResultListWithSubjectGrade]: ['organizations', 'standards', 'subjects', 'exam'],
  [ExamReportTitle.ResultListWithSubjectSmall]: ['organizations', 'standards', 'exam'],
  [ExamReportTitle.ResultListWithSubjectWithGrace]: ['organizations', 'standards', 'exam'],
  [ExamReportTitle.BrightStudentAnalysis]: [],
  [ExamReportTitle.BrightStudentListSubjectWise]: [],
  [ExamReportTitle.GenderWiseGradeAnalysis]: [],
  [ExamReportTitle.MarkListWithAllSubject]: [],
  [ExamReportTitle.ResultList]: [],
  [ExamReportTitle.ResultListConsolidateVerify]: [],
  [ExamReportTitle.ResultListConsolidateWithMarkGrade]: [],
  [ExamReportTitle.ResultListConsolidateWithMarks]: [],
  [ExamReportTitle.ResultListConsolidateWithMarksSiddhiKrupa]: [],
  [ExamReportTitle.ResultListOneGrade]: [],
  [ExamReportTitle.ResultListOneMark]: [],
  [ExamReportTitle.ResultListTwoMark]: [],
  [ExamReportTitle.ResultOverAllSynopsis]: [],
  [ExamReportTitle.ResultStatisticsReport]: [],
  [ExamReportTitle.ResultWithAllSubjectList]: [],
  [ExamReportTitle.ResultListOverallGradeAnalysis]: [],
  [ExamReportTitle.ResultListPassFailOverAllAnalysis]: [],
  [ExamReportTitle.StudentAllBatchResult]: [],
  [ExamReportTitle.StudentAllExamResult]: [],
  [ExamReportTitle.StudentGradeAnalysis]: [],
  [ExamReportTitle.WeakStudentAnalysis]: [],
  [ExamReportTitle.WeakStudentAnalysisSubjectWise]: [],
};

const examReportInitialValues = {
  report: '' as unknown as ExamReportTitle,
  organizations: '',
  standards: '',
  divisions: [] as string[],
  exam: '',
  subjects: [] as string[],
  subject: '',
  grade: [] as string[],
};

const SubjectPerformanceReports = ({
  report,
  onSuccess,
}: {
  report: string;
  onSuccess?: () => void;
}) => {
  const mappedReport = SubjectPerformanceAnalysisReportMap.find((opt) => opt.label === report)
    ?.name as ExamReportTitle;

  const { currentMedium: medium } = useSelector((state: RootState) => state.globalState);

  const [allOrganization, setAllOrganization] = useState<Organization[]>([]);
  const [allClass, setAllClass] = useState<Standards[]>([]);
  const [allDivision, setAllDivision] = useState<Division[]>([]);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [reportRequest, setReportRequest] =
    useState<React.ComponentProps<typeof ExaminationReportPreviewDrawer>['reportRequest']>(null);
  const [submitType, setSubmitType] = useState<'preview' | 'export'>('preview');

  const currentFields = useMemo(
    () => SubjectPerformanceReportFieldsMap[mappedReport] || [],
    [mappedReport]
  );

  const currentRequiredFields = useMemo(
    () => SubjectPerformanceReportRequiredFieldsMap[mappedReport] || [],
    [mappedReport]
  );

  const showField = (field: string) => currentFields.includes(field);
  const isRequired = (field: string) => currentRequiredFields.includes(field);

  const [dynamicSchema, setDynamicSchema] = useState(
    getExamValidationSchema(currentFields, currentRequiredFields)
  );

  const [createExport, { isLoading: isExportCreating }] = useQueryAndMutation<
    typeof useCreateAcademicReportExportMutation
  >({
    type: 'mutation',
    currentQueryAndMutation: useCreateAcademicReportExportMutation,
    popupConfig: { error: true, errorMessage: 'Failed to initiate export' },
  });

  const formik = useFormik({
    initialValues: {
      ...examReportInitialValues,
      report: mappedReport,
    },
    enableReinitialize: true,
    validationSchema: dynamicSchema,
    onSubmit: async (values, { setSubmitting }) => {
      const requestPayload = {
        reportType: ExamReportApiTypeMap[mappedReport],
        filters: {
          classIds: values.standards ? [values.standards] : [],
          divisionIds: values.divisions.filter((id) => id !== 'all'),
          examId: values.exam || null,
          subjectIds:
            values.subjects.filter((id) => id !== 'all').length > 0
              ? values.subjects.filter((id) => id !== 'all')
              : values.subject
                ? [values.subject]
                : null,
          grade: values.grade.length > 0 ? values.grade[0] : null,
        },
      };

      if (submitType === 'preview') {
        setReportRequest(requestPayload);
        setPreviewOpen(true);
      } else if (submitType === 'export') {
        try {
          const res = await createExport({ ...requestPayload, format: 'pdf' }).unwrap();
          shikshaMitraToast.success({
            message: `Export job queued successfully! Status: ${res.status || 'Queued'}`,
          });
          if (onSuccess) onSuccess();
        } catch {
          // Error is handled by popupConfig
        }
      }
      setSubmitting(false);
    },
  });

  const shouldLoadExams = showField('exam') && Boolean((medium as Medium)?.id);
  const shouldLoadSubjects =
    (showField('subjects') || showField('subject')) &&
    Boolean((medium as Medium)?.id) &&
    Boolean(formik.values.standards);
  const shouldLoadGrades = showField('grade') && Boolean((medium as Medium)?.id);

  const {
    data: examData,
    isLoading: isExamLoading,
    isFetching: isExamFetching,
    isError: isExamError,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExamsQuery,
    params: {
      AcademicMediumId: (medium as Medium)?.id,
      Status: examScheduledStatus.Completed,
    },
    options: {
      skip: !shouldLoadExams,
    },
  });

  const { subjectOptions, isSubjectLoading, isSubjectFetching } = useReportSubjects(
    medium?.id,
    formik.values.standards || '',
    shouldLoadSubjects,
    true
  );

  const {
    data: gradeScalingData,
    isLoading: isGradeLoading,
    isFetching: isGradeFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetGradeScalingsQuery,
    params: { academicMediumId: (medium as Medium)?.id, includeArchived: false },
    options: {
      skip: !shouldLoadGrades,
    },
  });

  const examOptions = useMemo(
    () =>
      reportExams(examData)
        .map((exam) => ({
          id: exam.examId ?? exam.id ?? '',
          name: exam.examName ?? exam.name ?? '',
        }))
        .filter((option: { id: string; name: string }) => option.id && option.name),
    [examData]
  );

  const gradeOptions = useMemo(() => {
    const gradeSet = new Set<string>();
    getApiItems(gradeScalingData)
      .filter(isSelectableSetting)
      .forEach((scale) => {
        (scale?.gradingScale ?? []).forEach((gradeItem) => {
          if (gradeItem?.grade) {
            gradeSet.add(String(gradeItem.grade));
          }
        });
      });

    return Array.from(gradeSet).map((grade) => ({ id: grade, name: grade }));
  }, [gradeScalingData]);

  const examNoOptionsMessage = useMemo(() => {
    if (isExamError) return 'Unable to load exams';
    if (shouldLoadExams && !isExamLoading && !isExamFetching && examOptions.length === 0) {
      return 'No exams found';
    }
    return 'No data available';
  }, [examOptions.length, isExamError, isExamFetching, isExamLoading, shouldLoadExams]);

  useEffect(() => {
    setDynamicSchema(getExamValidationSchema(currentFields, currentRequiredFields));
  }, [currentFields, currentRequiredFields]);

  useEffect(() => {
    if (!medium?.educationMediumStages) {
      setAllOrganization([]);
      return;
    }

    setAllOrganization(cloneDeep(medium.educationMediumStages));
  }, [medium?.educationMediumStages]);

  useEffect(() => {
    const selectedOrgId = formik.values.organizations;

    if (!selectedOrgId) {
      setAllClass([]);
      formik.setFieldValue('standards', '');
      formik.setFieldValue('divisions', []);
      formik.setFieldValue('subjects', []);
      formik.setFieldValue('subject', '');
      return;
    }

    const selectedOrg = allOrganization.find((org) => org.id === selectedOrgId);
    setAllClass(Array.isArray(selectedOrg?.standards) ? selectedOrg.standards : []);
    formik.setFieldValue('standards', '');
    formik.setFieldValue('subjects', []);
    formik.setFieldValue('subject', '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allOrganization, formik.values.organizations]);

  useEffect(() => {
    const selectedClassId = formik.values.standards;

    if (!selectedClassId) {
      setAllDivision([]);
      formik.setFieldValue('divisions', []);
      formik.setFieldValue('subjects', []);
      formik.setFieldValue('subject', '');
      return;
    }

    const selectedClass = allClass.find((item) => item.id === selectedClassId);
    const divisions = selectedClass?.divisions || [];
    setAllDivision(divisions);
    const divisionIds = divisions.map((item) => item.id);
    formik.setFieldValue('divisions', divisionIds.length > 0 ? ['all', ...divisionIds] : []);
    formik.setFieldValue('subjects', []);
    formik.setFieldValue('subject', '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allClass, formik.values.standards]);

  useEffect(() => {
    if (!showField('subjects')) return;
    const validIds = new Set(subjectOptions.map((subject: { id: string }) => subject.id));
    const nextSubjects = formik.values.subjects.filter((id) => id === 'all' || validIds.has(id));
    if (nextSubjects.length !== formik.values.subjects.length) {
      formik.setFieldValue('subjects', nextSubjects);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjectOptions, currentFields]);

  useEffect(() => {
    if (!showField('subject')) return;
    if (
      formik.values.subject &&
      !subjectOptions.some((subject: { id: string }) => subject.id === formik.values.subject)
    ) {
      formik.setFieldValue('subject', '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjectOptions, currentFields]);

  useValidGrades(formik, gradeOptions, showField('grade'));

  return (
    <Box sx={{ mt: 2 }}>
      <Card>
        <form onSubmit={formik.handleSubmit}>
          <Box sx={{ p: 2 }}>
            <Grid container spacing={1}>
              <ReportScopeFields
                formik={formik}
                showField={showField}
                isRequired={isRequired}
                allOrganization={allOrganization}
                allClass={allClass}
              />

              {showField('divisions') && (
                <ReportDivisionField
                  formik={formik}
                  isRequired={isRequired}
                  allDivision={allDivision}
                />
              )}

              {showField('exam') && (
                <ReportExamField
                  formik={formik}
                  isRequired={isRequired}
                  examOptions={examOptions}
                  shouldLoadExams={shouldLoadExams}
                  loading={isExamLoading || isExamFetching}
                  examNoOptionsMessage={examNoOptionsMessage}
                />
              )}

              {showField('subjects') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={!!formik.errors.subjects && !!formik.touched.subjects}>
                    <ResponsiveMultiSelect
                      label={`Subject${isRequired('subjects') ? ' *' : ''}`}
                      options={subjectOptions}
                      value={formik.values.subjects}
                      getOptionLabel={(option: { id: string; name: string }) => option?.name ?? ''}
                      getOptionValue={(option: { id: string; name: string }) => option?.id ?? ''}
                      disabled={!shouldLoadSubjects}
                      isLoading={isSubjectLoading || isSubjectFetching}
                      onChange={(selectedValues) => {
                        formik.setFieldValue('subjects', selectedValues);
                      }}
                      error={formik.touched.subjects && Boolean(formik.errors.subjects)}
                      helperText={(formik.touched.subjects && formik.errors.subjects) as string}
                    />
                  </ShakingTextField>
                </Grid>
              )}

              {showField('subject') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={!!formik.errors.subject && !!formik.touched.subject}>
                    <CustomSelect
                      label={`Subject${isRequired('subject') ? ' *' : ''}`}
                      options={subjectOptions}
                      labelKey="name"
                      valueKey="id"
                      value={formik.values.subject}
                      onChange={(value) => formik.setFieldValue('subject', value)}
                      error={formik.touched.subject && Boolean(formik.errors.subject)}
                      helperText={(formik.touched.subject && formik.errors.subject) as string}
                      disabled={!shouldLoadSubjects}
                      isLoading={isSubjectLoading || isSubjectFetching}
                      noOptionsMessage="No subjects found"
                      formControlProps={{ sx: { maxWidth: 'unset', width: '100%' } }}
                    />
                  </ShakingTextField>
                </Grid>
              )}

              {showField('grade') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={!!formik.errors.grade && !!formik.touched.grade}>
                    <ResponsiveMultiSelect
                      label={`Grade${isRequired('grade') ? ' *' : ''}`}
                      options={gradeOptions}
                      value={formik.values.grade}
                      getOptionLabel={(option: { id: string; name: string }) => option?.name ?? ''}
                      getOptionValue={(option: { id: string; name: string }) => option?.id ?? ''}
                      disabled={!shouldLoadGrades}
                      isLoading={isGradeLoading || isGradeFetching}
                      onChange={(selectedValues) => {
                        formik.setFieldValue('grade', selectedValues);
                      }}
                      error={formik.touched.grade && Boolean(formik.errors.grade)}
                      helperText={(formik.touched.grade && formik.errors.grade) as string}
                    />
                  </ShakingTextField>
                </Grid>
              )}

              <ReportSubmitActions
                setSubmitType={setSubmitType}
                isExportCreating={isExportCreating}
              />
            </Grid>
          </Box>
        </form>
      </Card>
      <ExaminationReportPreviewDrawer
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        reportRequest={reportRequest}
        reportTitle={report || ''}
      />
    </Box>
  );
};

export default SubjectPerformanceReports;

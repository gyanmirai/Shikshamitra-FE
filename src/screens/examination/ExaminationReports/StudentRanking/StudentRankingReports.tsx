'use client';

import type { RootState } from 'src/redux/store';
import type { Medium, Division, Standards, Organization } from 'src/types/school';

import { useFormik } from 'formik';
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
import { useGetExamsQuery } from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/schedule-examApi';
import { useGetExamGradeOptionsQuery } from 'src/redux/academicAPI/ExaminationApi/RecordMarksApi/recordMarksApi';
import {
  ExamReportTitle,
  ExamReportApiTypeMap,
  StudentRankingBrightWeakReportMap,
} from 'src/enums/examination-reports';

import { ReportDivisionField } from '../ReportDivisionField';
import { ReportExamField, ReportScopeFields } from '../ExamReportScopeFields';
import ExaminationReportPreviewDrawer from '../ExaminationReportPreviewDrawer';
import {
  optionMessage,
  useValidGrades,
  useGradeOptions,
  useExamReportFields,
  useReportExamOptions,
} from '../useExamReportFields';


const StudentRankingReportFieldsMap: Partial<Record<ExamReportTitle, string[]>> = {
  [ExamReportTitle.BrightStudentAnalysis]: [
    'organizations',
    'standards',
    'divisions',
    'exam',
    'grade',
  ],
  [ExamReportTitle.BrightStudentListSubjectWise]: [
    'organizations',
    'standards',
    'divisions',
    'subject',
    'exam',
    'grade',
  ],
  [ExamReportTitle.WeakStudentAnalysis]: ['organizations', 'standards', 'divisions', 'exam'],
  [ExamReportTitle.WeakStudentAnalysisSubjectWise]: [
    'organizations',
    'standards',
    'divisions',
    'subject',
    'exam',
  ],
  [ExamReportTitle.StudentGradeAnalysis]: ['organizations', 'standards', 'divisions', 'exam'],
  [ExamReportTitle.ResultListPassFailOverAllAnalysis]: [
    'organizations',
    'standard_single',
    'divisions',
    'exam',
  ],
  [ExamReportTitle.ResultListOverallGradeAnalysis]: [
    'organizations',
    'standard_single',
    'divisions',
    'exam',
  ],
};

const StudentRankingReportRequiredFieldsMap: Partial<Record<ExamReportTitle, string[]>> = {
  [ExamReportTitle.BrightStudentAnalysis]: ['organizations', 'standards', 'exam', 'grade'],
  [ExamReportTitle.BrightStudentListSubjectWise]: [
    'organizations',
    'standards',
    'subject',
    'exam',
    'grade',
  ],
  [ExamReportTitle.WeakStudentAnalysis]: ['organizations', 'standards', 'exam'],
  [ExamReportTitle.WeakStudentAnalysisSubjectWise]: [
    'organizations',
    'standards',
    'subject',
    'exam',
  ],
  [ExamReportTitle.StudentGradeAnalysis]: ['organizations', 'standards', 'exam'],
  [ExamReportTitle.ResultListPassFailOverAllAnalysis]: ['organizations', 'standard_single', 'exam'],
  [ExamReportTitle.ResultListOverallGradeAnalysis]: ['organizations', 'standard_single', 'exam'],
};

const examReportInitialValues = {
  report: '' as unknown as ExamReportTitle,
  organizations: '',
  standards: '',
  standard: '',
  divisions: [] as string[],
  exam: '',
  subject: '',
  grade: [] as string[],
};

const StudentRankingReports = ({
  report,
  onSuccess,
}: {
  report: string;
  onSuccess?: () => void;
}) => {
  const mappedReport = StudentRankingBrightWeakReportMap.find((opt) => opt.label === report)
    ?.name as ExamReportTitle;

  const { currentMedium: medium } = useSelector((state: RootState) => state.globalState);

  const allOrganization = useMemo<Organization[]>(
    () => medium?.educationMediumStages ?? [],
    [medium?.educationMediumStages]
  );
  const [allClass, setAllClass] = useState<Standards[]>([]);
  const [allDivision, setAllDivision] = useState<Division[]>([]);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [reportRequest, setReportRequest] =
    useState<React.ComponentProps<typeof ExaminationReportPreviewDrawer>['reportRequest']>(null);
  const [submitType, setSubmitType] = useState<'preview' | 'export'>('preview');

  const currentFields = useMemo(
    () => StudentRankingReportFieldsMap[mappedReport] || [],
    [mappedReport]
  );
  const currentRequiredFields = useMemo(
    () => StudentRankingReportRequiredFieldsMap[mappedReport] || [],
    [mappedReport]
  );

  const { showField, isRequired, dynamicSchema, createExport, isExportCreating } =
    useExamReportFields(currentFields, currentRequiredFields);

  const formik = useFormik({
    initialValues: {
      ...examReportInitialValues,
      report: mappedReport,
    },
    enableReinitialize: true,
    validationSchema: dynamicSchema,
    onSubmit: async (values, { setSubmitting }) => {
      const standardIds = showField('standard_single')
        ? values.standard
          ? [values.standard]
          : []
        : values.standards
          ? [values.standards]
          : [];

      const requestPayload = {
        reportType: ExamReportApiTypeMap[mappedReport],
        filters: {
          classIds: standardIds,
          divisionIds: values.divisions.filter((id) => id !== 'all'),
          examId: values.exam || null,
          subjectIds: values.subject ? [values.subject] : null,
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

  const selectedClassIds = useMemo(() => {
    if (showField('standard_single')) {
      return formik.values.standard ? [formik.values.standard] : [];
    }

    return formik.values.standards ? [formik.values.standards] : [];
  }, [formik.values.standards, formik.values.standard, showField]);

  const selectedDivisionIds = useMemo(
    () => formik.values.divisions.filter((id) => id !== 'all'),
    [formik.values.divisions]
  );

  const shouldLoadExams = showField('exam') && Boolean((medium as Medium)?.id);
  const shouldLoadSubjects =
    showField('subject') && Boolean((medium as Medium)?.id) && selectedClassIds.length > 0;

  const shouldLoadGrades =
    showField('grade') &&
    Boolean(formik.values.exam) &&
    selectedClassIds.length > 0 &&
    (!showField('subject') || Boolean(formik.values.subject));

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

  const { subjectOptions, isSubjectLoading, isSubjectFetching, isSubjectError } = useReportSubjects(
    medium?.id,
    formik.values.standards || '',
    shouldLoadSubjects,
    true
  );

  const allParamsReadyForGrade = shouldLoadGrades;

  const {
    data: gradingData,
    isLoading: isGradeLoading,
    isFetching: isGradeFetching,
    isError: isGradeError,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExamGradeOptionsQuery,
    params: {
      ExamId: formik.values.exam,
      SubjectId: formik.values.subject || undefined,
      DivisionId: selectedDivisionIds[0] || undefined,
      StandardId: selectedClassIds[0] || undefined,
    },
    options: {
      skip: !allParamsReadyForGrade,
    },
  });

  const examOptions = useReportExamOptions(examData);
  const gradeOptions = useGradeOptions(gradingData);
  const examNoOptionsMessage = optionMessage(
    'exams',
    isExamError,
    shouldLoadExams,
    isExamLoading || isExamFetching,
    examOptions.length
  );
  const subjectNoOptionsMessage = optionMessage(
    'subjects',
    isSubjectError,
    shouldLoadSubjects,
    isSubjectLoading || isSubjectFetching,
    subjectOptions.length
  );
  const gradeNoOptionsMessage = optionMessage(
    'grades',
    isGradeError,
    shouldLoadGrades,
    isGradeLoading || isGradeFetching,
    gradeOptions.length
  );


  useEffect(() => {
    const selectedOrgId = formik.values.organizations;

    if (!selectedOrgId) {
      setAllClass([]);
      formik.setFieldValue('standards', '');
      formik.setFieldValue('standard', '');
      formik.setFieldValue('divisions', []);
      formik.setFieldValue('subject', '');
      formik.setFieldValue('exam', '');
      formik.setFieldValue('grade', []);
      return;
    }

    const selectedOrg = allOrganization.find((org) => org.id === selectedOrgId);
    setAllClass(Array.isArray(selectedOrg?.standards) ? selectedOrg.standards : []);
    formik.setFieldValue('standards', '');
    formik.setFieldValue('standard', '');
    formik.setFieldValue('subject', '');
    formik.setFieldValue('grade', []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allOrganization, formik.values.organizations]);

  useEffect(() => {
    if (selectedClassIds.length === 0) {
      setAllDivision([]);
      formik.setFieldValue('divisions', []);
      formik.setFieldValue('subject', '');
      formik.setFieldValue('grade', []);
      return;
    }

    if (selectedClassIds.length === 1) {
      const selectedClass = allClass.find((item) => item.id === selectedClassIds[0]);
      const divisions = selectedClass?.divisions || [];
      setAllDivision(divisions);
      const divisionIds = divisions.map((item) => item.id);
      formik.setFieldValue('divisions', divisionIds.length > 0 ? ['all', ...divisionIds] : []);
    } else {
      const allDivisions = allClass
        .filter((item) => selectedClassIds.includes(item.id))
        .flatMap((item) => (Array.isArray(item.divisions) ? item.divisions : []));
      const uniqueDivisions = Array.from(
        new Map(allDivisions.map((d: Division) => [d.id, d])).values()
      );
      setAllDivision(uniqueDivisions as Division[]);
      const divisionIds = uniqueDivisions.map((d: Division) => d.id);
      formik.setFieldValue('divisions', divisionIds.length > 0 ? ['all', ...divisionIds] : []);
    }

    formik.setFieldValue('subject', '');
    formik.setFieldValue('grade', []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allClass, selectedClassIds.join(',')]);

  useEffect(() => {
    formik.setFieldValue('grade', []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formik.values.exam]);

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

              {showField('standard_single') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={!!formik.errors.standard && !!formik.touched.standard}>
                    <CustomSelect
                      label={`Class${isRequired('standard_single') ? ' *' : ''}`}
                      options={allClass}
                      labelKey="name"
                      valueKey="id"
                      value={formik.values.standard}
                      onChange={(value) => {
                        formik.setFieldValue('standard', value);
                        formik.setFieldValue('divisions', []);
                        formik.setFieldValue('subject', '');
                        formik.setFieldValue('grade', []);
                      }}
                      error={formik.touched.standard && Boolean(formik.errors.standard)}
                      helperText={(formik.touched.standard && formik.errors.standard) as string}
                      disabled={!formik.values.organizations}
                      formControlProps={{ sx: { maxWidth: 'unset', width: '100%' } }}
                    />
                  </ShakingTextField>
                </Grid>
              )}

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

              {showField('subject') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={!!formik.errors.subject && !!formik.touched.subject}>
                    <CustomSelect
                      label={`Subject${isRequired('subject') ? ' *' : ''}`}
                      options={subjectOptions}
                      labelKey="name"
                      valueKey="id"
                      value={formik.values.subject}
                      onChange={(value) => {
                        formik.setFieldValue('subject', value);
                        formik.setFieldValue('grade', []);
                      }}
                      error={formik.touched.subject && Boolean(formik.errors.subject)}
                      helperText={(formik.touched.subject && formik.errors.subject) as string}
                      disabled={!shouldLoadSubjects}
                      isLoading={isSubjectLoading || isSubjectFetching}
                      noOptionsMessage={subjectNoOptionsMessage}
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
                      helperText={
                        ((formik.touched.grade && formik.errors.grade) as string)
                          ? ((formik.touched.grade && formik.errors.grade) as string)
                          : gradeNoOptionsMessage === 'No grades found' && shouldLoadGrades
                            ? 'No grades found for selected filters'
                            : undefined
                      }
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

export default StudentRankingReports;

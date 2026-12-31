'use client';

import type { RootState } from 'src/redux/store';
import type { Medium, Division, Standards, Organization } from 'src/types/school';

import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { useMemo, useState, useEffect } from 'react';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { Box, Grid, Card, TextField } from '@mui/material';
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
  StandardResultListReportMap,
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


const StandardResultListReportFieldsMap: Partial<Record<ExamReportTitle, string[]>> = {
  [ExamReportTitle.ResultList]: ['organizations', 'standard_single', 'divisions', 'exam'],
  [ExamReportTitle.ResultListOneGrade]: [
    'organizations',
    'standard_single',
    'divisions',
    'exam',
    'grade',
  ],
  [ExamReportTitle.ResultListOneMark]: [
    'organizations',
    'standard_single',
    'divisions',
    'exam',
    'minMark',
    'maxMark',
  ],
  [ExamReportTitle.ResultListTwoMark]: [
    'organizations',
    'standards',
    'divisions',
    'exam',
    'subjects',
  ],
  [ExamReportTitle.MarkListWithAllSubject]: ['organizations', 'standards', 'divisions', 'exam'],
  [ExamReportTitle.ResultWithAllSubjectList]: ['organizations', 'standards', 'divisions', 'exam'],
  [ExamReportTitle.ResultOverAllSynopsis]: ['organizations', 'standards', 'divisions', 'exam'],
};

const StandardResultListReportRequiredFieldsMap: Partial<Record<ExamReportTitle, string[]>> = {
  [ExamReportTitle.ResultList]: ['organizations', 'standard_single', 'exam'],
  [ExamReportTitle.ResultListOneGrade]: ['organizations', 'standard_single', 'exam', 'grade'],
  [ExamReportTitle.ResultListOneMark]: [
    'organizations',
    'standard_single',
    'exam',
    'minMark',
    'maxMark',
  ],
  [ExamReportTitle.ResultListTwoMark]: ['organizations', 'standards', 'exam'],
  [ExamReportTitle.MarkListWithAllSubject]: ['organizations', 'standards', 'exam'],
  [ExamReportTitle.ResultWithAllSubjectList]: ['organizations', 'standards', 'exam'],
  [ExamReportTitle.ResultOverAllSynopsis]: ['organizations', 'standards', 'exam'],
};

const examReportInitialValues = {
  report: '' as unknown as ExamReportTitle,
  organizations: '',
  standards: '',
  standard: '',
  divisions: [] as string[],
  exam: '',
  subjects: [] as string[],
  grade: [] as string[],
  minMark: '',
  maxMark: '',
};

const StandardResultListReports = ({
  report,
  onSuccess,
}: {
  report: string;
  onSuccess?: () => void;
}) => {
  const mappedReport = StandardResultListReportMap.find((opt) => opt.label === report)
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
    () => StandardResultListReportFieldsMap[mappedReport] || [],
    [mappedReport]
  );

  const currentRequiredFields = useMemo(
    () => StandardResultListReportRequiredFieldsMap[mappedReport] || [],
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
          subjectIds:
            values.subjects.filter((id) => id !== 'all').length > 0
              ? values.subjects.filter((id) => id !== 'all')
              : null,
          grade: values.grade.length > 0 ? values.grade[0] : null,
          minMarks: values.minMark || null,
          maxMarks: values.maxMark || null,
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
  }, [formik.values.standard, formik.values.standards, showField]);

  const selectedDivisionIds = useMemo(
    () => formik.values.divisions.filter((id) => id !== 'all'),
    [formik.values.divisions]
  );

  const shouldLoadExams = showField('exam') && Boolean((medium as Medium)?.id);
  const shouldLoadSubjects =
    showField('subjects') && Boolean((medium as Medium)?.id) && selectedClassIds.length > 0;
  const shouldLoadGrades =
    showField('grade') && Boolean(formik.values.exam) && selectedClassIds.length > 0;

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
      SubjectId: undefined,
      DivisionId: selectedDivisionIds[0] || undefined,
      StandardId: selectedClassIds[0] || undefined,
    },
    options: {
      skip: !shouldLoadGrades,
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
      formik.setFieldValue('subjects', []);
      formik.setFieldValue('exam', '');
      formik.setFieldValue('grade', []);
      return;
    }

    const selectedOrg = allOrganization.find((org) => org.id === selectedOrgId);
    setAllClass(Array.isArray(selectedOrg?.standards) ? selectedOrg.standards : []);
    formik.setFieldValue('standards', '');
    formik.setFieldValue('standard', '');
    formik.setFieldValue('subjects', []);
    formik.setFieldValue('grade', []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allOrganization, formik.values.organizations]);

  useEffect(() => {
    if (selectedClassIds.length === 0) {
      setAllDivision([]);
      formik.setFieldValue('divisions', []);
      formik.setFieldValue('subjects', []);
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

    formik.setFieldValue('subjects', []);
    formik.setFieldValue('grade', []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allClass, selectedClassIds.join(',')]);

  useEffect(() => {
    formik.setFieldValue('grade', []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formik.values.exam]);

  useEffect(() => {
    if (!showField('subjects')) return;

    const validIds = new Set(subjectOptions.map((subject: { id: string }) => subject.id));
    const nextSubjects = formik.values.subjects.filter((id) => id === 'all' || validIds.has(id));

    if (nextSubjects.length !== formik.values.subjects.length) {
      formik.setFieldValue('subjects', nextSubjects);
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
                        formik.setFieldValue('subjects', []);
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
                      helperText={
                        ((formik.touched.subjects && formik.errors.subjects) as string)
                          ? ((formik.touched.subjects && formik.errors.subjects) as string)
                          : subjectNoOptionsMessage === 'No subjects found' && shouldLoadSubjects
                            ? 'No subjects found for selected class'
                            : undefined
                      }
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

              {showField('minMark') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={!!formik.errors.minMark && !!formik.touched.minMark}>
                    <TextField
                      label={`Min Marks${isRequired('minMark') ? ' *' : ''}`}
                      size="small"
                      fullWidth
                      value={formik.values.minMark}
                      onChange={(event) => formik.setFieldValue('minMark', event.target.value)}
                      onBlur={() => formik.setFieldTouched('minMark', true)}
                      error={formik.touched.minMark && Boolean(formik.errors.minMark)}
                      helperText={(formik.touched.minMark && formik.errors.minMark) as string}
                    />
                  </ShakingTextField>
                </Grid>
              )}

              {showField('maxMark') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={!!formik.errors.maxMark && !!formik.touched.maxMark}>
                    <TextField
                      label={`Max Marks${isRequired('maxMark') ? ' *' : ''}`}
                      size="small"
                      fullWidth
                      value={formik.values.maxMark}
                      onChange={(event) => formik.setFieldValue('maxMark', event.target.value)}
                      onBlur={() => formik.setFieldTouched('maxMark', true)}
                      error={formik.touched.maxMark && Boolean(formik.errors.maxMark)}
                      helperText={(formik.touched.maxMark && formik.errors.maxMark) as string}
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

export default StandardResultListReports;

'use client';

import type { RootState } from 'src/redux/store';
import type { Medium, Division, Standards, Organization } from 'src/types/school';

import { useFormik } from 'formik';
import { cloneDeep } from 'lodash';
import { useSelector } from 'react-redux';
import { Box, Grid, Card } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import ShakingTextField from 'src/components/shaking-text-field';
import { useLazyGetFilterStudentsQuery } from 'src/redux/student';
import { useMemo, useState, useEffect, useCallback } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { ResponsiveMultiSelect } from 'src/components/responsiveMultiSelect';
import { useReportSubjects } from 'src/screens/academic/components/useReportSubjects';
import { ReportSubmitActions } from 'src/screens/academic/components/ReportSubmitActions';
import { useCreateAcademicReportExportMutation } from 'src/redux/academicAPI/AcademicReportApi';
import CurriculumReportPreviewDrawer from 'src/screens/academic/curriculum-management/reports/CurriculumReportPreviewDrawer';
import { useTeacherSelection } from 'src/screens/academic/curriculum-management/subjectAssignment/component/subjectAssignmentForm/hooks/useTeacherSelection';
import {
  HomeworkAssignmentAnalyticReportTitle,
  HomeworkAssignmentAnalyticReportApiTypeMap,
  HomeworkAssignmentAnalyticReportTitleOptions,
} from 'src/enums/homeworkAssignmentAnalytic-report';

import { ReportTeacherField } from '../ReportTeacherField';
import { getHomeworkAssignmentAnalyticsValidationSchema } from './AnalyticsReportsValidation';

type EmployeeOption = { id: string; label: string };

interface HomeworkAssignmentAnalyticsFormValues {
  report: HomeworkAssignmentAnalyticReportTitle;
  organization: string;
  class: string;
  divisions: string[];
  subjects: string[];
  teachers: string[];
  students: string[];
}

const analyticsInitialValues: HomeworkAssignmentAnalyticsFormValues = {
  report: '' as unknown as HomeworkAssignmentAnalyticReportTitle,
  organization: '',
  class: '',
  divisions: [],
  subjects: [],
  teachers: [],
  students: [],
};

const HomeworkAssignmentAnalyticReportFieldsMap: Record<
  HomeworkAssignmentAnalyticReportTitle,
  string[]
> = {
  [HomeworkAssignmentAnalyticReportTitle.HomeworkLoadAnalysisReport]: [
    'organization',
    'class',
    'divisions',
    'subjects',
  ],
  [HomeworkAssignmentAnalyticReportTitle.AssignmentLoadAnalysisReport]: [
    'organization',
    'class',
    'divisions',
    'subjects',
  ],
  [HomeworkAssignmentAnalyticReportTitle.TeacherPerformanceInHomeworkEvaluationReport]: [
    'organization',
    'teachers',
    'subjects',
    'class',
    'divisions',
  ],
  [HomeworkAssignmentAnalyticReportTitle.StudentPerformanceTrendReport]: [
    'organization',
    'class',
    'divisions',
    'students',
    'subjects',
  ],
  [HomeworkAssignmentAnalyticReportTitle.ClasswiseOverallHomeworkAssignmentReport]: [
    'organization',
    'class',
    'divisions',
  ],
};

const HomeworkAssignmentAnalyticRequiredFieldsMap: Record<
  HomeworkAssignmentAnalyticReportTitle,
  string[]
> = {
  [HomeworkAssignmentAnalyticReportTitle.HomeworkLoadAnalysisReport]: ['organization', 'class'],
  [HomeworkAssignmentAnalyticReportTitle.AssignmentLoadAnalysisReport]: ['organization', 'class'],
  [HomeworkAssignmentAnalyticReportTitle.TeacherPerformanceInHomeworkEvaluationReport]: [
    'organization',
    'teachers',
    'subjects',
    'class',
  ],
  [HomeworkAssignmentAnalyticReportTitle.StudentPerformanceTrendReport]: [
    'organization',
    'class',
    'students',
  ],
  [HomeworkAssignmentAnalyticReportTitle.ClasswiseOverallHomeworkAssignmentReport]: [
    'organization',
    'class',
  ],
};

const removeAllToken = (values: string[]) => values.filter((id) => id !== 'all');

type HomeworkAssignmentAnalyticsReportsProps = {
  report: string;
  onSuccess?: () => void;
};

const HomeworkAssignmentAnalyticsReports = ({
  report,
  onSuccess,
}: HomeworkAssignmentAnalyticsReportsProps) => {
  const mappedReport = HomeworkAssignmentAnalyticReportTitleOptions.find(
    (opt) => opt.label === report
  )?.name;

  const { currentYear, currentMedium: medium } = useSelector(
    (state: RootState) => state.globalState
  );

  const [allOrganization, setAllOrganization] = useState<Organization[]>([]);
  const [allClass, setAllClass] = useState<Standards[]>([]);
  const [allDivision, setAllDivision] = useState<Division[]>([]);

  // ── Drawer & request state ──
  const [previewOpen, setPreviewOpen] = useState(false);
  const [reportRequest, setReportRequest] =
    useState<React.ComponentProps<typeof CurriculumReportPreviewDrawer>['reportRequest']>(null);
  const [submitType, setSubmitType] = useState<'preview' | 'export'>('preview');

  const [dynamicSchema, setDynamicSchema] = useState(
    getHomeworkAssignmentAnalyticsValidationSchema([], [])
  );

  // ── Export mutation ──
  const [createExport, { isLoading: isExportCreating }] = useQueryAndMutation<
    typeof useCreateAcademicReportExportMutation
  >({
    type: 'mutation',
    currentQueryAndMutation: useCreateAcademicReportExportMutation,
    popupConfig: { error: true, errorMessage: 'Failed to initiate export' },
  });

  const formik = useFormik({
    initialValues: {
      ...analyticsInitialValues,
      report: mappedReport as HomeworkAssignmentAnalyticReportTitle,
    },
    enableReinitialize: true,
    validationSchema: dynamicSchema,
    onSubmit: async (values, { setSubmitting }) => {
      const requestPayload = {
        reportType:
          HomeworkAssignmentAnalyticReportApiTypeMap[
            mappedReport as HomeworkAssignmentAnalyticReportTitle
          ],
        filters: {
          academicYearId: currentYear?.id || null,
          classId: values.class || null,
          divisionIds:
            removeAllToken(values.divisions).length > 0 ? removeAllToken(values.divisions) : null,
          subjectIds:
            removeAllToken(values.subjects).length > 0 ? removeAllToken(values.subjects) : null,
          teacherIds:
            removeAllToken(values.teachers).length > 0 ? removeAllToken(values.teachers) : null,
          studentIds:
            removeAllToken(values.students).length > 0 ? removeAllToken(values.students) : null,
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
          if (onSuccess) {
            onSuccess();
          }
        } catch {
          // Error is handled by popupConfig
        }
      }
      setSubmitting(false);
    },
  });

  const currentFields = useMemo(
    () =>
      HomeworkAssignmentAnalyticReportFieldsMap[
        mappedReport as HomeworkAssignmentAnalyticReportTitle
      ] || [],
    [mappedReport]
  );

  const currentRequiredFields = useMemo(
    () =>
      HomeworkAssignmentAnalyticRequiredFieldsMap[
        mappedReport as HomeworkAssignmentAnalyticReportTitle
      ] || [],
    [mappedReport]
  );

  const showField = useCallback((field: string) => currentFields.includes(field), [currentFields]);
  const isRequired = useCallback(
    (field: string) => currentRequiredFields.includes(field),
    [currentRequiredFields]
  );

  const withRequired = (label: string, field: string) => `${label}${isRequired(field) ? ' *' : ''}`;

  const { subjectOptions, isSubjectLoading, isSubjectFetching } = useReportSubjects(
    medium?.id,
    formik.values.class || '',
    showField('subjects') && Boolean(medium?.id)
  );

  const { fetchTeacherOptions } = useTeacherSelection({ teacherIds: [] });

  const [teacherObjs, setTeacherObjs] = useState<EmployeeOption[]>([]);

  const [getStudents, { data: studentsData, isLoading: isStudentsLoading }] =
    useLazyGetFilterStudentsQuery();

  const studentOptions = useMemo(
    () =>
      studentsData?.items?.map(
        (item: { id: string; firstName?: string; middleName?: string; lastName?: string }) => ({
          id: item.id,
          name: [item.firstName, item.middleName, item.lastName].filter(Boolean).join(' '),
        })
      ) || [],
    [studentsData?.items]
  );

  useEffect(() => {
    setDynamicSchema(
      getHomeworkAssignmentAnalyticsValidationSchema(currentFields, currentRequiredFields)
    );
  }, [currentFields, currentRequiredFields]);

  useEffect(() => {
    setAllOrganization(cloneDeep(medium?.educationMediumStages || []));
  }, [medium?.educationMediumStages]);

  useEffect(() => {
    const standards =
      allOrganization.find((org) => org?.id === formik.values.organization)?.standards || [];
    setAllClass(standards);
  }, [allOrganization, formik.values.organization]);

  useEffect(() => {
    if (!formik.values.class) {
      setAllDivision([]);
      formik.setFieldValue('divisions', []);
      return;
    }

    const selected = allClass.find((cls) => cls.id === formik.values.class);
    setAllDivision(selected?.divisions || []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allClass, formik.values.class]);

  useEffect(() => {
    if (!showField('students') || !formik.values.class) return;

    getStudents({
      academicYearId: currentYear?.id,
      academicMediumId: (medium as Medium)?.id,
      standardId: formik.values.class,
      divisionId: formik.values.divisions[0],
    });
  }, [
    currentYear?.id,
    formik.values.class,
    formik.values.divisions,
    getStudents,
    medium,
    showField,
  ]);

  useEffect(() => {
    if (!showField('students')) {
      formik.setFieldValue('students', []);
      return;
    }

    const validStudentIds = new Set(studentOptions.map((item: { id: string }) => item.id));
    const nextStudents = formik.values.students.filter((id) => validStudentIds.has(id));

    if (nextStudents.length !== formik.values.students.length) {
      formik.setFieldValue('students', nextStudents);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showField, studentOptions]);

  useEffect(() => {
    setTeacherObjs([]);
    formik.setFieldValue('teachers', []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mappedReport]);

  return (
    <Box sx={{ mt: 2 }}>
      <Card>
        <form onSubmit={formik.handleSubmit}>
          <Box sx={{ p: 2 }}>
            <Grid container spacing={1}>
              {showField('organization') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField
                    error={!!(formik.touched.organization && formik.errors.organization)}
                  >
                    <CustomSelect
                      options={allOrganization}
                      label="Organization *"
                      value={formik.values.organization}
                      onChange={(val) => {
                        formik.setValues({
                          ...formik.values,
                          organization: val as string,
                          class: '',
                          divisions: [],
                          subjects: [],
                          teachers: [],
                          students: [],
                        });
                        setTeacherObjs([]);
                      }}
                      onBlur={() => formik.setFieldTouched('organization', true)}
                      labelKey="name"
                      valueKey="id"
                      formControlProps={{ sx: { width: '100%' } }}
                      error={formik.touched.organization && Boolean(formik.errors.organization)}
                      helperText={
                        (formik.touched.organization && formik.errors.organization) as string
                      }
                      disabled={!medium}
                    />
                  </ShakingTextField>
                </Grid>
              )}

              {showField('class') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={!!(formik.touched.class && formik.errors.class)}>
                    <CustomSelect
                      options={allClass}
                      label={withRequired('Class', 'class')}
                      value={formik.values.class}
                      onChange={(val) => {
                        formik.setValues({
                          ...formik.values,
                          class: val as string,
                          divisions: [],
                          subjects: [],
                          students: [],
                        });
                      }}
                      onBlur={() => formik.setFieldTouched('class', true)}
                      labelKey="name"
                      valueKey="id"
                      formControlProps={{ sx: { width: '100%' } }}
                      error={formik.touched.class && Boolean(formik.errors.class)}
                      helperText={(formik.touched.class && formik.errors.class) as string}
                      disabled={!formik.values.organization}
                    />
                  </ShakingTextField>
                </Grid>
              )}

              {showField('divisions') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={!!(formik.touched.divisions && formik.errors.divisions)}>
                    <CustomSelect
                      multiple
                      options={allDivision}
                      label={withRequired('Division', 'divisions')}
                      value={formik.values.divisions}
                      onChange={(val) => {
                        formik.setValues({
                          ...formik.values,
                          divisions: val as string[],
                          students: [],
                        });
                      }}
                      onBlur={() => formik.setFieldTouched('divisions', true)}
                      labelKey="name"
                      valueKey="id"
                      formControlProps={{ sx: { width: '100%' } }}
                      error={formik.touched.divisions && Boolean(formik.errors.divisions)}
                      helperText={(formik.touched.divisions && formik.errors.divisions) as string}
                      disabled={showField('class') && !formik.values.class}
                    />
                  </ShakingTextField>
                </Grid>
              )}

              {showField('subjects') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={!!(formik.touched.subjects && formik.errors.subjects)}>
                    <ResponsiveMultiSelect
                      label={withRequired('Subject', 'subjects')}
                      options={subjectOptions}
                      value={formik.values.subjects}
                      getOptionLabel={(opt: { id: string; name: string }) => opt?.name ?? ''}
                      getOptionValue={(opt: { id: string; name: string }) => opt?.id ?? ''}
                      disabled={
                        !formik.values.organization || (showField('class') && !formik.values.class)
                      }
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

              {showField('teachers') && (
                <ReportTeacherField
                  label={withRequired('Teacher', 'teachers')}
                  formik={formik}
                  teacherObjs={teacherObjs}
                  setTeacherObjs={setTeacherObjs}
                  fetchTeacherOptions={fetchTeacherOptions}
                />
              )}

              {showField('students') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={!!(formik.touched.students && formik.errors.students)}>
                    <ResponsiveMultiSelect
                      label={withRequired('Student', 'students')}
                      options={studentOptions}
                      value={formik.values.students}
                      getOptionLabel={(opt: { id: string; name: string }) => opt?.name ?? ''}
                      getOptionValue={(opt: { id: string; name: string }) => opt?.id ?? ''}
                      disabled={!formik.values.class}
                      isLoading={isStudentsLoading}
                      onChange={(selectedValues) => {
                        formik.setFieldValue('students', selectedValues);
                      }}
                      error={formik.touched.students && Boolean(formik.errors.students)}
                      helperText={(formik.touched.students && formik.errors.students) as string}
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
      <CurriculumReportPreviewDrawer
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        reportRequest={reportRequest}
        reportTitle={report || ''}
      />
    </Box>
  );
};

export default HomeworkAssignmentAnalyticsReports;

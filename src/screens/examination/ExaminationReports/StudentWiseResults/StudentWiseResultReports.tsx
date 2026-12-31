'use client';

import type { RootState } from 'src/redux/store';
import type { Medium, Division, Standards, Organization } from 'src/types/school';

import { useFormik } from 'formik';
import { cloneDeep } from 'lodash';
import { useSelector } from 'react-redux';
import { useMemo, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import ShakingTextField from 'src/components/shaking-text-field';
import { useLazyGetFilterStudentsQuery } from 'src/redux/student';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Box, Grid, Card, TextField, Autocomplete } from '@mui/material';
import { ResponsiveMultiSelect } from 'src/components/responsiveMultiSelect';
import { ReportSubmitActions } from 'src/screens/academic/components/ReportSubmitActions';
import { useCreateAcademicReportExportMutation } from 'src/redux/academicAPI/AcademicReportApi';
import {
  ExamReportTitle,
  ExamReportApiTypeMap,
  StudentWiseResultReportMap,
} from 'src/enums/examination-reports';

import { ReportDivisionField } from '../ReportDivisionField';
import { getExamValidationSchema } from '../getExamReportValidationSchema';
import ExaminationReportPreviewDrawer from '../ExaminationReportPreviewDrawer';
// ---- helper: resolve toggle-all multi-select values -------------------------
import { getDisplayValues, resolveMultiSelectValues } from '../report-selection';
import { ReportClassField, ReportOrganizationField } from '../ExamReportScopeFields';

// ---- per-report field config ------------------------------------------------
const StudentWiseResultReportFieldsMap: Partial<Record<ExamReportTitle, string[]>> = {
  [ExamReportTitle.StudentAllBatchResult]: ['organizations', 'students', 'standards', 'divisions'],
  [ExamReportTitle.StudentAllExamResult]: ['organizations', 'student', 'standards', 'divisions'],
};

const StudentWiseResultReportRequiredFieldsMap: Partial<Record<ExamReportTitle, string[]>> = {
  [ExamReportTitle.StudentAllBatchResult]: ['organizations', 'students'],
  [ExamReportTitle.StudentAllExamResult]: ['organizations', 'student'],
};

// ---- initial values ---------------------------------------------------------
const examReportInitialValues = {
  report: '' as unknown as ExamReportTitle,
  organizations: '',
  standards: '',
  divisions: [] as string[],
  students: [] as string[],
  student: '',
};

// =============================================================================

const StudentWiseResultReports = ({
  report,
  onSuccess,
}: {
  report: string;
  onSuccess?: () => void;
}) => {
  const mappedReport = StudentWiseResultReportMap.find((opt) => opt.label === report)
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
    () => StudentWiseResultReportFieldsMap[mappedReport] || [],
    [mappedReport]
  );
  const currentRequiredFields = useMemo(
    () => StudentWiseResultReportRequiredFieldsMap[mappedReport] || [],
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
    initialValues: { ...examReportInitialValues, report: mappedReport },
    enableReinitialize: true,
    validationSchema: dynamicSchema,
    onSubmit: async (values, { setSubmitting }) => {
      const standardIds = values.standards ? [values.standards] : [];

      const requestPayload = {
        reportType: ExamReportApiTypeMap[mappedReport],
        filters: {
          classIds: standardIds,
          divisionIds: values.divisions.filter((id) => id !== 'all'),
          studentIds:
            values.students.filter((id) => id !== 'all').length > 0
              ? values.students.filter((id) => id !== 'all')
              : values.student
                ? [values.student]
                : null,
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

  // ---- lazy student API -------------------------------------------------------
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

  // ---- update validation schema on report switch ------------------------------
  useEffect(() => {
    setDynamicSchema(getExamValidationSchema(currentFields, currentRequiredFields));
  }, [currentFields, currentRequiredFields]);

  // ---- populate org list from medium ------------------------------------------
  useEffect(() => {
    if (!medium?.educationMediumStages) {
      setAllOrganization([]);
      return;
    }
    setAllOrganization(cloneDeep(medium.educationMediumStages));
  }, [medium?.educationMediumStages]);

  // ---- org → class; trigger student lazy load --------------------------------
  useEffect(() => {
    const selectedOrgId = formik.values.organizations;

    if (!selectedOrgId) {
      setAllClass([]);
      formik.setFieldValue('standards', '');
      formik.setFieldValue('students', []);
      formik.setFieldValue('student', '');
      return;
    }

    const selectedOrg = allOrganization.find((org) => org.id === selectedOrgId);
    const standards = Array.isArray(selectedOrg?.standards) ? selectedOrg.standards : [];
    setAllClass(standards);
    formik.setFieldValue('standards', '');
    formik.setFieldValue('students', []);
    formik.setFieldValue('student', '');

    // load students scoped to the selected org and medium
    const needsStudents = showField('students') || showField('student');
    if (needsStudents && (medium as Medium)?.id) {
      getStudents({
        academicMediumId: (medium as Medium).id,
        educationMediumStageId: selectedOrgId,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formik.values.organizations]);

  // ---- class → division -------------------------------------------------------
  useEffect(() => {
    const selectedClassId = formik.values.standards;

    if (!selectedClassId) {
      setAllDivision([]);
      formik.setFieldValue('divisions', []);
      return;
    }

    const selectedClass = allClass.find((c) => c?.id === selectedClassId);
    const divs = selectedClass?.divisions || [];
    setAllDivision(divs);
    const ids = divs.map((d) => d.id);
    formik.setFieldValue('divisions', ids.length > 0 ? ['all', ...ids] : []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allClass, formik.values.standards]);

  // =============================================================================

  return (
    <Box sx={{ mt: 2 }}>
      <Card>
        <form onSubmit={formik.handleSubmit}>
          <Box sx={{ p: 2 }}>
            <Grid container spacing={1}>
              {/* ORGANIZATION (single, required) */}
              <ReportOrganizationField
                formik={formik}
                showField={showField}
                isRequired={isRequired}
                allOrganization={allOrganization}
              />{' '}
              {/* STUDENTS (multi, required) — StudentAllBatchResult */}
              {showField('students') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={!!formik.errors.students && !!formik.touched.students}>
                    <ResponsiveMultiSelect
                      label={`Student${isRequired('students') ? ' *' : ''}`}
                      options={studentOptions}
                      value={getDisplayValues(formik.values.students)}
                      getOptionLabel={(opt: { id: string; name: string }) => opt?.name}
                      getOptionValue={(opt: { id: string; name: string }) => opt?.id}
                      disabled={!formik.values.organizations || isStudentsLoading}
                      onChange={(selectedValues) => {
                        const allRealIds = studentOptions.map((s: { id: string }) => s.id);
                        formik.setFieldValue(
                          'students',
                          resolveMultiSelectValues(
                            selectedValues,
                            formik.values.students,
                            allRealIds
                          )
                        );
                      }}
                      error={!!(formik.touched.students && formik.errors.students)}
                      helperText={
                        formik.touched.students && typeof formik.errors.students === 'string'
                          ? formik.errors.students
                          : undefined
                      }
                    />
                  </ShakingTextField>
                </Grid>
              )}
              {/* STUDENT (single, required) — StudentAllExamResult */}
              {showField('student') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={!!formik.errors.student && !!formik.touched.student}>
                    <Autocomplete
                      options={studentOptions}
                      loading={isStudentsLoading}
                      getOptionLabel={(option: { id: string; name: string }) => option.name}
                      isOptionEqualToValue={(option, value) => option.id === value?.id}
                      value={
                        studentOptions.find(
                          (s: { id: string }) => s.id === formik.values.student
                        ) || null
                      }
                      disabled={!formik.values.organizations}
                      onChange={(_event, newValue: { id: string; name: string } | null) => {
                        formik.setFieldValue('student', newValue ? newValue.id : '');
                      }}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label={`Student${isRequired('student') ? ' *' : ''}`}
                          fullWidth
                          size="small"
                          error={!!(formik.touched.student && formik.errors.student)}
                          helperText={(formik.touched.student && formik.errors.student) as string}
                        />
                      )}
                    />
                  </ShakingTextField>
                </Grid>
              )}{' '}
              {/* CLASS (single) */}
              <ReportClassField
                formik={formik}
                showField={showField}
                isRequired={isRequired}
                allClass={allClass}
              />
              {/* DIVISION (optional multi) */}
              {showField('divisions') && (
                <ReportDivisionField
                  formik={formik}
                  isRequired={isRequired}
                  allDivision={allDivision}
                />
              )}
              {/* Submit */}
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

export default StudentWiseResultReports;

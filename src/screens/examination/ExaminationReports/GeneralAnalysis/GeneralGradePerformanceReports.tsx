'use client';

import type { RootState } from 'src/redux/store';
import type { Medium, Division, Standards, Organization } from 'src/types/school';

import { useFormik } from 'formik';
import { cloneDeep } from 'lodash';
import { useSelector } from 'react-redux';
import { useMemo, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import ShakingTextField from 'src/components/shaking-text-field';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { examScheduledStatus } from 'src/enums/exam-scheduled-status';
import { Box, Grid, Card, TextField, Autocomplete } from '@mui/material';
import { ReportSubmitActions } from 'src/screens/academic/components/ReportSubmitActions';
import { useCreateAcademicReportExportMutation } from 'src/redux/academicAPI/AcademicReportApi';
import { useGetExamsQuery } from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/schedule-examApi';
import {
  ExamReportTitle,
  ExamReportApiTypeMap,
  GeneralGradePerformanceReportMap,
} from 'src/enums/examination-reports';

// ---- helper: resolve toggle-all multi-select values -------------------------
import { reportExams } from '../report-selection';
import { ReportDivisionField } from '../ReportDivisionField';
import { getExamValidationSchema } from '../getExamReportValidationSchema';
import ExaminationReportPreviewDrawer from '../ExaminationReportPreviewDrawer';
import { ReportClassField, ReportOrganizationField } from '../ExamReportScopeFields';

// ---- per-report field config ------------------------------------------------
const GeneralGradePerformanceReportFieldsMap: Partial<Record<ExamReportTitle, string[]>> = {
  [ExamReportTitle.GenderWiseGradeAnalysis]: ['organizations', 'standards', 'divisions', 'exam'],
  [ExamReportTitle.ResultStatisticsReport]: ['organizations', 'standards', 'divisions', 'exam'],
};

const GeneralGradePerformanceReportRequiredFieldsMap: Partial<Record<ExamReportTitle, string[]>> = {
  [ExamReportTitle.GenderWiseGradeAnalysis]: ['organizations', 'standards', 'exam'],
  [ExamReportTitle.ResultStatisticsReport]: ['organizations', 'standards', 'exam'],
};

// ---- initial values ---------------------------------------------------------
const examReportInitialValues = {
  report: '' as unknown as ExamReportTitle,
  organizations: '',
  standards: '',
  divisions: [] as string[],
  exam: '',
};

// =============================================================================

const GeneralGradePerformanceReports = ({
  report,
  onSuccess,
}: {
  report: string;
  onSuccess?: () => void;
}) => {
  const mappedReport = GeneralGradePerformanceReportMap.find((opt) => opt.label === report)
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
    () => GeneralGradePerformanceReportFieldsMap[mappedReport] || [],
    [mappedReport]
  );
  const currentRequiredFields = useMemo(
    () => GeneralGradePerformanceReportRequiredFieldsMap[mappedReport] || [],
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
      const requestPayload = {
        reportType: ExamReportApiTypeMap[mappedReport],
        filters: {
          classIds: values.standards ? [values.standards] : [],
          divisionIds: values.divisions.filter((id) => id !== 'all'),
          examId: values.exam || null,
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

  // ---- exam API (lazy via skip) -----------------------------------------------
  const shouldLoadExams = showField('exam') && Boolean((medium as Medium)?.id);

  const { data: examData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetExamsQuery,
    params: {
      AcademicMediumId: (medium as Medium)?.id,
      Status: examScheduledStatus.Completed,
    },
    options: { skip: !shouldLoadExams },
  });

  const examOptions = useMemo(
    () =>
      reportExams(examData).map((item) => ({
        id: item.id ?? item.examId ?? '',
        name: item.examName ?? item.name ?? '',
      })),
    [examData]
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

  // ---- org â†’ class ------------------------------------------------------------
  useEffect(() => {
    const selectedOrgId = formik.values.organizations;

    if (!selectedOrgId) {
      setAllClass([]);
      formik.setFieldValue('standards', '');
      return;
    }

    const selectedOrg = allOrganization.find((org) => org.id === selectedOrgId);
    setAllClass(Array.isArray(selectedOrg?.standards) ? selectedOrg.standards : []);
    formik.setFieldValue('standards', '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allOrganization, formik.values.organizations]);

  // ---- class â†’ division -------------------------------------------------------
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
              />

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

              {/* EXAM (required single, API-driven) */}
              {showField('exam') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={!!formik.errors.exam && !!formik.touched.exam}>
                    <Autocomplete
                      options={examOptions}
                      getOptionLabel={(option: { id: string; name: string }) => option.name}
                      isOptionEqualToValue={(option, value) => option.id === value?.id}
                      value={examOptions.find((e) => e.id === formik.values.exam) || null}
                      onChange={(_event, newValue: { id: string; name: string } | null) => {
                        formik.setFieldValue('exam', newValue ? newValue.id : '');
                      }}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label={`Exam${isRequired('exam') ? ' *' : ''}`}
                          fullWidth
                          size="small"
                          error={!!(formik.touched.exam && formik.errors.exam)}
                          helperText={(formik.touched.exam && formik.errors.exam) as string}
                        />
                      )}
                    />
                  </ShakingTextField>
                </Grid>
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

export default GeneralGradePerformanceReports;

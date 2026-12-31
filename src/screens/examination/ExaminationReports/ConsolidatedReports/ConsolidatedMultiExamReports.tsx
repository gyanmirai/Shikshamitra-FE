'use client';

import type { RootState } from 'src/redux/store';
import type { Medium, Division, Standards, Organization } from 'src/types/school';

import { useFormik } from 'formik';
import { cloneDeep } from 'lodash';
import { useSelector } from 'react-redux';
import { Box, Grid, Card, Alert } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import ShakingTextField from 'src/components/shaking-text-field';
import { useMemo, useState, useEffect, useCallback } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { examScheduledStatus } from 'src/enums/exam-scheduled-status';
import { ResponsiveMultiSelect } from 'src/components/responsiveMultiSelect';
import { ReportSubmitActions } from 'src/screens/academic/components/ReportSubmitActions';
import { useCreateAcademicReportExportMutation } from 'src/redux/academicAPI/AcademicReportApi';
import { useGetExamsQuery } from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/schedule-examApi';
import {
  ExamReportTitle,
  ExamReportApiTypeMap,
  ConsolidatedMultiExamReportMap,
} from 'src/enums/examination-reports';

import { getExamValidationSchema } from '../getExamReportValidationSchema';
import ExaminationReportPreviewDrawer from '../ExaminationReportPreviewDrawer';
import { ReportClassField, ReportOrganizationField } from '../ExamReportScopeFields';
import { reportExams, getDisplayValues, resolveMultiSelectValues } from '../report-selection';

const ConsolidatedMultiExamReportFieldsMap: Partial<Record<ExamReportTitle, string[]>> = {
  [ExamReportTitle.ResultListConsolidateVerify]: [
    'organizations',
    'standards',
    'divisions',
    'examGroups',
  ],
  [ExamReportTitle.ResultListConsolidateWithMarkGrade]: [
    'organizations',
    'standard_single',
    'divisions',
    'examGroup',
  ],
  [ExamReportTitle.ResultListConsolidateWithMarks]: [
    'organizations',
    'standard_single',
    'divisions',
    'examGroup',
  ],
  [ExamReportTitle.ResultListConsolidateWithMarksSiddhiKrupa]: [
    'organizations',
    'standards',
    'divisions',
    'placeholder_todo',
  ],
};

const ConsolidatedMultiExamReportRequiredFieldsMap: Partial<Record<ExamReportTitle, string[]>> = {
  [ExamReportTitle.ResultListConsolidateVerify]: ['organizations', 'standards', 'examGroups'],
  [ExamReportTitle.ResultListConsolidateWithMarkGrade]: [
    'organizations',
    'standard_single',
    'examGroup',
  ],
  [ExamReportTitle.ResultListConsolidateWithMarks]: [
    'organizations',
    'standard_single',
    'examGroup',
  ],
  [ExamReportTitle.ResultListConsolidateWithMarksSiddhiKrupa]: [],
};

const examReportInitialValues = {
  report: '' as unknown as ExamReportTitle,
  organizations: '',
  standards: '',
  standard: '',
  divisions: [] as string[],
  examGroup: '',
  examGroups: '',
};

const ConsolidatedMultiExamReports = ({
  report,
  onSuccess,
}: {
  report: string;
  onSuccess?: () => void;
}) => {
  const mappedReport = ConsolidatedMultiExamReportMap.find((opt) => opt.label === report)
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
    () => ConsolidatedMultiExamReportFieldsMap[mappedReport] || [],
    [mappedReport]
  );

  const currentRequiredFields = useMemo(
    () => ConsolidatedMultiExamReportRequiredFieldsMap[mappedReport] || [],
    [mappedReport]
  );

  const showField = useCallback((field: string) => currentFields.includes(field), [currentFields]);
  const isRequired = useCallback(
    (field: string) => currentRequiredFields.includes(field),
    [currentRequiredFields]
  );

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
          examId: values.examGroup || null,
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

  const shouldLoadExamGroups =
    (showField('examGroup') || showField('examGroups')) && Boolean((medium as Medium)?.id);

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
      skip: !shouldLoadExamGroups,
    },
  });

  const examItems = useMemo(() => reportExams(examData), [examData]);

  const examGroupOptions = useMemo(() => {
    const groupMap = new Map<string, string>();

    examItems.forEach((exam) => {
      const groupId = String(exam.examTypeId ?? exam.examType ?? exam.examTypeName ?? '').trim();
      const groupName = String(exam.examTypeName ?? exam.examType ?? exam.examTypeId ?? '').trim();

      if (!groupId || !groupName) return;
      if (!groupMap.has(groupId)) {
        groupMap.set(groupId, groupName);
      }
    });

    return Array.from(groupMap.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }, [examItems]);

  const dynamicExamColumns = useMemo(() => {
    const selectedGroupIds = formik.values.examGroups
      ? [formik.values.examGroups]
      : formik.values.examGroup
        ? [formik.values.examGroup]
        : [];

    if (selectedGroupIds.length === 0) return [] as Array<{ key: string; label: string }>;

    return examItems
      .filter((exam) =>
        selectedGroupIds.includes(
          String(exam.examTypeId ?? exam.examType ?? exam.examTypeName ?? '')
        )
      )
      .map((exam) => ({
        key: String(exam.examId ?? exam.id ?? ''),
        label: String(exam.examName ?? exam.name ?? ''),
      }))
      .filter((column: { key: string; label: string }) => column.key && column.label)
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
  }, [examItems, formik.values.examGroup, formik.values.examGroups]);

  const examGroupNoOptionsMessage = useMemo(() => {
    if (isExamError) return 'Unable to load exam groups';
    if (
      shouldLoadExamGroups &&
      !isExamLoading &&
      !isExamFetching &&
      examGroupOptions.length === 0
    ) {
      return 'No exam groups found';
    }
    return 'No data available';
  }, [examGroupOptions.length, isExamError, isExamFetching, isExamLoading, shouldLoadExamGroups]);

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
      formik.setFieldValue('standard', '');
      formik.setFieldValue('divisions', []);
      formik.setFieldValue('examGroup', '');
      formik.setFieldValue('examGroups', []);
      return;
    }

    const selectedOrg = allOrganization.find((org) => org.id === selectedOrgId);
    setAllClass(Array.isArray(selectedOrg?.standards) ? selectedOrg.standards : []);
    formik.setFieldValue('standards', '');
    formik.setFieldValue('standard', '');
    formik.setFieldValue('examGroup', '');
    formik.setFieldValue('examGroups', []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allOrganization, formik.values.organizations]);

  useEffect(() => {
    if (selectedClassIds.length === 0) {
      setAllDivision([]);
      formik.setFieldValue('divisions', []);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allClass, selectedClassIds.join(',')]);

  useEffect(() => {
    const validGroupIds = new Set(examGroupOptions.map((option) => option.id));

    if (formik.values.examGroup && !validGroupIds.has(formik.values.examGroup)) {
      formik.setFieldValue('examGroup', '');
    }

    if (formik.values.examGroups && !validGroupIds.has(formik.values.examGroups)) {
      formik.setFieldValue('examGroups', '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examGroupOptions]);

  return (
    <Box sx={{ mt: 2 }}>
      <Card>
        <form onSubmit={formik.handleSubmit}>
          <Box sx={{ p: 2 }}>
            <Grid container spacing={1}>
              <ReportOrganizationField
                formik={formik}
                showField={showField}
                isRequired={isRequired}
                allOrganization={allOrganization}
              />

              <ReportClassField
                formik={formik}
                showField={showField}
                isRequired={isRequired}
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
                      onChange={(value) => formik.setFieldValue('standard', value)}
                      error={formik.touched.standard && Boolean(formik.errors.standard)}
                      helperText={(formik.touched.standard && formik.errors.standard) as string}
                      disabled={!formik.values.organizations}
                      formControlProps={{ sx: { maxWidth: 'unset', width: '100%' } }}
                    />
                  </ShakingTextField>
                </Grid>
              )}

              {showField('divisions') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={!!formik.errors.divisions && !!formik.touched.divisions}>
                    <ResponsiveMultiSelect
                      label={`Division${isRequired('divisions') ? ' *' : ''}`}
                      options={[{ id: 'all', name: 'All' }, ...allDivision]}
                      value={getDisplayValues(formik.values.divisions)}
                      getOptionLabel={(option: { id: string; name: string }) => option?.name}
                      getOptionValue={(option: { id: string; name: string }) => option?.id}
                      disabled={!formik.values.standards}
                      onChange={(selectedValues) => {
                        const allRealIds = allDivision.map((item) => item.id);

                        const nextValues = resolveMultiSelectValues(
                          selectedValues,
                          formik.values.divisions,
                          allRealIds
                        );

                        formik.setFieldValue('divisions', nextValues);
                      }}
                      error={formik.touched.divisions && Boolean(formik.errors.divisions)}
                      helperText={(formik.touched.divisions && formik.errors.divisions) as string}
                    />
                  </ShakingTextField>
                </Grid>
              )}

              {showField('examGroups') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField
                    error={!!formik.errors.examGroups && !!formik.touched.examGroups}
                  >
                    <CustomSelect
                      label={`Exam Group${isRequired('examGroups') ? ' *' : ''}`}
                      options={examGroupOptions}
                      labelKey="name"
                      valueKey="id"
                      value={formik.values.examGroups}
                      onChange={(value) => formik.setFieldValue('examGroups', value)}
                      error={formik.touched.examGroups && Boolean(formik.errors.examGroups)}
                      helperText={(formik.touched.examGroups && formik.errors.examGroups) as string}
                      disabled={!shouldLoadExamGroups}
                      isLoading={isExamLoading || isExamFetching}
                      noOptionsMessage={examGroupNoOptionsMessage}
                      formControlProps={{ sx: { maxWidth: 'unset', width: '100%' } }}
                    />
                  </ShakingTextField>
                </Grid>
              )}

              {showField('examGroup') && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={!!formik.errors.examGroup && !!formik.touched.examGroup}>
                    <CustomSelect
                      label={`Exam Group${isRequired('examGroup') ? ' *' : ''}`}
                      options={examGroupOptions}
                      labelKey="name"
                      valueKey="id"
                      value={formik.values.examGroup}
                      onChange={(value) => formik.setFieldValue('examGroup', value)}
                      error={formik.touched.examGroup && Boolean(formik.errors.examGroup)}
                      helperText={(formik.touched.examGroup && formik.errors.examGroup) as string}
                      disabled={!shouldLoadExamGroups}
                      isLoading={isExamLoading || isExamFetching}
                      noOptionsMessage={examGroupNoOptionsMessage}
                      formControlProps={{ sx: { maxWidth: 'unset', width: '100%' } }}
                    />
                  </ShakingTextField>
                </Grid>
              )}

              {(mappedReport === ExamReportTitle.ResultListConsolidateVerify ||
                mappedReport === ExamReportTitle.ResultListConsolidateWithMarks) &&
                dynamicExamColumns.length > 0 && (
                  <Grid size={12}>
                    <Alert severity="success">
                      Dynamic exam columns prepared:{' '}
                      {dynamicExamColumns.map((column) => column.label).join(', ')}
                    </Alert>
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

export default ConsolidatedMultiExamReports;

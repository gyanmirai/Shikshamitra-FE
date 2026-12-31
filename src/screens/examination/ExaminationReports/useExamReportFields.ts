import type { FormikProps } from 'formik';

import { useMemo, useEffect, useCallback } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useCreateAcademicReportExportMutation } from 'src/redux/academicAPI/AcademicReportApi';

import { reportExams } from './report-selection';
import { getExamValidationSchema } from './getExamReportValidationSchema';

export function useExamReportFields(currentFields: string[], currentRequiredFields: string[]) {
  const showField = useCallback((field: string) => currentFields.includes(field), [currentFields]);
  const isRequired = useCallback(
    (field: string) => currentRequiredFields.includes(field),
    [currentRequiredFields]
  );
  const dynamicSchema = useMemo(
    () => getExamValidationSchema(currentFields, currentRequiredFields),
    [currentFields, currentRequiredFields]
  );
  const [createExport, { isLoading: isExportCreating }] = useQueryAndMutation<
    typeof useCreateAcademicReportExportMutation
  >({
    type: 'mutation',
    currentQueryAndMutation: useCreateAcademicReportExportMutation,
    popupConfig: { error: true, errorMessage: 'Failed to initiate export' },
  });
  return { showField, isRequired, dynamicSchema, createExport, isExportCreating };
}

export function useGradeOptions(gradingData: string[] | undefined) {
  return useMemo(() => {
    const gradeSet = new Set<string>();

    (gradingData ?? []).forEach((rawGrade: string) => {
      if (rawGrade === null || rawGrade === undefined) return;
      const normalizedGrade = String(rawGrade).trim();
      if (!normalizedGrade) return;
      gradeSet.add(normalizedGrade);
    });

    return Array.from(gradeSet)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
      .map((grade) => ({ id: grade, name: grade }));
  }, [gradingData]);
}

export function optionMessage(
  name: 'exams' | 'grades' | 'subjects',
  error: boolean,
  enabled: boolean,
  pending: boolean,
  count: number
) {
  if (error) return `Unable to load ${name}`;
  if (enabled && !pending && !count) return `No ${name} found`;
  return 'No data available';
}

export function useValidGrades(
  {
    values: { grade },
    setFieldValue,
  }: Pick<FormikProps<{ grade: string[] }>, 'values' | 'setFieldValue'>,
  options: { id: string }[],
  enabled: boolean
) {
  useEffect(() => {
    if (!enabled) return;
    const validIds = new Set(options.map((option) => option.id));
    const next = grade.filter((id) => validIds.has(id));
    if (next.length !== grade.length) setFieldValue('grade', next);
  }, [enabled, grade, options, setFieldValue]);
}

export function useReportExamOptions(examData: unknown) {
  return useMemo(
    () =>
      reportExams(examData)
        .map((exam) => ({
          id: exam.examId ?? exam.id ?? '',
          name: exam.examName ?? exam.name ?? '',
        }))
        .filter((option: { id: string; name: string }) => option.id && option.name),
    [examData]
  );
}

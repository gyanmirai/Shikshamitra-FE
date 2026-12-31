import type { RootState } from 'src/redux/store';
import type { Medium, Standards, Organization } from 'src/types/school';
import type { AssignmentTypeDto } from 'src/redux/academicAPI/HomeworkAssignmentApi/contracts';
import type { AssignedSubjectOption } from 'src/screens/academic/homework-assignment-management/learningTaskSubjects';

import dayjs from 'dayjs';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { useBoolean } from 'src/hooks/use-boolean';
import { shikshaMitraToast } from 'src/components/toast';
import { useRef, useMemo, useState, useEffect } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import {
  AssignmentStatus,
  evaluationUsesMarks,
  AssignmentEvaluationMethod,
} from 'src/enums/assignment';
import { useGetAssignmentTypesQuery } from 'src/redux/academicAPI/HomeworkAssignmentApi/Settings/AssignmentTypesApi';
import { SubjectAssignmentStatus } from 'src/screens/academic/curriculum-management/subjectAssignment/enum/subjectType';
import { serializeAssignmentFormData } from 'src/redux/academicAPI/HomeworkAssignmentApi/LearningTasksApi/assignment-serialization';
import { useGetChapterLookupQuery } from 'src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/Chapter-management-api';
import { useGetSubjectAssignmentsQuery } from 'src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/subject-assignment-api';
import {
  RubricStatus,
  RubricWorkType,
  useGetRubricsQuery,
  useCreateRubricFromTemplateMutation,
} from 'src/redux/academicAPI/HomeworkAssignmentApi/AssessmentAndFeedbackApi/RubricAssessmentApi';
import {
  useAddAssignmentMutation,
  useGetAssignmentByIdQuery,
  useUpdateAssignmentMutation,
  useUpdateAssignmentStatusMutation,
} from 'src/redux/academicAPI/HomeworkAssignmentApi/LearningTasksApi/assignment-api';

import { useReferenceFileUpload } from '../../hooks/useReferenceFileUpload';
import {
  getAssignmentInitialValues,
  hasAssignmentTypeOverrides,
  assignmentValidationSchema,
} from './assignmentFormData';

import type { IAssignmentFormProps } from '../type';
import type { AssignmentFormValues } from './assignmentFormData';

export function useAssignmentForm({ classes, editData, onClose }: IAssignmentFormProps) {
  // State to control assignment type dialog visibility
  const { currentYear, currentMedium: medium } = useSelector(
    (state: RootState) => state.globalState
  );

  const allClass = useMemo<Standards[]>(
    () =>
      medium?.educationMediumStages?.flatMap((stage: Organization) => stage.standards || []) || [],
    [medium?.educationMediumStages]
  );
  const [subjectSelectValue, setSubjectSelectValue] = useState('');
  const typeDefaultsDialog = useBoolean();
  const overrideDialog = useBoolean();
  const [pendingAssignmentTypeId, setPendingAssignmentTypeId] = useState<string | null>(null);
  const [pendingSubmitValues, setPendingSubmitValues] = useState<AssignmentFormValues | null>(null);
  const submitModeRef = useRef<'draft' | 'publish' | 'schedule'>('draft');
  const activeSubmitModeRef = useRef<'draft' | 'publish' | 'schedule' | null>(null);
  const pendingOverrideRef = useRef(false);
  const [activeSubmitMode, setActiveSubmitMode] = useState<'draft' | 'publish' | 'schedule' | null>(
    null
  );
  const finishSubmission = () => {
    activeSubmitModeRef.current = null;
    setActiveSubmitMode(null);
  };

  useEffect(() => {
    // A reopened form must never inherit a previous Publish Now selection.
    submitModeRef.current = 'draft';
  }, [editData?.id]);

  const [previewDoc, setPreviewDoc] = useState<string | null>(null);
  const [previewFileState, setPreviewFileState] = useState<{ name?: string } | null>(null);

  const getFileNameFromUrl = (file: string | File): string => {
    if (!file) return '';
    if (typeof file !== 'string') return file.name;
    return decodeURIComponent(file.split('?')[0].split('/').filter(Boolean).pop() || 'Attachment');
  };

  const [addAssignment] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddAssignmentMutation,
  });

  const [updateAssignment] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateAssignmentMutation,
  });
  const [updateAssignmentStatus] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateAssignmentStatusMutation,
  });
  const [createRubricFromTemplate] = useCreateRubricFromTemplateMutation();

  const {
    data: assignmentByIdData,
    isLoading: isAssignmentByIdLoading,
    isFetching: isAssignmentByIdFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetAssignmentByIdQuery,
    params: { assignmentId: editData?.id, academicMediumId: medium?.id },
    options: { skip: !editData?.id || !medium?.id },
  });

  const {
    data: assignmentTypeData,
    isLoading: isAssignmentTypeLoading,
    isFetching: isAssignmentTypeFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetAssignmentTypesQuery,
    params: { academicMediumId: (medium as Medium)?.id, includeArchived: false },
    options: { skip: !(medium as Medium)?.id, refetchOnMountOrArgChange: 60 },
  });

  /**
   * Memoization Justification:
   * - Assignment type options are filtered from query data and preserve an inactive edit value.
   * - CustomSelect receives the derived array and otherwise reprocesses options every form render.
   */
  const activeAssignmentTypes = useMemo(() => {
    const assignmentTypes: AssignmentTypeDto[] = assignmentTypeData?.data ?? [];
    const list = assignmentTypes.filter((assignmentType) => assignmentType.status === 0);
    if (editData?.assignmentTypeId) {
      const editType = assignmentTypes.find(
        (assignmentType) => assignmentType.id === editData.assignmentTypeId
      );
      if (editType?.status === 1) list.push(editType);
    }
    return list;
  }, [assignmentTypeData?.data, editData?.assignmentTypeId]);

  /**
   * Memoization Justification:
   * - Formik compares the complete initial object while assignment detail is loading.
   * - It prevents unnecessary reinitialization until the detail, class, or academic year changes.
   */
  const assignmentInitialValues = useMemo(
    () =>
      getAssignmentInitialValues(
        assignmentByIdData?.data ?? editData,
        classes,
        currentYear?.id ?? ''
      ),
    [assignmentByIdData?.data, classes, currentYear?.id, editData]
  );

  const saveAssignment = async (values: AssignmentFormValues) => {
    if (referenceUpload.isBlocked()) return;
    if (!medium?.id) {
      shikshaMitraToast.error({ message: 'Select an academic medium before saving.' });
      return;
    }

    try {
      const body = serializeAssignmentFormData(values);
      if (editData) {
        await updateAssignment({
          assignmentId: editData.id,
          academicMediumId: medium.id,
          body,
        }).unwrap();
        shikshaMitraToast.success({
          message: `Assignment "${values.title.trim()}" has been updated successfully.`,
        });
        onClose(null, true);
        return;
      }

      const response = await addAssignment({ academicMediumId: medium.id, body }).unwrap();
      const createdAssignmentId = response.data.id;

      if (
        values.evaluationMethod === AssignmentEvaluationMethod.Rubric &&
        values.rubricTemplateId
      ) {
        try {
          await createRubricFromTemplate({
            templateId: values.rubricTemplateId,
            body: {
              standardId: values.classId,
              subjectId: values.subjectId,
              assignmentId: createdAssignmentId,
              title: `${values.title.trim()} Rubric`,
            },
          }).unwrap();
        } catch (error: unknown) {
          shikshaMitraToast.error({
            message: `Assignment saved, but rubric copy failed: ${parseApiProblemDetail(error).detail}`,
          });
        }
      }

      if (submitModeRef.current === 'publish') {
        await updateAssignmentStatus({
          assignmentId: createdAssignmentId,
          status: AssignmentStatus.Published,
        }).unwrap();
      }

      shikshaMitraToast.success({
        message:
          submitModeRef.current === 'publish'
            ? `Assignment "${values.title.trim()}" has been published successfully.`
            : submitModeRef.current === 'schedule'
              ? `Assignment "${values.title.trim()}" has been scheduled successfully.`
              : `Assignment "${values.title.trim()}" has been saved as draft.`,
      });

      onClose(null, true);
    } catch (error: unknown) {
      shikshaMitraToast.error({
        message: parseApiProblemDetail(error).detail || 'Failed to save assignment.',
      });
    }
  };

  const formik = useFormik({
    initialValues: assignmentInitialValues,
    enableReinitialize: true,
    validationSchema: assignmentValidationSchema(currentYear, Boolean(editData)),
    onSubmit: async (values) => {
      if (referenceUpload.isBlocked()) return;
      const selectedType = activeAssignmentTypes.find(
        (assignmentType) => assignmentType.id === values.assignmentTypeId
      );
      if (hasAssignmentTypeOverrides(values, selectedType)) {
        pendingOverrideRef.current = true;
        setPendingSubmitValues(values);
        overrideDialog.onTrue();
        return;
      }

      await saveAssignment(values);
    },
  });

  const referenceUpload = useReferenceFileUpload(async (file) => {
    await formik.setFieldValue('attachment', file);
    await formik.setFieldValue('removeAttachment', !file && Boolean(editData?.attachment));
  }, formik.isSubmitting);

  const submitAssignment = async (mode: 'draft' | 'publish' | 'schedule') => {
    if (activeSubmitModeRef.current) return;
    activeSubmitModeRef.current = mode;
    setActiveSubmitMode(mode);
    submitModeRef.current = mode;
    try {
      await formik.submitForm();
    } finally {
      if (!pendingOverrideRef.current) finishSubmission();
    }
  };

  const divisionSelectionError =
    formik.touched.divisions &&
    formik.values.divisions.length === 0 &&
    typeof formik.errors.divisions === 'string'
      ? formik.errors.divisions
      : undefined;

  const firstPublishDate = formik.values.divisions?.[0]?.publishDate;
  const shouldSchedule = !!firstPublishDate && dayjs(firstPublishDate).isAfter(dayjs());

  const selectedClass = allClass.find((standard) => standard.id === formik.values.classId);
  const allDivision = selectedClass?.divisions || [];

  const {
    data: subjectOptionsData,
    isLoading: isSubjectOptionsLoading,
    isFetching: isSubjectOptionsFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSubjectAssignmentsQuery,
    params: { standardId: formik.values.classId, status: SubjectAssignmentStatus.Published },
    options: { skip: !formik.values.classId },
  });

  // Initialize subjectSelectValue when editing (resolve composite key from stored subjectId)
  useEffect(() => {
    if (editData?.id && formik.values.subjectId && subjectOptionsData?.data?.items) {
      const { subjectId } = formik.values;
      let selectValue = '';
      subjectOptionsData.data.items.forEach((item: AssignedSubjectOption) => {
        if (item.subjects && item.subjects.length > 1 && item.electiveGroupName) {
          const matchedSub = item.subjects.find((sub) => sub.subjectId === subjectId);
          if (matchedSub) selectValue = `${item.id}::${subjectId}`;
        } else if (item.subjects?.[0]?.subjectId === subjectId) {
          selectValue = `${item.id}::${subjectId}`;
        }
      });
      setSubjectSelectValue(selectValue);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editData?.id, subjectOptionsData?.data?.items, formik.values.subjectId]);

  const {
    data: chapterResponse,
    isLoading: isChapterLoading,
    isFetching: isChapterFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetChapterLookupQuery,
    params: { standardId: formik.values.classId, subjectId: formik.values.subjectId },
    options: { skip: !formik.values.classId || !formik.values.subjectId },
  });

  const isLoadingData = isAssignmentByIdLoading || isAssignmentByIdFetching;

  const usesMarks = evaluationUsesMarks(
    formik.values.evaluationRequired,
    formik.values.evaluationMethod
  );
  const usesRubric =
    formik.values.evaluationRequired &&
    formik.values.evaluationMethod === AssignmentEvaluationMethod.Rubric;

  const { data: rubricTemplates = [], isFetching: isRubricTemplateFetching } = useGetRubricsQuery(
    {
      academicMediumId: medium?.id,
      assignmentTypeId: formik.values.assignmentTypeId || undefined,
      isTemplate: true,
      appliesToWorkType: RubricWorkType.Assignment,
      status: RubricStatus.Published,
    },
    {
      skip: !medium?.id || !usesRubric || Boolean(editData?.id),
    }
  );
  return {
    editData,
    onClose,
    currentYear,
    allClass,
    subjectSelectValue,
    setSubjectSelectValue,
    typeDefaultsDialog,
    overrideDialog,
    pendingAssignmentTypeId,
    setPendingAssignmentTypeId,
    pendingSubmitValues,
    setPendingSubmitValues,
    submitModeRef,
    pendingOverrideRef,
    activeSubmitMode,
    finishSubmission,
    previewDoc,
    setPreviewDoc,
    previewFileState,
    setPreviewFileState,
    getFileNameFromUrl,
    isAssignmentTypeLoading,
    isAssignmentTypeFetching,
    activeAssignmentTypes,
    saveAssignment,
    formik,
    referenceUpload,
    submitAssignment,
    divisionSelectionError,
    shouldSchedule,
    selectedClass,
    allDivision,
    subjectOptionsData,
    isSubjectOptionsLoading,
    isSubjectOptionsFetching,
    chapterResponse,
    isChapterLoading,
    isChapterFetching,
    isLoadingData,
    usesMarks,
    usesRubric,
    rubricTemplates,
    isRubricTemplateFetching,
  };
}

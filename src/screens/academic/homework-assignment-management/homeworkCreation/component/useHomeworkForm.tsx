import type { RootState } from 'src/redux/store';
import type { Medium, Standards, Organization } from 'src/types/school';
import type { AssignedSubjectOption } from 'src/screens/academic/homework-assignment-management/learningTaskSubjects';

import dayjs from 'dayjs';
import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { useBoolean } from 'src/hooks/use-boolean';
import { shikshaMitraToast } from 'src/components/toast';
import { useRef, useMemo, useState, useEffect } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useGetHomeworkTypesQuery } from 'src/redux/academicAPI/HomeworkAssignmentApi/Settings/HomeworkTypesApi';
import { SubjectAssignmentStatus } from 'src/screens/academic/curriculum-management/subjectAssignment/enum/subjectType';
import { useGetChapterLookupQuery } from 'src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/Chapter-management-api';
import { useGetSubjectAssignmentsQuery } from 'src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/subject-assignment-api';
import {
  RubricStatus,
  RubricWorkType,
  useGetRubricsQuery,
  useCreateRubricFromTemplateMutation,
} from 'src/redux/academicAPI/HomeworkAssignmentApi/AssessmentAndFeedbackApi/RubricAssessmentApi';
import {
  useAddHomeworkMutation,
  useGetHomeworkByIdQuery,
  useUpdateHomeworkMutation,
  useUpdateHomeworkStatusMutation,
} from 'src/redux/academicAPI/HomeworkAssignmentApi/LearningTasksApi/homework-api';

import { getHomeworkInitialValues } from './homeworkInitialValues';
import { serializeHomeworkFormData } from './homework-serialization';
import { homeworkValidationSchema } from './homeworkValidationSchema';
import { useReferenceFileUpload } from '../../hooks/useReferenceFileUpload';
import { useHomeworkRubricTemplateSelection } from '../hooks/useHomeworkRubricTemplateSelection';

import type { IHomeWorkCreationFormProps } from '../type';

export function useHomeworkForm({
  classes,
  subject,
  dialog,
  editData,
  onClose,
}: IHomeWorkCreationFormProps) {
  const [previewDoc, setPreviewDoc] = useState<string | null>(null);
  const [previewFileState, setPreviewFileState] = useState<{ name?: string } | null>(null);
  const [createRubricFromTemplate] = useCreateRubricFromTemplateMutation();
  const submitModeRef = useRef<'draft' | 'publish' | 'schedule'>('draft');
  const activeSubmitModeRef = useRef<'draft' | 'publish' | 'schedule' | null>(null);
  const [activeSubmitMode, setActiveSubmitMode] = useState<'draft' | 'publish' | 'schedule' | null>(
    null
  );
  const overrideDialog = useBoolean();
  const resolveOverrideRef = useRef<((confirmed: boolean) => void) | null>(null);
  const resolveOverride = (confirmed: boolean) => {
    overrideDialog.onFalse();
    resolveOverrideRef.current?.(confirmed);
    resolveOverrideRef.current = null;
  };
  const setHomeworkSubmitMode = (mode: 'draft' | 'publish' | 'schedule') => {
    submitModeRef.current = mode;
  };

  useEffect(() => {
    // A reopened form must never inherit a previous Publish Now selection.
    submitModeRef.current = 'draft';
  }, [editData?.id]);

  const [addHomework] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddHomeworkMutation,
    popupConfig: { error: false },
  });
  const { currentMedium: medium } = useSelector((state: RootState) => state.globalState);

  const [updateHomework] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateHomeworkMutation,
    popupConfig: { error: false },
  });
  const [updateHomeworkStatus] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateHomeworkStatusMutation,
    popupConfig: { error: false },
  });
  const {
    data: homeworkData,
    isLoading: isHomeworkLoading,
    isFetching: isHomeworkFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetHomeworkByIdQuery,
    params: { homeworkId: editData?.id, academicMediumId: medium?.id },
    options: {
      skip: !editData?.id,
    },
  });
  // Get current academic year from global state for date validation and filtering
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  // State to control homework type dialog visibility
  const homeworkTypeDialog = useBoolean();

  const { data: homeworkRubrics, isFetching: isHomeworkRubricFetching } = useGetRubricsQuery(
    {
      homeworkId: editData?.id,
      isTemplate: false,
      status: RubricStatus.Published,
    },
    {
      skip: !editData?.id,
    }
  );
  const { assignedRubricTemplateId, selectedRubricTemplateId, setSelectedRubricTemplateId } =
    useHomeworkRubricTemplateSelection(editData?.id, homeworkRubrics);

  const allClass = useMemo<Standards[]>(
    () =>
      medium?.educationMediumStages?.flatMap((stage: Organization) => stage.standards || []) || [],
    [medium?.educationMediumStages]
  );
  // Composite key for subject dropdown display (handles elective groups: "assignmentId::subjectId")
  const [subjectSelectValue, setSubjectSelectValue] = useState<string>('');

  // Initialize formik form with validation and submission handling
  // Keep fallback schedule dates stable across renders while editing an older homework.
  const homeworkInitialValues = useMemo(
    () => getHomeworkInitialValues(homeworkData?.data, classes),
    [homeworkData?.data, classes]
  );
  const formik = useFormik({
    initialValues: homeworkInitialValues,
    enableReinitialize: true,
    validateOnChange: true,
    validationSchema: homeworkValidationSchema(currentYear),
    onSubmit: async (values) => {
      if (referenceUpload.isBlocked()) return;
      try {
        const activeClassId = values.classId || values.class;

        const selectedType = activeHomeworkTypes.find(
          (t: { id: string; defaultSubmissionType?: number }) => t.id === values.homeworkTypeId
        );
        const submissionChanged =
          selectedType?.defaultSubmissionType !== undefined &&
          selectedType.defaultSubmissionType !== null &&
          selectedType.defaultSubmissionType !== values.submissionType;
        const dueDaysChanged =
          selectedType?.defaultDueDays !== undefined &&
          selectedType.defaultDueDays !== null &&
          values.divisions.some((division) => {
            if (!division.publishDate || !division.dueDate) return false;
            return (
              dayjs(division.dueDate).diff(dayjs(division.publishDate), 'day') !==
              selectedType.defaultDueDays
            );
          });

        if (submissionChanged || dueDaysChanged) {
          const confirmed = await new Promise<boolean>((resolve) => {
            resolveOverrideRef.current = resolve;
            overrideDialog.onTrue();
          });
          if (!confirmed) return;
        }

        if (editData) {
          const updatePayload = {
            id: editData.id,
            body: serializeHomeworkFormData({
              ...values,
              standardId: values.standardId || activeClassId,
              subjectId: values.subjectId || values.subject,
            }),
          };
          await updateHomework(updatePayload).unwrap();
          if (selectedRubricTemplateId && selectedRubricTemplateId !== assignedRubricTemplateId) {
            await createRubricFromTemplate({
              templateId: selectedRubricTemplateId,
              body: {
                standardId:
                  values.classId || values.standardId || values.class || activeClassId || '',
                subjectId: values.subjectId || values.subject,
                homeworkId: editData.id,
                title: `${values.title} Rubric`,
              },
            }).unwrap();
          }
          shikshaMitraToast.success({
            message: `Homework "${values.title}" has been updated successfully.`,
          });
        } else {
          const formData = serializeHomeworkFormData({
            ...values,
            standardId: values.standardId || activeClassId,
            subjectId: values.subjectId || values.subject,
          });

          const response = await addHomework({
            academicMediumId: medium?.id,
            body: formData,
          }).unwrap();
          const createdHomeworkId = response?.data?.id || response?.id;
          if (selectedRubricTemplateId && createdHomeworkId) {
            await createRubricFromTemplate({
              templateId: selectedRubricTemplateId,
              body: {
                standardId:
                  values.classId || values.standardId || values.class || activeClassId || '',
                subjectId: values.subjectId || values.subject,
                homeworkId: createdHomeworkId,
                title: `${values.title} Rubric`,
              },
            }).unwrap();
          }
          if (submitModeRef.current === 'publish' && createdHomeworkId) {
            await updateHomeworkStatus({ homeworkId: createdHomeworkId, status: 1 }).unwrap();
          }
          shikshaMitraToast.success({
            message:
              submitModeRef.current === 'publish'
                ? `Homework "${values.title}" has been published successfully.`
                : submitModeRef.current === 'schedule'
                  ? `Homework "${values.title}" has been scheduled successfully.`
                  : `Homework "${values.title}" has been saved as draft.`,
          });
        }
        onClose(null, true);
      } catch (error) {
        shikshaMitraToast.error({
          message: parseApiProblemDetail(error).detail || 'Failed to save homework.',
        });
      }
    },
  });

  const referenceUpload = useReferenceFileUpload(async (file) => {
    await formik.setFieldValue('attachments', file ? [file] : []);
  }, formik.isSubmitting);

  const submitHomework = async (mode: 'draft' | 'publish' | 'schedule') => {
    if (activeSubmitModeRef.current) return;
    activeSubmitModeRef.current = mode;
    setActiveSubmitMode(mode);
    setHomeworkSubmitMode(mode);
    try {
      await formik.submitForm();
    } finally {
      activeSubmitModeRef.current = null;
      setActiveSubmitMode(null);
    }
  };

  const divisionSelectionError =
    formik.touched.divisions &&
    formik.values.divisions.length === 0 &&
    typeof formik.errors.divisions === 'string'
      ? formik.errors.divisions
      : undefined;

  const { data: rubricTemplates = [], isFetching: isRubricTemplateFetching } = useGetRubricsQuery(
    {
      academicMediumId: medium?.id,
      homeworkTypeId: formik.values.homeworkTypeId || undefined,
      isTemplate: true,
      appliesToWorkType: RubricWorkType.Homework,
      status: RubricStatus.Published,
    },
    {
      skip: !medium?.id,
    }
  );

  const classId = formik.values.classId || formik.values.class;
  const selectedClass = allClass.find((standard) => standard.id === classId);
  const allDivision = selectedClass?.divisions || [];

  // Fetch subjects for the selected class
  const {
    data: subjectOptionsData,
    isLoading: isSubjectOptionsLoading,
    isFetching: isSubjectOptionsFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSubjectAssignmentsQuery,
    params: {
      standardId: formik.values.classId || formik.values.class,
      status: SubjectAssignmentStatus.Published,
    },
    options: {
      skip: !(formik.values.classId || formik.values.class),
    },
  });

  const {
    data: chapterResponse,
    isLoading: isChapterLoading,
    isFetching: isChapterFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetChapterLookupQuery,
    params: {
      standardId: formik.values.classId || formik.values.class,
      subjectId: formik.values.subjectId,
    },
    options: {
      skip: !formik.values.subjectId || !(formik.values.classId || formik.values.class),
    },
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
    data: homeworkTypeData,
    isLoading: isHomeworkTypeLoading,
    isFetching: isHomeworkTypeFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetHomeworkTypesQuery,
    params: { academicMediumId: (medium as Medium)?.id, includeArchived: false },
    options: {
      skip: !(medium as Medium)?.id,
      refetchOnMountOrArgChange: 60,
    },
  });

  const activeHomeworkTypes = useMemo(() => {
    const list = (homeworkTypeData?.data || []).filter((t: { status: number }) => t.status === 0);
    if (editData?.homeworkTypeId) {
      const editType = (homeworkTypeData?.data || []).find(
        (t: { id: string }) => t.id === editData.homeworkTypeId
      );
      if (editType && editType.status === 1) {
        list.push(editType);
      }
    }
    return list;
  }, [homeworkTypeData?.data, editData?.homeworkTypeId]);

  const isLoadingData = isHomeworkLoading || isHomeworkFetching;
  const firstPublishDate = formik.values.divisions?.[0]?.publishDate;
  const shouldSchedule = !!firstPublishDate && dayjs(firstPublishDate).isAfter(dayjs());
  return {
    editData,
    onClose,
    previewDoc,
    setPreviewDoc,
    previewFileState,
    setPreviewFileState,
    submitModeRef,
    activeSubmitMode,
    overrideDialog,
    resolveOverride,
    medium,
    currentYear,
    homeworkTypeDialog,
    isHomeworkRubricFetching,
    selectedRubricTemplateId,
    setSelectedRubricTemplateId,
    allClass,
    subjectSelectValue,
    setSubjectSelectValue,
    formik,
    referenceUpload,
    submitHomework,
    divisionSelectionError,
    rubricTemplates,
    isRubricTemplateFetching,
    selectedClass,
    allDivision,
    subjectOptionsData,
    isSubjectOptionsLoading,
    isSubjectOptionsFetching,
    chapterResponse,
    isChapterLoading,
    isChapterFetching,
    isHomeworkTypeLoading,
    isHomeworkTypeFetching,
    activeHomeworkTypes,
    isLoadingData,
    shouldSchedule,
  };
}

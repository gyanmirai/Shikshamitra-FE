import type { RootState } from 'src/redux/store';

import { useFormik } from 'formik';
import { useSelector } from 'react-redux';
import { useBoolean } from 'src/hooks/use-boolean';
import { shikshaMitraToast } from 'src/components/toast';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { dateFormat, dateConvertor } from 'src/utils/dateConvertor';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { isSessionRecoveryInProgress } from 'src/redux/auth/session-recovery';
import {
  useAddChapterWithAttachmentsMutation,
  useUpdateChapterWithAttachmentsMutation,
} from 'src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/Chapter-management-api';

import { getChapterInitialValues } from './initialValues';
import { getChapterNumberApiError } from './chapterNumber';
import { getChapterValidationSchema } from './validationSchema';
import { useChapterSessionDraft } from './useChapterSessionDraft';
import { buildChapterMultipartPayload } from './chapterMultipartPayload';
import { clearChapterDraft, persistChapterDraft, restoreChapterDraft } from './chapterDraft';

import type { IChapterFormValues, IAddNewChapterProps } from './type';

export function useChapterForm({
  onClose,
  initialValues = null,
  className,
  subject,
  classId,
  subjectId,
  existingChapters = [],
  draft,
  draftScope,
  draftContext,
  onDirtyChange,
}: IAddNewChapterProps) {
  // State for managing uploaded documents and their metadata
  // const [documents, setDocuments] = useState<IDocument[]>(initialValues?.documents || []);
  // State for tracking files that have been uploaded but not yet processed
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const user = useSelector((state: RootState) => state.auth.user);
  const draftOwner = user?.tenantid && user?.sub ? `${user.tenantid}:${user.sub}` : undefined;
  const draftKey =
    draftOwner && currentYear?.id && classId && subjectId && initialValues?.id
      ? JSON.stringify([currentYear.id, classId, subjectId, initialValues.id])
      : undefined;
  const chapterVersion = initialValues?.lastModificationTime ?? initialValues?.creationTime;

  const [previewFile, setPreviewFile] = useState<File | string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<string | null>(null);
  const [isDoneSaving, setIsDoneSaving] = useState(false);
  const previewDialog = useBoolean();
  const additionalFieldsDrawer = useBoolean(false);
  const [addChapter, { isLoading: isAddLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddChapterWithAttachmentsMutation,
    popupConfig: { error: false },
  });
  const [updateChapter, { isLoading: isUpdateLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateChapterWithAttachmentsMutation,
    popupConfig: { error: false },
  });
  const numberOrNull = (value: number | string) => (value === '' ? null : Number(value));
  const numberOrZero = (value: number | string) => (value === '' ? 0 : Number(value));

  const buildPlanningPayload = (values: IChapterFormValues) => ({
    unitName: values.unitName,
    termName: values.termName,
    topic: values.topic,
    estimatedTeachingDays: numberOrNull(values.estimatedTeachingDays),
    estimatedPeriods: numberOrNull(values.estimatedPeriods),
    revisionDays: numberOrNull(values.revisionDays),
    bufferDays: numberOrNull(values.bufferDays),
    difficultyLevel: values.difficultyLevel,
    bloomLevel: values.bloomLevel,
    tags: values.tags,
    learningOutcomes: values.learningOutcomes,
    skillsCovered: values.skillsCovered,
    prerequisites: values.prerequisites,
    teachingMethods: values.teachingMethods,
    classActivities: values.classActivities,
    completionCriteria: values.completionCriteria,
    teacherNotes: values.teacherNotes,
    studentSummary: values.studentSummary,
    parentSummary: values.parentSummary,
    referenceLinks: values.referenceLinks,
    worksheets: values.worksheets,
    audioVideoMaterials: values.audioVideoMaterials,
    boardDocuments: values.boardDocuments,
    assessmentMethod: values.assessmentMethod,
    questionTypes: values.questionTypes,
    marksWeightage: numberOrNull(values.marksWeightage),
    bloomCoverage: values.bloomCoverage,
    difficultyDistribution: values.difficultyDistribution,
    visibility: values.visibility,
    publishStatus: values.publishStatus,
    reviewStatus: values.reviewStatus,
    notifyOnPublish: values.notifyOnPublish,
    coverageStatus: values.coverageStatus,
    lessonPlanStatus: values.lessonPlanStatus,
    homeworkStatus: values.homeworkStatus,
    assessmentStatus: values.assessmentStatus,
    resourceStatus: values.resourceStatus,
    questionCount: numberOrZero(values.questionCount),
    healthScore: numberOrZero(values.healthScore),
    isAiGenerated: values.isAiGenerated,
    copiedFromPreviousYear: values.copiedFromPreviousYear,
    templateSource: values.templateSource,
    dependencyChapterIds: values.dependencyChapterIds,
    versionLabel: values.versionLabel,
  });

  const getFileNameFromUrl = (file: string | File): string => {
    if (!file) return '';
    if (typeof file !== 'string') return file.name;
    const normalized = file.split('?')[0];
    const segments = normalized.split('/').filter(Boolean);
    let rawName = decodeURIComponent(segments[segments.length - 1] || '');

    if (rawName.length > 37 && rawName[36] === '_') {
      const maybeUuid = rawName.substring(0, 36);
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (uuidRegex.test(maybeUuid)) {
        rawName = rawName.substring(37);
      }
    }

    return rawName;
  };

  const baseline = useMemo(() => getChapterInitialValues(initialValues), [initialValues]);
  const [missingFiles, setMissingFiles] = useState(draft?.missingFiles || []);
  const formik = useFormik<IChapterFormValues>({
    initialValues: baseline,
    enableReinitialize: true,
    validationSchema: getChapterValidationSchema(
      currentYear,
      existingChapters,
      initialValues?.id,
      initialValues ? baseline : undefined
    ),
    onSubmit: async (values, helpers) => {
      try {
        if (missingFiles.length > 0) {
          shikshaMitraToast.error({
            message:
              'Attach the missing files again or continue without these files before saving.',
          });
          return;
        }
        if (!classId || !subjectId) {
          shikshaMitraToast.error({
            message: 'Class and Subject must be selected before saving a chapter.',
          });
          return;
        }

        if (draftScope && draftContext)
          persistChapterDraft(draftScope, draftContext, baseline, values, missingFiles);
        // Shared formatted dates
        const formattedStartDate = dateConvertor(
          values?.startDate?.format(dateFormat) || '',
          false
        );
        const formattedEndDate = dateConvertor(values?.endDate?.format(dateFormat) || '', false);
        const planningPayload = buildPlanningPayload(values);

        if (initialValues) {
          const updatePayload = {
            assignedSubjectId: subjectId,
            chapterNo: Number(values.chapterNo),
            chapterName: values.chapterName.trim(),
            startDate: formattedStartDate,
            endDate: formattedEndDate,
            description: values.description,
            ...planningPayload,
          };

          await updateChapter({
            id: initialValues.id,
            body: buildChapterMultipartPayload(updatePayload, values.documents),
          }).unwrap();

          shikshaMitraToast.success({
            message: `Chapter ${values.chapterNo} updated successfully`,
          });
        } else {
          const postPayload = {
            chapterNo: Number(values.chapterNo),
            chapterName: values.chapterName.trim(),
            startDate: formattedStartDate,
            endDate: formattedEndDate,
            description: values.description,
            ...planningPayload,
          };

          await addChapter({
            standardId: classId,
            subjectId,
            body: buildChapterMultipartPayload(postPayload, values.documents),
          }).unwrap();

          shikshaMitraToast.success({
            message: `Chapter ${values.chapterNo} added successfully`,
          });
        }
        if (draftScope) clearChapterDraft(draftScope);
        onClose(null, true);
      } catch (error: unknown) {
        if (isSessionRecoveryInProgress()) return;
        const chapterNumberError = getChapterNumberApiError(error);
        if (chapterNumberError) {
          helpers.setFieldTouched('chapterNo', true, false);
          helpers.setFieldError('chapterNo', chapterNumberError);
          return;
        }

        const problem = parseApiProblemDetail(error);
        if (problem.errorCode !== 'SESSION_EXPIRED') {
          shikshaMitraToast.error({ message: problem.detail });
        }
      }
    },
  });

  const { setValues } = formik;
  const appliedDraft = useRef(false);
  const [draftReady, setDraftReady] = useState(!draft);
  useEffect(() => {
    if (draft && !appliedDraft.current) {
      appliedDraft.current = true;
      setValues(restoreChapterDraft(baseline, draft), false);
      setDraftReady(true);
    }
  }, [baseline, draft, setValues]);
  const reconcileRecoveredFiles = useCallback((values: IChapterFormValues) => {
    const recoveredFiles = (values.documents || []).filter(
      (document): document is File => document instanceof File
    );
    setMissingFiles((names) =>
      names.filter((name) => !recoveredFiles.some((file) => file.name === name))
    );
  }, []);
  useChapterSessionDraft(formik, draftOwner, draftKey, chapterVersion, reconcileRecoveredFiles);
  const dirty = formik.dirty || missingFiles.length > 0;
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(
    () => () => {
      onDirtyChange?.(false);
    },
    [onDirtyChange]
  );
  useEffect(() => {
    if (draftReady && draftScope && draftContext) {
      persistChapterDraft(draftScope, draftContext, baseline, formik.values, missingFiles);
    }
  }, [draftReady, draftScope, draftContext, baseline, formik.values, missingFiles]);

  const handleDropzoneChange = (
    droppedFiles: (File | string | { url?: string; filePath?: string })[]
  ) => {
    const newFiles = droppedFiles.filter((f): f is File => f instanceof File);
    const existingFiles = droppedFiles
      .filter((f) => !(f instanceof File))
      .map((f) => (typeof f === 'string' ? f : f instanceof File ? '' : f.url || f.filePath || ''))
      .filter(Boolean);

    setMissingFiles((names) =>
      names.filter((name) => !newFiles.some((file) => file.name === name))
    );
    formik.setFieldValue('documents', [...existingFiles, ...newFiles]);
    formik.setFieldTouched('documents', true, false);
  };

  const additionalFieldsCount = (() => {
    if (!formik.values) return 0;
    const keys: (keyof IChapterFormValues)[] = [
      'unitName',
      'termName',
      'topic',
      'tags',
      'estimatedTeachingDays',
      'estimatedPeriods',
      'revisionDays',
      'bufferDays',
      'learningOutcomes',
      'skillsCovered',
      'prerequisites',
      'teachingMethods',
      'classActivities',
      'completionCriteria',
      'description',
      'teacherNotes',
      'studentSummary',
      'parentSummary',
      'referenceLinks',
      'worksheets',
      'audioVideoMaterials',
      'boardDocuments',
      'assessmentMethod',
      'questionTypes',
    ];
    return keys.filter((key) => {
      const val = formik.values[key];
      return val !== null && val !== undefined && val !== '' && val !== 0;
    }).length;
  })();
  return {
    onClose,
    initialValues,
    className,
    subject,
    draft,
    currentYear,
    previewFile,
    setPreviewFile,
    previewDoc,
    setPreviewDoc,
    isDoneSaving,
    setIsDoneSaving,
    previewDialog,
    additionalFieldsDrawer,
    isAddLoading,
    isUpdateLoading,
    getFileNameFromUrl,
    missingFiles,
    setMissingFiles,
    formik,
    handleDropzoneChange,
    additionalFieldsCount,
  };
}

import type { RootState } from 'src/redux/store';
import type { Standards } from 'src/types/school';

import { useFormik } from 'formik';
import { useDispatch, useSelector } from 'react-redux';
import { useRef, useMemo, useState, useEffect } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useGetQuestionsQuery } from 'src/redux/academicAPI/ExaminationApi/QuestionBankApi/question-bank-api';
import { useGetQuestionPaperExamLookupQuery } from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/schedule-examApi';
import { useGetSubjectAssignmentsQuery } from 'src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/subject-assignment-api';
import { useGetChaptersByStandardQuery } from 'src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/Chapter-management-api';
import {
  useGetBlueprintQuery,
  useGetPaperPreviewQuery,
  useSaveBlueprintMutation,
  useGetQuestionPaperByIdQuery,
  useAddQuestionToPaperMutation,
  useCreateQuestionPaperMutation,
  useUpdateQuestionPaperMutation,
  useSubmitQuestionPaperMutation,
  useRejectQuestionPaperMutation,
  useApproveQuestionPaperMutation,
  usePublishQuestionPaperMutation,
  useRemoveQuestionFromPaperMutation,
} from 'src/redux/academicAPI/ExaminationApi/QuestionPaperApi/question-paper-api';

import { buildCheckResults } from './steps/StepCheckValidate';
import { PaperDetailsFormValues } from './steps/StepPaperDetails';
import {
  WIZARD_STEPS,
  READONLY_STATUSES,
  DEFAULT_BLOOM_DIST,
  DEFAULT_DIFFICULTY_DIST,
} from '../constants';
import {
  toSectionKey,
  getPaperSections,
  buildSubjectOptions,
  getQuestionSectionId,
  initialDetailsValues,
  paperValidationSchema,
  DEFAULT_LIBRARY_FILTERS,
  type CreatePaperWizardProps,
} from './paper-wizard-model';

import type { BloomRule, AISuggestion ,
  QuestionItem,
  DifficultyRule,
  SectionPattern,
  PaperRulesState,
  ValidationIssue,
  QuestionLibraryFilters,
} from '../types';

export function usePaperDraft({
  open,
  mode,
  paper,
  onClose,
  initialStep = 0,
  onPaperCreated,
}: CreatePaperWizardProps) {
  const dispatch = useDispatch();
  const { currentYear, currentMedium: medium } = useSelector(
    (state: RootState) => state.globalState
  );
  const academicYearId = currentYear?.id;
  const academicYearLabel =
    currentYear?.name || currentYear?.academicYearName || 'Current Academic Year';

  const [activeStep, setActiveStep] = useState(initialStep);
  const [maxReachedStep, setMaxReachedStep] = useState(initialStep);
  const [lastSavedLabel, setLastSavedLabel] = useState<string | null>(null);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [isSavingAndExiting, setIsSavingAndExiting] = useState(false);
  const [paperTitleValidationAttempted, setPaperTitleValidationAttempted] = useState(false);

  // ── Formik for Step 1 ────────────────────────────────────────────────
  const formik = useFormik<PaperDetailsFormValues>({
    initialValues: initialDetailsValues(academicYearId),
    validationSchema: paperValidationSchema,
    onSubmit: () => {},
  });

  // Prefill from existing paper (edit / review / duplicate)
  useEffect(() => {
    if (!open) return;
    setPaperTitleValidationAttempted(false);
    if (paper) {
      formik.resetForm({
        values: {
          academicYearId: paper.academicYearId || academicYearId || '',
          paperTitle: mode === 'create' ? `${paper.paperTitle} (Copy)` : paper.paperTitle,
          standardId: paper.standardId,
          subjectId: paper.subjectId,
          examId: paper.examId || '',
          totalMarks: paper.totalMarks,
          durationMinutes: paper.durationMinutes,
          creationMode: paper.creationMode,
          generalInstructions: paper.generalInstructions || '',
        },
      });
    } else {
      formik.resetForm({ values: initialDetailsValues(academicYearId) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, paper?.id, mode]);

  // ── Blueprint state (Step 2) ─────────────────────────────────────────
  const [blueprintRules, setBlueprintRules] = useState<
    Record<string, { marks: number; count: number }>
  >({});
  const [difficultyDist, setDifficultyDist] =
    useState<Record<number, number>>(DEFAULT_DIFFICULTY_DIST);
  const [bloomDist, setBloomDist] = useState<Record<number, number>>(DEFAULT_BLOOM_DIST);
  const [paperRules, setPaperRules] = useState<PaperRulesState>({
    internalChoice: true,
    negativeMarking: false,
    randomizeQuestions: false,
    autoNumbering: true,
    preventDuplicates: true,
    enforceSectionOrder: true,
  });

  // ── Paper pattern sections (Step 2/3) ────────────────────────────────
  const [sections, setSections] = useState<SectionPattern[]>([]);
  const [questionLibraryFilters, setQuestionLibraryFilters] =
    useState<QuestionLibraryFilters>(DEFAULT_LIBRARY_FILTERS);

  const selectedPaperId = mode === 'create' ? null : paper?.id || null;
  const isReadOnly =
    mode !== 'create' && Boolean(paper && READONLY_STATUSES.includes(paper.status));
  const isReviewMode = mode === 'review' || (mode !== 'create' && paper?.status === 3);

  const { data: paperDetails, refetch: refetchPaperDetails } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetQuestionPaperByIdQuery,
    params: { id: selectedPaperId },
    options: { skip: !selectedPaperId || !open },
    popupConfig: { error: false },
  });

  // Reset step position and pattern state on each fresh open of the wizard.
  // A create → edit transition after the first save must NOT reset the step.
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      const startStep = mode === 'create' ? 0 : Math.min(initialStep, mode === 'edit' ? 1 : 0);
      setActiveStep(startStep);
      setMaxReachedStep(startStep);
      setQuestionLibraryFilters(DEFAULT_LIBRARY_FILTERS);
      if (mode === 'create' && !paper) {
        setSections([]);
        setBlueprintRules({});
        setDifficultyDist(DEFAULT_DIFFICULTY_DIST);
        setBloomDist(DEFAULT_BLOOM_DIST);
      }
    }
    wasOpenRef.current = open;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // ── Server data ──────────────────────────────────────────────────────
  const { data: blueprint } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetBlueprintQuery,
    params: { paperId: selectedPaperId },
    options: { skip: !selectedPaperId || !open },
  });

  useEffect(() => {
    if (blueprint?.chapterRules) {
      const rules: Record<string, { marks: number; count: number }> = {};
      blueprint.chapterRules.forEach(
        (rule: { chapterId: string; marks: number; numberOfQuestions?: number }) => {
          rules[rule.chapterId] = { marks: rule.marks, count: rule.numberOfQuestions || 0 };
        }
      );
      setBlueprintRules(rules);
    }
    if (blueprint?.difficultyRules?.length) {
      const dist: Record<number, number> = { ...DEFAULT_DIFFICULTY_DIST };
      blueprint.difficultyRules.forEach((r: DifficultyRule) => {
        dist[r.difficultyLevel] = r.percentage;
      });
      setDifficultyDist(dist);
    }
    if (blueprint?.bloomRules?.length) {
      const dist: Record<number, number> = { ...DEFAULT_BLOOM_DIST };
      blueprint.bloomRules.forEach((r: BloomRule) => {
        dist[r.bloomLevel] = r.percentage;
      });
      setBloomDist(dist);
    }
  }, [blueprint]);

  // Populate sections from the paper when it loads
  useEffect(() => {
    if (!open || mode === 'create') return;
    // Table rows are summaries and can omit questions. Hydrate editing state only
    // from the detailed paper endpoint so saved questions are not overwritten.
    const persistedPaper = paperDetails?.data || paperDetails;
    if (!persistedPaper) return;
    const persistedSections = getPaperSections(persistedPaper);
    const persistedQuestions: QuestionItem[] =
      persistedPaper?.questions || persistedPaper?.data?.questions || [];
    if (persistedSections.length) {
      const questionsBySection = new Map<string, QuestionItem[]>();
      persistedQuestions.forEach((q, i: number) => {
        const key = toSectionKey(getQuestionSectionId(q)) || '__default__';
        const mapped: QuestionItem = {
          id: q.id || `pq-${i}`,
          questionNumber: q.questionNumber || i + 1,
          questionText: q.questionText || 'Question Item',
          marks: q.marks || 1,
          chapterId: q.chapterId,
          chapterName: q.chapterName || 'General',
          difficultyLevel: q.difficultyLevel || 2,
          bloomLevel: q.bloomLevel || 2,
          questionType: q.questionType || 1,
          learningOutcome: q.learningOutcome,
          isLocked: false,
          questionBankItemId: q.questionBankItemId,
        };
        const list = questionsBySection.get(key) || [];
        list.push(mapped);
        questionsBySection.set(key, list);
      });

      setSections((currentSections) =>
        persistedSections.map((sec, idx: number) => {
          const previous = currentSections.find((section) => section.id === sec.id);
          const sectionKey = toSectionKey(sec.id);
          const sectionQuestions =
            (sectionKey ? questionsBySection.get(sectionKey) : undefined) ||
            (idx === 0 ? questionsBySection.get('__default__') || [] : []);
          return {
            id: sec.id || `sec-${idx + 1}`,
            sectionName: sec.sectionName || `Section ${String.fromCharCode(65 + idx)}`,
            instructions: sec.instructions || '',
            marks: sec.marks || 0,
            sortOrder: sec.sortOrder || idx + 1,
            questions: sectionQuestions,
            questionType:
              sec.questionType ?? previous?.questionType ?? sectionQuestions[0]?.questionType,
            questionCount: sec.questionCount ?? previous?.questionCount ?? sectionQuestions.length,
            marksPerQuestion:
              sec.marksPerQuestion ?? previous?.marksPerQuestion ?? sectionQuestions[0]?.marks,
          };
        })
      );
    } else if (persistedQuestions.length) {
      setSections([
        {
          id: 'sec-1',
          sectionName: 'Section A',
          instructions: persistedPaper.generalInstructions || '',
          marks: persistedPaper.totalMarks,
          sortOrder: 1,
          questions: persistedQuestions.map((q, i: number) => ({
            id: q.id || `pq-${i}`,
            questionNumber: q.questionNumber || i + 1,
            questionText: q.questionText || 'Question Item',
            marks: q.marks || 1,
            chapterId: q.chapterId,
            chapterName: q.chapterName || 'General',
            difficultyLevel: q.difficultyLevel || 2,
            bloomLevel: q.bloomLevel || 2,
            questionType: q.questionType || 1,
            isLocked: false,
            questionBankItemId: q.questionBankItemId,
          })),
        },
      ]);
    }
  }, [open, paper, paperDetails, mode]);

  // Classes, subjects, chapters, exams
  const allClass = useMemo<Standards[]>(
    () =>
      medium?.educationMediumStages?.flatMap(
        (s: { standards: Standards[] }) => s.standards || []
      ) || [],
    [medium]
  );
  const classOptions = useMemo(
    () => allClass.map((c) => ({ value: c.id, label: c.name })),
    [allClass]
  );

  const {
    data: formSubjectData,
    isLoading: isSubjectLoading,
    isFetching: isSubjectFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSubjectAssignmentsQuery,
    params: { standardId: formik.values.standardId },
    options: { skip: !formik.values.standardId || !open },
  });
  const subjectOptions = useMemo(() => buildSubjectOptions(formSubjectData), [formSubjectData]);

  const chaptersParams =
    mode === 'create'
      ? { standardId: formik.values.standardId, subjectId: formik.values.subjectId }
      : { standardId: paper?.standardId, subjectId: paper?.subjectId };
  const { data: chaptersData } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetChaptersByStandardQuery,
    params: chaptersParams,
    options: { skip: !chaptersParams.standardId || !chaptersParams.subjectId || !open },
  });
  const chapters = useMemo(() => chaptersData || [], [chaptersData]);

  const examLookupParams = useMemo(
    () => ({
      academicYearId,
      standardId: formik.values.standardId,
      subjectId: formik.values.subjectId,
    }),
    [academicYearId, formik.values.standardId, formik.values.subjectId]
  );
  const {
    data: examLookupData,
    isLoading: isExamLoading,
    isFetching: isExamFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetQuestionPaperExamLookupQuery,
    params: examLookupParams,
    options: {
      skip: !academicYearId || !formik.values.standardId || !formik.values.subjectId || !open,
    },
  });
  const examOptions = useMemo(() => {
    const raw: { id: string; examId?: string; examName?: string; title?: string; name?: string }[] =
      examLookupData?.items ||
      examLookupData?.data ||
      (Array.isArray(examLookupData) ? examLookupData : []);
    return raw
      .map((e) => ({
        value: e.id || e.examId,
        label: e.examName || e.title || e.name || 'Exam',
      }))
      .filter((o): o is { value: string; label: string } => !!o.value);
  }, [examLookupData]);

  // Question bank (only when wizard is on the builder step and paper context exists)
  const bankStandardId = mode === 'create' ? formik.values.standardId : paper?.standardId;
  const bankSubjectId = mode === 'create' ? formik.values.subjectId : paper?.subjectId;
  const bankQueryParams = useMemo(
    () => ({
      academicYearId,
      standardId: bankStandardId,
      subjectId: bankSubjectId,
      status: 3,
      pageSize: 100,
      ...(questionLibraryFilters.chapterId ? { chapterId: questionLibraryFilters.chapterId } : {}),
      ...(questionLibraryFilters.difficultyLevel
        ? { difficultyLevel: questionLibraryFilters.difficultyLevel }
        : {}),
      ...(questionLibraryFilters.bloomLevel
        ? { bloomLevel: questionLibraryFilters.bloomLevel }
        : {}),
      ...(questionLibraryFilters.keyword.trim()
        ? { keyword: questionLibraryFilters.keyword.trim() }
        : {}),
    }),
    [academicYearId, bankStandardId, bankSubjectId, questionLibraryFilters]
  );
  const {
    data: bankQuestionsData,
    isLoading: bankLoading,
    isFetching: bankFetching,
    isError: bankError,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetQuestionsQuery,
    params: bankQueryParams,
    options: { skip: !bankStandardId || !bankSubjectId || !open },
    popupConfig: { error: false },
  });
  const bankQuestions: QuestionItem[] = useMemo(
    () =>
      (bankQuestionsData?.items || []).map((q: QuestionItem) => ({
        id: q.id,
        questionText: q.questionText,
        marks: q.marks || 1,
        chapterId: q.chapterId,
        chapterName: q.chapterName || 'Chapter Item',
        difficultyLevel: q.difficultyLevel || 2,
        bloomLevel: q.bloomLevel || 2,
        questionType: q.questionType || 1,
        learningOutcome: q.learningOutcome,
        questionBankItemId: q.id,
      })),
    [bankQuestionsData]
  );

  // Preview (Step 5)
  const { data: preview, isLoading: previewLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetPaperPreviewQuery,
    params: { paperId: selectedPaperId },
    options: { skip: !selectedPaperId || !open || activeStep !== 4 },
  });

  // ── Mutations ────────────────────────────────────────────────────────
  const [createPaper, createState] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useCreateQuestionPaperMutation,
    popupConfig: { error: false },
  });
  const [updatePaper, updateState] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUpdateQuestionPaperMutation,
    popupConfig: { error: false },
  });
  const [saveBlueprint, blueprintState] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSaveBlueprintMutation,
    popupConfig: { error: false },
  });
  const [addQuestionToPaper, addQuestionState] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useAddQuestionToPaperMutation,
  });
  const [removeQuestionFromPaper] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useRemoveQuestionFromPaperMutation,
  });
  const [submitPaper, submitState] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSubmitQuestionPaperMutation,
  });
  const [approvePaper, approveState] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useApproveQuestionPaperMutation,
  });
  const [rejectPaper, rejectState] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useRejectQuestionPaperMutation,
  });
  const [publishPaper, publishState] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePublishQuestionPaperMutation,
  });

  const markSaved = () => setLastSavedLabel('just now');

  // ── Derived validation ───────────────────────────────────────────────
  const totalMarks = isReadOnly
    ? paper?.totalMarks || Number(formik.values.totalMarks) || 0
    : Number(formik.values.totalMarks) || paper?.totalMarks || 0;
  const durationMinutes = isReadOnly
    ? paper?.durationMinutes || Number(formik.values.durationMinutes) || 0
    : Number(formik.values.durationMinutes) || paper?.durationMinutes || 0;

  const chapterMarksSum = Object.values(blueprintRules).reduce((sum, r) => sum + (r.marks || 0), 0);
  const difficultySum = Object.values(difficultyDist).reduce((s, v) => s + v, 0);
  const bloomSum = Object.values(bloomDist).reduce((s, v) => s + v, 0);

  const validationIssues: ValidationIssue[] = useMemo(() => {
    const issues: ValidationIssue[] = [];
    if (Object.keys(blueprintRules).length === 0) return issues;

    if (Math.abs(chapterMarksSum - totalMarks) >= 0.01) {
      issues.push({
        id: 'v-1',
        type: 'error',
        title: 'Chapter Marks Mismatch',
        description: `Chapter marks total (${chapterMarksSum}) must equal paper total (${totalMarks}M).`,
        sectionTarget: 'chapters',
      });
    }
    if (Math.abs(difficultySum - 100) >= 0.01) {
      issues.push({
        id: 'v-2',
        type: 'error',
        title: 'Difficulty Percentage Imbalance',
        description: `Difficulty distribution totals ${difficultySum}%. Must equal 100%.`,
        sectionTarget: 'difficulty',
      });
    }
    if (Math.abs(bloomSum - 100) >= 0.01) {
      issues.push({
        id: 'v-3',
        type: 'error',
        title: 'Bloom Taxonomy Imbalance',
        description: `Bloom cognitive depth totals ${bloomSum}%. Must equal 100%.`,
        sectionTarget: 'bloom',
      });
    }
    return issues;
  }, [blueprintRules, chapterMarksSum, difficultySum, bloomSum, totalMarks]);

  const checkResults = useMemo(
    () =>
      buildCheckResults({
        sections,
        totalMarks,
        durationMinutes,
        blueprintRules,
        difficultyDist,
        bloomDist,
      }),
    [sections, totalMarks, durationMinutes, blueprintRules, difficultyDist, bloomDist]
  );
  const blockingCount = checkResults.reduce(
    (n, cat) => n + cat.items.filter((i) => i.severity === 'error').length,
    0
  );
  const warningCount = checkResults.reduce(
    (n, cat) => n + cat.items.filter((i) => i.severity === 'warning').length,
    0
  );

  // AI suggestions derived from gaps (spec §21, §45 — recommendations only)
  const aiSuggestions: AISuggestion[] = useMemo(() => {
    const suggestions: AISuggestion[] = [];
    const chapterAgg = new Map<string, { name: string; marks: number }>();
    sections.forEach((sec) =>
      (sec.questions || []).forEach((q) => {
        const key = q.chapterId || 'general';
        const entry = chapterAgg.get(key) || { name: q.chapterName || 'General', marks: 0 };
        entry.marks += q.marks || 0;
        chapterAgg.set(key, entry);
      })
    );
    Object.entries(blueprintRules).forEach(([chapterId, rule]) => {
      const current = chapterAgg.get(chapterId)?.marks || 0;
      if (rule.marks > current + 0.01) {
        const chapter = chapters.find(
          (c: { id: string; chapterName: string }) => c.id === chapterId
        );
        suggestions.push({
          id: `ai-ch-${chapterId}`,
          type: 'gap',
          title: `${chapter?.chapterName || 'Chapter'} coverage is below target`,
          description: `Target ${rule.marks} marks, currently ${current}. Recommended: add questions from this chapter.`,
          actionText: 'View Suggested Questions',
          payload: { chapterId },
        });
      }
    });
    return suggestions;
  }, [sections, blueprintRules, chapters]);

  // ── Step navigation ──────────────────────────────────────────────────
  const goToStep = (step: number) => {
    const clamped = Math.max(0, Math.min(WIZARD_STEPS.length - 1, step));
    setActiveStep(clamped);
    setMaxReachedStep((prev) => Math.max(prev, clamped));
  };

  const handleBack = () => goToStep(Math.max(0, activeStep - 1));
  return {
    open,
    mode,
    paper,
    onClose,
    onPaperCreated,
    dispatch,
    academicYearLabel,
    activeStep,
    maxReachedStep,
    lastSavedLabel,
    setLastSavedLabel,
    aiDrawerOpen,
    setAiDrawerOpen,
    isSavingAndExiting,
    setIsSavingAndExiting,
    paperTitleValidationAttempted,
    setPaperTitleValidationAttempted,
    formik,
    blueprintRules,
    setBlueprintRules,
    difficultyDist,
    setDifficultyDist,
    bloomDist,
    setBloomDist,
    paperRules,
    setPaperRules,
    sections,
    setSections,
    questionLibraryFilters,
    setQuestionLibraryFilters,
    selectedPaperId,
    isReadOnly,
    isReviewMode,
    refetchPaperDetails,
    classOptions,
    isSubjectLoading,
    isSubjectFetching,
    subjectOptions,
    chapters,
    isExamLoading,
    isExamFetching,
    examOptions,
    bankQuestionsData,
    bankLoading,
    bankFetching,
    bankError,
    bankQuestions,
    preview,
    previewLoading,
    createPaper,
    createState,
    updatePaper,
    updateState,
    saveBlueprint,
    blueprintState,
    addQuestionToPaper,
    addQuestionState,
    removeQuestionFromPaper,
    submitPaper,
    submitState,
    approvePaper,
    approveState,
    rejectPaper,
    rejectState,
    publishPaper,
    publishState,
    markSaved,
    totalMarks,
    validationIssues,
    checkResults,
    blockingCount,
    warningCount,
    aiSuggestions,
    goToStep,
    handleBack,
  };
}

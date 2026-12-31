import { shikshaMitraToast } from 'src/components/toast';
import { academicErrorText } from 'src/utils/academic-error';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';

import { usePaperDraft } from './usePaperDraft';
import { BLOOM_OPTIONS, DIFFICULTY_OPTIONS } from '../constants';
import {
  getPaperSections,
  toSectionsPayload,
  getApiErrorMessage,
  type CreatePaperWizardProps,
} from './paper-wizard-model';

import type { QuestionItem, SectionPattern, QuestionPaperMetadata } from '../types';

export function usePaperCommands(props: CreatePaperWizardProps) {
  const paperDraft = usePaperDraft(props);

  const handleStep0Continue = async (exitAfterSave = false): Promise<boolean> => {
    paperDraft.setLastSavedLabel(null);
    paperDraft.setPaperTitleValidationAttempted(true);
    const errors = await paperDraft.formik.validateForm();
    if (Object.keys(errors).length > 0) {
      paperDraft.formik.setTouched(
        Object.keys(errors).reduce((acc, key) => ({ ...acc, [key]: true }), {}),
        true
      );
      return false;
    }

    if (paperDraft.mode === 'create') {
      try {
        const created = await paperDraft
          .createPaper({
            ...paperDraft.formik.values,
            status: 1,
            examId: paperDraft.formik.values.examId || null,
            examScheduleId: null,
            totalMarks: Number(paperDraft.formik.values.totalMarks),
            durationMinutes: Number(paperDraft.formik.values.durationMinutes),
            sections: [
              {
                sectionName: 'Section A',
                instructions: '',
                marks: Number(paperDraft.formik.values.totalMarks),
                sortOrder: 1,
                questionType: 1,
                questionCount: 5,
                marksPerQuestion: Math.max(1, Number(paperDraft.formik.values.totalMarks) / 5),
              },
            ],
          })
          .unwrap();
        paperDraft.markSaved();
        shikshaMitraToast.success({ message: 'Paper created. Continue with the paper pattern.' });
        // Keep the initial pattern metadata available even when the create response
        // does not echo section-level planning fields.
        const createdSection = created?.sections?.[0];
        paperDraft.setSections([
          {
            id: createdSection?.id || 'sec-1',
            sectionName: createdSection?.sectionName || 'Section A',
            instructions: createdSection?.instructions || '',
            marks: createdSection?.marks ?? Number(paperDraft.formik.values.totalMarks),
            sortOrder: createdSection?.sortOrder || 1,
            questionType: createdSection?.questionType ?? 1,
            questionCount: createdSection?.questionCount ?? 5,
            marksPerQuestion:
              createdSection?.marksPerQuestion ??
              Math.max(1, Number(paperDraft.formik.values.totalMarks) / 5),
            questions: [],
          },
        ]);
        // Switch the wizard into edit mode so later steps sync with the server.
        if (created?.id) {
          paperDraft.onPaperCreated?.(created as QuestionPaperMetadata);
        }
        if (exitAfterSave) {
          paperDraft.onClose();
        } else {
          paperDraft.goToStep(1);
        }
      } catch (err: unknown) {
        shikshaMitraToast.error({
          message: academicErrorText(err, 'data', 'detail') || 'Failed to create paper.',
        });
        return false;
      }
      return true;
    }

    // Edit mode — persist details changes
    if (paperDraft.paper && paperDraft.selectedPaperId) {
      try {
        const sectionsToPreserve =
          paperDraft.sections.length > 0
            ? paperDraft.sections
            : (getPaperSections(paperDraft.paper) as SectionPattern[]);
        await paperDraft
          .updatePaper({
            id: paperDraft.selectedPaperId,
            body: {
              ...paperDraft.formik.values,
              examId: paperDraft.formik.values.examId || null,
              totalMarks: Number(paperDraft.formik.values.totalMarks),
              durationMinutes: Number(paperDraft.formik.values.durationMinutes),
              ...(sectionsToPreserve.length
                ? { sections: toSectionsPayload(sectionsToPreserve) }
                : {}),
            },
          })
          .unwrap();
        paperDraft.markSaved();
        if (exitAfterSave) {
          paperDraft.onClose();
        } else {
          paperDraft.goToStep(1);
        }
      } catch (err: unknown) {
        shikshaMitraToast.error({
          message: academicErrorText(err, 'data', 'detail') || 'Failed to update paper details.',
        });
        return false;
      }
    } else if (exitAfterSave) {
      paperDraft.onClose();
    } else {
      paperDraft.goToStep(1);
    }
    return true;
  };

  const handleStep1Continue = async (exitAfterSave = false): Promise<boolean> => {
    paperDraft.setLastSavedLabel(null);
    // Persist pattern + advanced rules
    if (paperDraft.selectedPaperId) {
      const sectionsPayload = toSectionsPayload(paperDraft.sections);
      const saveResults = await Promise.allSettled([
        // Send the full known body so a replace-style PUT does not drop fields.
        paperDraft
          .updatePaper({
            id: paperDraft.selectedPaperId,
            body: {
              ...paperDraft.formik.values,
              examId: paperDraft.formik.values.examId || null,
              totalMarks: Number(paperDraft.formik.values.totalMarks),
              durationMinutes: Number(paperDraft.formik.values.durationMinutes),
              sections: sectionsPayload,
            },
          })
          .unwrap(),
        paperDraft
          .saveBlueprint({
            paperId: paperDraft.selectedPaperId,
            body: {
              questionPaperId: paperDraft.selectedPaperId,
              totalMarks: paperDraft.totalMarks,
              chapterRules: Object.entries(paperDraft.blueprintRules)
                .map(([chapterId, data]) => ({
                  chapterId,
                  marks: Number(data.marks || 0),
                  numberOfQuestions: data.count ? Number(data.count) : null,
                }))
                .filter((r) => r.marks > 0),
              difficultyRules: DIFFICULTY_OPTIONS.map((d) => ({
                difficultyLevel: d.value,
                percentage: paperDraft.difficultyDist[d.value] || 0,
              })),
              bloomRules: BLOOM_OPTIONS.map((b) => ({
                bloomLevel: b.value,
                percentage: paperDraft.bloomDist[b.value] || 0,
              })),
            },
          })
          .unwrap(),
      ]);

      const updateResult = saveResults[0];
      if (updateResult.status === 'fulfilled') {
        const savedSections = getPaperSections(updateResult.value);
        if (savedSections.length === paperDraft.sections.length) {
          paperDraft.setSections((current) =>
            current.map((section, index) => ({
              ...section,
              id: savedSections[index].id || section.id,
            }))
          );
        }
      }

      const failedSaveCount = saveResults.filter((result) => result.status === 'rejected').length;
      if (failedSaveCount > 0) {
        shikshaMitraToast.error({
          message: 'Pattern could not be saved. Fix the error and try again.',
        });
        return false;
      }
      paperDraft.markSaved();
    }

    if (exitAfterSave) {
      paperDraft.onClose();
    } else {
      paperDraft.goToStep(2);
    }
    return true;
  };

  const handleStep2Continue = () => paperDraft.goToStep(3);
  const handleStep3Continue = () => paperDraft.goToStep(4);

  const handleSaveAndExit = async () => {
    if (paperDraft.isReadOnly) {
      paperDraft.onClose();
      return;
    }

    paperDraft.setIsSavingAndExiting(true);
    try {
      if (paperDraft.activeStep === 0) {
        await handleStep0Continue(true);
      } else if (paperDraft.activeStep === 1 || paperDraft.activeStep === 2) {
        await handleStep1Continue(true);
      } else {
        paperDraft.onClose();
      }
    } finally {
      paperDraft.setIsSavingAndExiting(false);
    }
  };

  const handleSubmit = async () => {
    if (!paperDraft.selectedPaperId || paperDraft.isReadOnly) return;
    if (paperDraft.blockingCount > 0) {
      shikshaMitraToast.error({
        message: 'Fix all blocking validation issues before submitting the paper.',
      });
      return;
    }
    try {
      await paperDraft.refetchPaperDetails().unwrap();
      await paperDraft.submitPaper({ id: paperDraft.selectedPaperId }).unwrap();
      shikshaMitraToast.success({ message: 'Paper submitted for review.' });
      paperDraft.dispatch(setIsChanges(false));
      paperDraft.onClose();
    } catch (err: unknown) {
      shikshaMitraToast.error({
        message: getApiErrorMessage(err, 'Failed to submit paper.'),
      });
    }
  };

  // ── Question handlers (Step 3) ───────────────────────────────────────
  const currentTotalQuestions = paperDraft.sections.reduce(
    (s, sec) => s + (sec.questions?.length || 0),
    0
  );

  const handleAddQuestions = async (bankQuestionsToAdd: QuestionItem[], sectionId: string) => {
    if (!paperDraft.selectedPaperId) return;
    const targetSection =
      paperDraft.sections.find((section) => section.id === sectionId) || paperDraft.sections[0];
    if (!targetSection) return;

    const existingIds = new Set(
      paperDraft.sections.flatMap((section) =>
        (section.questions || []).map((question) => question.questionBankItemId || question.id)
      )
    );
    const questionsToAdd = bankQuestionsToAdd.filter(
      (question) => !existingIds.has(question.questionBankItemId || question.id)
    );
    if (questionsToAdd.length === 0) return;

    const optimisticQuestions = questionsToAdd.map((question, index) => ({
      ...question,
      id: `q-batch-${Date.now()}-${index}`,
      questionNumber: (targetSection.questions?.length || 0) + index + 1,
    }));
    paperDraft.setSections((previous) =>
      previous.map((section) =>
        section.id === targetSection.id
          ? { ...section, questions: [...(section.questions || []), ...optimisticQuestions] }
          : section
      )
    );
    paperDraft.dispatch(setIsChanges(true));

    const results: PromiseSettledResult<unknown>[] = [];
    for (let index = 0; index < questionsToAdd.length; index += 1) {
      const question = questionsToAdd[index];
      try {
        // Preserve deterministic question numbering for the order-sensitive paper API.
        // eslint-disable-next-line no-await-in-loop
        const response = await paperDraft
          .addQuestionToPaper({
            paperId: paperDraft.selectedPaperId,
            body: {
              questionPaperSectionId: targetSection.id,
              questionBankItemId: question.questionBankItemId || question.id,
              questionNumber: currentTotalQuestions + index + 1,
              marks: question.marks,
              sortOrder: currentTotalQuestions + index + 1,
            },
          })
          .unwrap();
        results.push({ status: 'fulfilled', value: response });
      } catch (reason) {
        results.push({ status: 'rejected', reason });
      }
    }
    const failedIndexes = new Set(
      results.flatMap((result, index) => (result.status === 'rejected' ? [index] : []))
    );
    const failedOptimisticIds = new Set(
      optimisticQuestions
        .filter((_, index) => failedIndexes.has(index))
        .map((question) => question.id)
    );

    paperDraft.setSections((previous) =>
      previous.map((section) => {
        if (section.id !== targetSection.id) return section;
        return {
          ...section,
          questions: (section.questions || [])
            .filter((question) => !failedOptimisticIds.has(question.id))
            .map((question) => {
              const optimisticIndex = optimisticQuestions.findIndex(
                (item) => item.id === question.id
              );
              if (optimisticIndex < 0 || failedIndexes.has(optimisticIndex)) return question;
              const result = results[optimisticIndex];
              if (result.status !== 'fulfilled') return question;
              const response = result.value as {
                id?: string;
                paperQuestionId?: string;
                data?: { id?: string; paperQuestionId?: string };
              };
              const savedId =
                response?.id ||
                response?.paperQuestionId ||
                response?.data?.id ||
                response?.data?.paperQuestionId;
              return savedId ? { ...question, id: savedId } : question;
            }),
        };
      })
    );

    if (failedIndexes.size > 0) {
      shikshaMitraToast.warning({
        message: `${questionsToAdd.length - failedIndexes.size} question(s) added; ${failedIndexes.size} failed.`,
      });
    } else {
      shikshaMitraToast.success({
        message: `${questionsToAdd.length} question(s) added to ${targetSection.sectionName}.`,
      });
      paperDraft.dispatch(setIsChanges(false));
      paperDraft.markSaved();
    }
  };

  const handleAddQuestion = async (bankQuestion: QuestionItem, sectionId: string) => {
    if (!paperDraft.selectedPaperId) return;
    const targetSection =
      paperDraft.sections.find((s) => s.id === sectionId) || paperDraft.sections[0];
    if (!targetSection) return;

    const previousSections = paperDraft.sections;
    const optimisticQuestionId = `q-${Date.now()}`;

    paperDraft.setSections((prev) =>
      prev.map((sec) => {
        if (sec.id !== targetSection.id) return sec;
        const newQuestion: QuestionItem = {
          ...bankQuestion,
          id: optimisticQuestionId,
          questionNumber: (sec.questions?.length || 0) + 1,
        };
        return { ...sec, questions: [...(sec.questions || []), newQuestion] };
      })
    );
    paperDraft.dispatch(setIsChanges(true));

    try {
      const savedQuestion = await paperDraft
        .addQuestionToPaper({
          paperId: paperDraft.selectedPaperId,
          body: {
            questionPaperSectionId: targetSection.id,
            questionBankItemId: bankQuestion.questionBankItemId || bankQuestion.id,
            questionNumber: currentTotalQuestions + 1,
            marks: bankQuestion.marks,
            sortOrder: currentTotalQuestions + 1,
          },
        })
        .unwrap();
      const savedQuestionId =
        savedQuestion?.id ||
        savedQuestion?.paperQuestionId ||
        savedQuestion?.data?.id ||
        savedQuestion?.data?.paperQuestionId;
      if (savedQuestionId) {
        paperDraft.setSections((prev) =>
          prev.map((section) => ({
            ...section,
            questions: (section.questions || []).map((question) =>
              question.id === optimisticQuestionId ? { ...question, id: savedQuestionId } : question
            ),
          }))
        );
      }
      shikshaMitraToast.success({ message: `✓ Question added to ${targetSection.sectionName}` });
      paperDraft.dispatch(setIsChanges(false));
      paperDraft.markSaved();
    } catch (err: unknown) {
      paperDraft.setSections(previousSections);
      shikshaMitraToast.error({
        message: academicErrorText(err, 'data', 'detail') || 'Failed to add question to the paper.',
      });
    }
  };

  const handleRemoveQuestion = async (paperQuestionId: string) => {
    paperDraft.setSections((prev) =>
      prev.map((sec) => ({
        ...sec,
        questions: (sec.questions || []).filter((q) => q.id !== paperQuestionId),
      }))
    );
    const isTemporaryQuestionId = /^(q-|pq-)/.test(paperQuestionId);
    if (paperDraft.selectedPaperId && !isTemporaryQuestionId) {
      try {
        await paperDraft
          .removeQuestionFromPaper({ paperId: paperDraft.selectedPaperId, paperQuestionId })
          .unwrap();
        shikshaMitraToast.success({ message: 'Question removed from paper.' });
      } catch {
        // Fallback silently — matches existing behavior.
      }
    } else if (isTemporaryQuestionId) {
      shikshaMitraToast.success({ message: 'Question removed from paper.' });
    }
  };

  const handleMoveQuestion = (qId: string, direction: 'up' | 'down') => {
    paperDraft.setSections((prev) =>
      prev.map((sec) => {
        const questions = [...(sec.questions || [])];
        const idx = questions.findIndex((q) => q.id === qId);
        if (idx < 0) return sec;
        const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= questions.length) return sec;
        const temp = questions[idx];
        questions[idx] = questions[targetIdx];
        questions[targetIdx] = temp;
        return { ...sec, questions };
      })
    );
  };

  const handleMoveQuestionToSection = (qId: string, targetSectionId: string) => {
    paperDraft.setSections((prev) => {
      let moved: QuestionItem | null = null;
      const stripped = prev.map((sec) => {
        const found = (sec.questions || []).find((q) => q.id === qId);
        if (!found) return sec;
        moved = found;
        return { ...sec, questions: (sec.questions || []).filter((q) => q.id !== qId) };
      });
      if (!moved) return prev;
      return stripped.map((sec) =>
        sec.id === targetSectionId
          ? { ...sec, questions: [...(sec.questions || []), moved as QuestionItem] }
          : sec
      );
    });
    shikshaMitraToast.success({ message: 'Question moved.' });
  };

  const handleDuplicateQuestion = (q: QuestionItem) => {
    paperDraft.setSections((prev) => {
      const targetIdx = prev.findIndex((sec) => (sec.questions || []).some((x) => x.id === q.id));
      if (targetIdx < 0) return prev;
      return prev.map((sec, idx) => {
        if (idx !== targetIdx) return sec;
        const dup: QuestionItem = {
          ...q,
          id: `q-dup-${Date.now()}`,
          questionNumber: (sec.questions?.length || 0) + 1,
        };
        return { ...sec, questions: [...(sec.questions || []), dup] };
      });
    });
    shikshaMitraToast.success({ message: 'Question duplicated.' });
  };

  const handleReplaceQuestion = async (oldQuestionId: string, newQuestion: QuestionItem) => {
    await handleRemoveQuestion(oldQuestionId);
    const sectionId =
      paperDraft.sections.find((sec) => (sec.questions || []).some((q) => q.id === oldQuestionId))
        ?.id ||
      paperDraft.sections[0]?.id ||
      '';
    await handleAddQuestion(newQuestion, sectionId);
    shikshaMitraToast.success({ message: 'Question replaced.' });
  };

  // ── Review actions ───────────────────────────────────────────────────
  const handleApprove = async (done: () => void) => {
    if (!paperDraft.selectedPaperId) return;
    try {
      await paperDraft.approvePaper({ id: paperDraft.selectedPaperId }).unwrap();
      shikshaMitraToast.success({ message: 'Paper approved.' });
      done();
      paperDraft.onClose();
    } catch (err: unknown) {
      shikshaMitraToast.error({
        message: academicErrorText(err, 'data', 'detail') || 'Failed to approve paper.',
      });
    }
  };

  const handleReject = async (feedback: string, done: () => void) => {
    if (!paperDraft.selectedPaperId) return;
    try {
      await paperDraft
        .rejectPaper({ id: paperDraft.selectedPaperId, body: { comment: feedback } })
        .unwrap();
      shikshaMitraToast.success({ message: 'Paper rejected with feedback.' });
      done();
      paperDraft.onClose();
    } catch (err: unknown) {
      shikshaMitraToast.error({
        message: academicErrorText(err, 'data', 'detail') || 'Failed to reject paper.',
      });
    }
  };

  const handlePublish = async (done: () => void) => {
    if (!paperDraft.selectedPaperId) return;
    try {
      await paperDraft.publishPaper({ id: paperDraft.selectedPaperId }).unwrap();
      shikshaMitraToast.success({ message: 'Paper published.' });
      done();
      paperDraft.onClose();
    } catch (err: unknown) {
      shikshaMitraToast.error({
        message: academicErrorText(err, 'data', 'detail') || 'Failed to publish paper.',
      });
    }
  };

  // ── Stepper metadata ─────────────────────────────────────────────────
  const marksAllocated = paperDraft.sections.reduce(
    (s, sec) => s + (sec.questions || []).reduce((qs, q) => qs + (q.marks || 0), 0),
    0
  );
  const completedSteps = [
    paperDraft.activeStep > 0,
    paperDraft.activeStep > 1,
    paperDraft.activeStep > 2,
    paperDraft.activeStep > 3,
    false,
  ];
  return {
    ...paperDraft,
    handleStep0Continue,
    handleStep1Continue,
    handleStep2Continue,
    handleStep3Continue,
    handleSaveAndExit,
    handleSubmit,
    currentTotalQuestions,
    handleAddQuestions,
    handleAddQuestion,
    handleRemoveQuestion,
    handleMoveQuestion,
    handleMoveQuestionToSection,
    handleDuplicateQuestion,
    handleReplaceQuestion,
    handleApprove,
    handleReject,
    handlePublish,
    marksAllocated,
    completedSteps,
  };
}

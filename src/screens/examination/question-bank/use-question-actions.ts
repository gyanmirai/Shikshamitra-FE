import { useState, useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import {
  useSubmitQuestionMutation,
  useRejectQuestionMutation,
  useDeleteQuestionMutation,
  useApproveQuestionMutation,
  useArchiveQuestionMutation,
  useDuplicateQuestionMutation,
} from 'src/redux/academicAPI/ExaminationApi/QuestionBankApi/question-bank-api';

function errorMessage(error: unknown) {
  if (!error || typeof error !== 'object' || !('data' in error)) return undefined;
  const { data } = error;
  if (!data || typeof data !== 'object') return undefined;
  if ('detail' in data && typeof data.detail === 'string' && data.detail) return data.detail;
  return 'message' in data && typeof data.message === 'string' ? data.message : undefined;
}

export function useQuestionActions() {
  const [submitQuestion] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSubmitQuestionMutation,
  });
  const [approveQuestion, { isLoading: isApproveLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useApproveQuestionMutation,
  });
  const [rejectQuestion, { isLoading: isRejectLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useRejectQuestionMutation,
  });
  const [deleteQuestion, { isLoading: isDeleteLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteQuestionMutation,
  });
  const [archiveQuestion, { isLoading: isArchiveLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useArchiveQuestionMutation,
  });
  const [duplicateQuestion] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDuplicateQuestionMutation,
  });
  const [deleteQuestionId, setDeleteQuestionId] = useState<string | null>(null);
  const [archiveQuestionId, setArchiveQuestionId] = useState<string | null>(null);
  const [rejectQuestionId, setRejectQuestionId] = useState<string | null>(null);

  const handleSubmitQuestion = useCallback(
    async (id: string) => {
      try {
        await submitQuestion({ id }).unwrap();
        shikshaMitraToast.success({ message: 'Question submitted for review.' });
      } catch (err: unknown) {
        shikshaMitraToast.error({
          message: errorMessage(err) || 'Failed to submit question.',
        });
      }
    },
    [submitQuestion]
  );

  const handleDuplicateQuestion = useCallback(
    async (id: string) => {
      try {
        await duplicateQuestion({ id }).unwrap();
        shikshaMitraToast.success({ message: 'Question duplicated.' });
      } catch (err: unknown) {
        shikshaMitraToast.error({
          message: errorMessage(err) || 'Failed to duplicate question.',
        });
      }
    },
    [duplicateQuestion]
  );

  const handleApproveQuestion = useCallback(
    async (id: string) => {
      try {
        await approveQuestion({ id, body: {} }).unwrap();
        shikshaMitraToast.success({ message: 'Question approved successfully.' });
      } catch (err: unknown) {
        shikshaMitraToast.error({
          message: errorMessage(err) || 'Failed to approve question.',
        });
      }
    },
    [approveQuestion]
  );

  const handleConfirmRejectQuestion = async () => {
    if (!rejectQuestionId) return;
    try {
      await rejectQuestion({ id: rejectQuestionId, body: {} }).unwrap();
      shikshaMitraToast.success({ message: 'Question rejected.' });
    } catch (err: unknown) {
      shikshaMitraToast.error({
        message: errorMessage(err) || 'Failed to reject question.',
      });
    } finally {
      setRejectQuestionId(null);
    }
  };

  const handleConfirmDeleteQuestion = async () => {
    if (!deleteQuestionId) return;
    try {
      await deleteQuestion({ id: deleteQuestionId }).unwrap();
      shikshaMitraToast.success({ message: 'Question deleted permanently.' });
    } catch (err: unknown) {
      shikshaMitraToast.error({
        message: errorMessage(err) || 'Failed to delete question.',
      });
    } finally {
      setDeleteQuestionId(null);
    }
  };

  const handleConfirmArchiveQuestion = async () => {
    if (!archiveQuestionId) return;
    try {
      await archiveQuestion({ id: archiveQuestionId }).unwrap();
      shikshaMitraToast.success({ message: 'Question archived.' });
    } catch (err: unknown) {
      shikshaMitraToast.error({
        message: errorMessage(err) || 'Failed to archive question.',
      });
    } finally {
      setArchiveQuestionId(null);
    }
  };
  return {
    submitQuestion,
    isApproveLoading,
    isRejectLoading,
    isDeleteLoading,
    isArchiveLoading,
    deleteQuestionId,
    setDeleteQuestionId,
    archiveQuestionId,
    setArchiveQuestionId,
    rejectQuestionId,
    setRejectQuestionId,
    handleSubmitQuestion,
    handleDuplicateQuestion,
    handleApproveQuestion,
    handleConfirmRejectQuestion,
    handleConfirmDeleteQuestion,
    handleConfirmArchiveQuestion,
  };
}

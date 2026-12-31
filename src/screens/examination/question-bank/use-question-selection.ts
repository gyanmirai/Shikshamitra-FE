import { shikshaMitraToast } from 'src/components/toast';
import { useMemo, useState, useEffect, useCallback } from 'react';

import { eligibleIds, type QuestionRow } from './question-list';

type SubmitQuestion = (request: { id: string }) => { unwrap: () => Promise<unknown> };

export function useQuestionSelection(
  questionRows: Pick<QuestionRow, 'id' | 'status'>[],
  submitQuestion: SubmitQuestion
) {
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<Set<string>>(new Set());
  const [isBulkSubmitting, setIsBulkSubmitting] = useState(false);
  const eligibleQuestionIds = useMemo(() => eligibleIds(questionRows), [questionRows]);

  useEffect(() => {
    const allowedIds = new Set(eligibleQuestionIds);
    setSelectedQuestionIds((current) => {
      const next = new Set([...current].filter((id) => allowedIds.has(id)));
      const isUnchanged = next.size === current.size && [...next].every((id) => current.has(id));
      return isUnchanged ? current : next;
    });
  }, [eligibleQuestionIds]);

  const handleToggleQuestion = useCallback((id: string) => {
    setSelectedQuestionIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleToggleAllEligibleQuestions = useCallback(() => {
    setSelectedQuestionIds((current) =>
      current.size === eligibleQuestionIds.length ? new Set() : new Set(eligibleQuestionIds)
    );
  }, [eligibleQuestionIds]);

  const handleBulkSubmitQuestions = async () => {
    const ids = [...selectedQuestionIds];
    if (!ids.length) return;

    setIsBulkSubmitting(true);
    const failedIds: string[] = [];
    const batchSize = 5;

    for (let index = 0; index < ids.length; index += batchSize) {
      const batchIds = ids.slice(index, index + batchSize);
      // The current backend contract exposes only single-question submit, so keep concurrency bounded.
      // eslint-disable-next-line no-await-in-loop
      const results = await Promise.allSettled(
        batchIds.map((id) => submitQuestion({ id }).unwrap())
      );
      results.forEach((result, resultIndex) => {
        if (result.status === 'rejected') failedIds.push(batchIds[resultIndex]);
      });
    }

    const submittedCount = ids.length - failedIds.length;

    setSelectedQuestionIds(new Set(failedIds));
    setIsBulkSubmitting(false);

    if (submittedCount) {
      shikshaMitraToast.success({
        message: `${submittedCount} question${submittedCount === 1 ? '' : 's'} submitted for review.`,
      });
    }
    if (failedIds.length) {
      shikshaMitraToast.error({
        message: `${failedIds.length} question${failedIds.length === 1 ? '' : 's'} could not be submitted. Please try again.`,
      });
    }
  };

  return {
    eligibleQuestionIds,
    selectedQuestionIds,
    isBulkSubmitting,
    handleToggleQuestion,
    handleToggleAllEligibleQuestions,
    handleBulkSubmitQuestions,
  };
}

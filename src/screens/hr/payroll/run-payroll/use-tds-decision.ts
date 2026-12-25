import type { MutableRefObject } from 'react';

import { useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useRecordNoTdsDueMutation } from 'src/redux/runPayroll/runPayrollApi';

import { normalizeHrFailure } from '../../recovery/hr-failure';

type Options = {
  employeeId?: string;
  month: string;
  academicYearId?: string | null;
  allowed: boolean;
  mutationPending: MutableRefObject<boolean>;
  isCurrentContext: () => boolean;
  reload: () => Promise<unknown>;
};

/** Records that no TDS is due, then recalculates payroll. Resolves to true once the reason is saved. */
export function useTdsDecision(options: Options) {
  const { employeeId, month, academicYearId, allowed, mutationPending, isCurrentContext, reload } =
    options;
  const [recordNoTdsDue, { isLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useRecordNoTdsDueMutation,
    popupConfig: { error: false },
  });

  const record = useCallback(
    async (reason: string) => {
      if (!allowed || mutationPending.current || !employeeId || !month || !academicYearId)
        return false;
      mutationPending.current = true;
      try {
        await recordNoTdsDue({ month, academicYearId, employeeId, reason: reason.trim() }).unwrap();
        if (!isCurrentContext()) return true;
        shikshaMitraToast.success({ message: 'Recorded that no TDS is due.' });
        await reload();
        return true;
      } catch (error) {
        if (isCurrentContext())
          shikshaMitraToast.error({ message: normalizeHrFailure(error).message });
        return false;
      } finally {
        mutationPending.current = false;
      }
    },
    [
      academicYearId,
      allowed,
      employeeId,
      isCurrentContext,
      month,
      mutationPending,
      recordNoTdsDue,
      reload,
    ]
  );

  return { allowed, record, loading: Boolean(isLoading) };
}

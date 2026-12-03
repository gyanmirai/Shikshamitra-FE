import { useRef, useState, useEffect, useCallback } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { concessionBenefitBlockerMessage } from 'src/utils/concession-benefit-blocker';
import {
  usePreviewConcessionApprovalMutation,
  useLazyGetConcessionApprovalContextQuery,
} from 'src/redux/finance/ConcessionManagement/concessionManagementApi';

import { concessionErrorMessage } from '../Concession/Components/concessionValueValidation';

/** Prepare the current server-calculated approval before asking for confirmation. */
export function useConcessionApprovalPreflight() {
  const [loadContext] = useLazyGetConcessionApprovalContextQuery();
  const [previewApproval] = usePreviewConcessionApprovalMutation();
  const [isCheckingApproval, setIsCheckingApproval] = useState(false);
  const inFlight = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const prepareApproval = useCallback(
    async (requestId: string) => {
      if (!requestId || inFlight.current || !mounted.current) return null;
      inFlight.current = true;
      setIsCheckingApproval(true);
      try {
        // Bypass a previously eligible cached result after another request was approved.
        const context = await loadContext(requestId, false).unwrap();
        if (!mounted.current) return null;
        const blockerMessage = concessionBenefitBlockerMessage(context.benefitBlocker);
        if (blockerMessage) {
          shikshaMitraToast.error({ message: blockerMessage });
          return null;
        }
        const preview = await previewApproval({
          concessionRequestId: requestId,
          body: {
            requestConcurrencyStamp: context.requestConcurrencyStamp,
            previewFingerprint: context.previewFingerprint,
          },
        }).unwrap();
        return mounted.current ? preview : null;
      } catch (error) {
        if (mounted.current) {
          shikshaMitraToast.error({
            message: concessionErrorMessage(
              error,
              'Could not prepare the concession approval. Try again.'
            ),
          });
        }
        return null;
      } finally {
        inFlight.current = false;
        if (mounted.current) setIsCheckingApproval(false);
      }
    },
    [loadContext, previewApproval]
  );

  return {
    prepareApproval,
    isCheckingApproval,
  };
}

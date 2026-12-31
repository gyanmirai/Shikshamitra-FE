import type { DocumentRequirementAction } from 'src/redux/student/admissions/admission-document-types';

import { useRef, useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { LoadingButton } from 'src/components/loading-button';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useRecordAdmissionDocumentPhysicalReceiptMutation } from 'src/redux/student/admissions/admission-document-verification-api';

export function DocumentPhysicalReceiptDialog({
  documentName,
  target,
  canSubmit,
  onClose,
  executeReceipt,
}: {
  documentName: string;
  target: DocumentRequirementAction;
  canSubmit: boolean;
  onClose: () => void;
  executeReceipt?: (target: DocumentRequirementAction) => Promise<unknown>;
}) {
  const [recordReceipt, { isLoading }] = useRecordAdmissionDocumentPhysicalReceiptMutation();
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!canSubmit || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      if (executeReceipt) await executeReceipt(target);
      else await recordReceipt(target).unwrap();
      shikshaMitraToast.success({ message: 'Physical copy marked as received.' });
      onClose();
    } catch (error) {
      const { detail } = parseApiProblemDetail(error);
      shikshaMitraToast.error({
        message:
          detail === 'Something went wrong'
            ? 'Could not record receipt. Refresh the checklist and try again.'
            : detail,
      });
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      open
      icon="info"
      title="Mark Physical Copy Received"
      content={`Confirm that you received a physical copy of ${documentName}. Your name and the receipt time will be recorded.`}
      onClose={() => {
        if (!submitting.current) onClose();
      }}
      action={
        <LoadingButton
          variant="contained"
          size="small"
          color="inherit"
          loading={isLoading || busy}
          disabled={!canSubmit || busy}
          onClick={confirm}
        >
          Mark received
        </LoadingButton>
      }
    />
  );
}

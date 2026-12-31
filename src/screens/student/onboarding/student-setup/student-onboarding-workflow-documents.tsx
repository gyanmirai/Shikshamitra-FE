'use client';

import type { DocumentActionExecutor } from 'src/screens/student/admissions/document-verification/use-document-actions';
import type {
  DocumentAction,
  DocumentActionValues,
} from 'src/screens/student/admissions/document-verification/document-action-model';
import type {
  AdmissionDocumentRequirement,
  ApplicationDocumentVerification,
} from 'src/redux/student/admissions/admission-document-types';

import { useFormik } from 'formik';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Stack, Button, Skeleton, Typography, DialogActions } from '@mui/material';
import { renderUnsavedConfirmation } from 'src/components/confirm-dialog/render-unsaved-confirmation';
import { DocumentActionFields } from 'src/screens/student/admissions/document-verification/document-action-fields';
import { useDocumentPermissions } from 'src/screens/student/admissions/document-verification/use-document-permissions';
import { DocumentChecklistContent } from 'src/screens/student/admissions/document-verification/document-checklist-content';
import { DocumentRequirementTable } from 'src/screens/student/admissions/document-verification/document-requirement-table';
import { DocumentPhysicalReceiptDialog } from 'src/screens/student/admissions/document-verification/document-physical-receipt-dialog';
import {
  documentActionSchema,
  documentActionLabels,
} from 'src/screens/student/admissions/document-verification/document-action-model';
import {
  useGetStudentOnboardingWorkflowDocumentsQuery,
  useCheckStudentOnboardingPhysicalOriginalMutation,
  useUploadStudentOnboardingWorkflowDocumentMutation,
  useRecordStudentOnboardingWorkflowOriginalMutation,
  useReviewStudentOnboardingWorkflowDocumentMutation,
  useRecordStudentOnboardingWorkflowPhysicalReceiptMutation,
} from 'src/redux/student/onboarding/student-onboarding-api';

import StudentOnboardingDocuments from './student-onboarding-documents';
import { getOnboardingErrorMessage } from './student-onboarding-messages';
import { StudentOnboardingDocumentWorkspace } from './student-onboarding-document-workspace';

type Selection = {
  action: Exclude<DocumentAction, 'waive'>;
  summary: ApplicationDocumentVerification;
  requirement: AdmissionDocumentRequirement;
};
function WorkflowDocumentAction({
  selection,
  onClose,
  executeAction,
}: {
  selection: Selection;
  onClose: () => void;
  executeAction: DocumentActionExecutor;
}) {
  const router = useRouter();
  const [snapshot] = useState(selection);
  const { action, summary, requirement } = snapshot;
  const policy = summary.policy?.requirements.find((item) => item.code === requirement.code);
  const extensions = requirement.allowedExtensions ??
    policy?.allowedExtensions ?? ['pdf', 'jpg', 'jpeg', 'png'];
  const maxFileSizeMb = requirement.maxFileSizeMb ?? policy?.maxFileSizeMb ?? 5;
  const form = useFormik<DocumentActionValues>({
    initialValues: { file: null, notes: '' },
    validationSchema: documentActionSchema(action, extensions, maxFileSizeMb),
    onSubmit: async (values) => {
      try {
        await executeAction(summary, requirement, action, values);
        shikshaMitraToast.success({ message: 'Document updated.' });
        onClose();
      } catch (error) {
        shikshaMitraToast.error({
          message: getOnboardingErrorMessage(
            error,
            'The document could not be updated. Refresh the checklist and try again.'
          ),
        });
      }
    },
  });
  const closeGuard = useUnsavedNavigation(form.dirty, {
    push: router.push,
    blockNavigation: form.isSubmitting,
    guardContextChanges: true,
    renderConfirmation: (keepEditing, discard) =>
      renderUnsavedConfirmation(keepEditing, discard, { busy: form.isSubmitting }),
  });
  const requestClose = () => closeGuard.requestNavigation(onClose);
  return (
    <CustomDialog
      open
      title={documentActionLabels[action]}
      titleInfo="Record evidence for the selected admission requirement. Changes are saved when you submit."
      handleClose={requestClose}
      maxWidth="sm"
      guardUnsavedChanges={false}
      disableClose={form.isSubmitting}
      formProps={{
        onSubmit: (event) => {
          event.preventDefault();
          form.submitForm();
        },
        noValidate: true,
      }}
    >
      <DialogScrollContent>
        {form.status && (
          <StudentFeedback notificationKey="STU-1024" presentation="inline" severity="error">
            {form.status}
          </StudentFeedback>
        )}
        <FormSectionCard
          title="Document Details"
          icon={GlobalIcons.admissionDetails}
          descriptionTooltip="Record evidence for this requirement. Uploads create a new version; original checks and review notes remain in the document history."
        >
          <DocumentActionFields
            action={action}
            requirement={requirement}
            formik={form}
            extensions={extensions}
            maxFileSizeMb={maxFileSizeMb}
          />
          {action === 'upload' && form.values.file && (
            <Typography role="status" variant="body2" sx={{ mt: 1, overflowWrap: 'anywhere' }}>
              Selected file: {form.values.file.name}
            </Typography>
          )}
        </FormSectionCard>
      </DialogScrollContent>
      <DialogActions sx={{ p: 2 }}>
        <Button
          type="button"
          variant="outlined"
          color="inherit"
          size="small"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          disabled={form.isSubmitting}
          onClick={requestClose}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          color="inherit"
          size="small"
          type="submit"
          startIcon={<Iconify icon={GlobalIcons.submit} />}
          loading={form.isSubmitting}
        >
          Submit
        </Button>
      </DialogActions>
      {closeGuard.confirmation}
    </CustomDialog>
  );
}

export default function StudentOnboardingWorkflowDocuments({
  caseId,
  canManage,
  hasDocumentRequirementsSnapshot = false,
  presentation = 'checklist',
}: {
  caseId: string;
  canManage: boolean;
  hasDocumentRequirementsSnapshot?: boolean;
  presentation?: 'checklist' | 'workspace';
}) {
  const query = useGetStudentOnboardingWorkflowDocumentsQuery(caseId);
  const permissions = useDocumentPermissions();
  const [upload] = useUploadStudentOnboardingWorkflowDocumentMutation();
  const [original] = useRecordStudentOnboardingWorkflowOriginalMutation();
  const [review] = useReviewStudentOnboardingWorkflowDocumentMutation();
  const [recordReceipt] = useRecordStudentOnboardingWorkflowPhysicalReceiptMutation();
  const [receiptSelection, setReceiptSelection] = useState<{
    summary: ApplicationDocumentVerification;
    requirement: AdmissionDocumentRequirement;
  } | null>(null);
  const executeAction: DocumentActionExecutor = async (summary, requirement, action, values) => {
    if (!canManage) throw new Error('You do not have permission to update this document.');
    const key = { id: caseId, concurrencyStamp: summary.concurrencyStamp };
    const notes = values.notes.trim();
    if (action === 'upload' && values.file)
      return upload({
        ...key,
        stageId: summary.stageInstanceId,
        code: requirement.code,
        file: values.file,
        notes,
      }).unwrap();
    if (action === 'original')
      return original({
        ...key,
        stageId: summary.stageInstanceId,
        code: requirement.code,
        notes,
      }).unwrap();
    const evidence = requirement.evidence.at(-1);
    if ((action === 'accept' || action === 'reject') && evidence)
      return review({
        ...key,
        evidenceId: evidence.id,
        decision: action === 'accept' ? 'accepted' : 'rejected',
        reason: notes || undefined,
      }).unwrap();
    throw new Error('Refresh the checklist before trying this action again.');
  };
  const [selection, setSelection] = useState<Selection | null>(null);
  const [checkOriginal] = useCheckStudentOnboardingPhysicalOriginalMutation();
  const checkingOriginal = useRef(false);
  const [checkingKey, setCheckingKey] = useState<string | null>(null);
  const markOriginalChecked = async (
    stageId: string,
    requirement: AdmissionDocumentRequirement
  ) => {
    if (
      !canManage ||
      !permissions.original ||
      !requirement.canCheckPhysicalOriginal ||
      query.isFetching ||
      checkingOriginal.current
    )
      return;

    checkingOriginal.current = true;
    setCheckingKey(`${stageId}/${requirement.code}`);
    try {
      await checkOriginal({ id: caseId, stageId, code: requirement.code }).unwrap();
      shikshaMitraToast.success({ message: 'Physical original marked as checked.' });
    } catch (error) {
      shikshaMitraToast.error({
        message: getOnboardingErrorMessage(
          error,
          'The original check could not be saved. Try again.'
        ),
      });
    } finally {
      checkingOriginal.current = false;
      setCheckingKey(null);
    }
  };
  if (query.isError)
    return (
      <StudentFeedback
        notificationKey="STU-1026"
        presentation="toast"
        severity="error"
        toastAction={
          <Button size="small" onClick={() => query.refetch()}>
            Retry
          </Button>
        }
      >
        Admission documents could not be loaded. Refresh the page.
      </StudentFeedback>
    );
  if (!query.currentData)
    return presentation === 'workspace' ? (
      <Stack role="status" aria-label="Loading admission documents" sx={{ minWidth: 0 }}>
        <DocumentRequirementTable
          applicationId={caseId}
          stageInstanceId="loading"
          permissions={{ ...permissions, waive: false }}
          enrollment={{}}
          isLoading
          disabled
          readOnly
        />
      </Stack>
    ) : (
      <Stack role="status" aria-label="Loading Offering documents">
        <Skeleton height={64} />
        <Skeleton height={64} />
      </Stack>
    );
  return (
    <Stack spacing={1.5}>
      {!query.currentData.length &&
        (hasDocumentRequirementsSnapshot ? (
          <StudentFeedback notificationKey="STU-1028" presentation="inline" severity="info">
            This Offering has no required documents.
          </StudentFeedback>
        ) : (
          <StudentOnboardingDocuments caseId={caseId} enabled canManage={canManage} />
        ))}
      {query.currentData.map((summary) =>
        presentation === 'workspace' ? (
          <StudentOnboardingDocumentWorkspace
            key={summary.stageInstanceId}
            summary={{ ...summary, canComplete: false }}
            permissions={{ ...permissions, waive: false }}
            disabled={query.isFetching || !canManage}
            isRefreshing={query.isFetching}
            readOnly={!canManage}
            executeAction={executeAction}
            checkingOriginalCode={
              checkingKey?.startsWith(`${summary.stageInstanceId}/`)
                ? checkingKey.slice(summary.stageInstanceId.length + 1)
                : undefined
            }
            checkOriginalDisabled={Boolean(checkingKey) || query.isFetching}
            onCheckOriginal={
              canManage
                ? (requirement) => markOriginalChecked(summary.stageInstanceId, requirement)
                : undefined
            }
            onAction={(action, requirement) => {
              if (action !== 'waive' && canManage) setSelection({ action, summary, requirement });
            }}
            onRecordPhysicalReceipt={
              canManage ? (requirement) => setReceiptSelection({ summary, requirement }) : undefined
            }
          />
        ) : (
          <DocumentChecklistContent
            key={summary.stageInstanceId}
            summary={{ ...summary, canComplete: false }}
            permissions={{ ...permissions, waive: false }}
            disabled={query.isFetching || !canManage}
            readOnly={!canManage}
            onAction={(action, requirement) => {
              if (action !== 'waive' && canManage) setSelection({ action, summary, requirement });
            }}
            onRecordPhysicalReceipt={
              canManage ? (requirement) => setReceiptSelection({ summary, requirement }) : undefined
            }
          />
        )
      )}
      {selection && (
        <WorkflowDocumentAction
          key={`${selection.summary.stageInstanceId}-${selection.requirement.code}-${selection.action}`}
          selection={selection}
          executeAction={executeAction}
          onClose={() => setSelection(null)}
        />
      )}
      {receiptSelection && (
        <DocumentPhysicalReceiptDialog
          documentName={receiptSelection.requirement.name}
          target={{
            applicationId: receiptSelection.summary.applicationId,
            stageInstanceId: receiptSelection.summary.stageInstanceId,
            code: receiptSelection.requirement.code,
            concurrencyStamp: receiptSelection.summary.concurrencyStamp,
          }}
          canSubmit={Boolean(
            canManage && permissions.view && permissions.original && !query.isFetching &&
              query.currentData
                .find((stage) => stage.stageInstanceId === receiptSelection.summary.stageInstanceId)
                ?.requirements.find((requirement) => requirement.code === receiptSelection.requirement.code)
                ?.canRecordPhysicalReceipt
          )}
          executeReceipt={(target) =>
            recordReceipt({
              id: caseId,
              stageId: target.stageInstanceId,
              code: target.code,
              concurrencyStamp: target.concurrencyStamp,
            }).unwrap()
          }
          onClose={() => setReceiptSelection(null)}
        />
      )}
    </Stack>
  );
}

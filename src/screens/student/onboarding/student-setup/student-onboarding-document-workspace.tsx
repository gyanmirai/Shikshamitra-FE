'use client';

import type { DocumentAction } from 'src/screens/student/admissions/document-verification/document-action-model';
import type { DocumentActionExecutor } from 'src/screens/student/admissions/document-verification/use-document-actions';
import type { useDocumentPermissions } from 'src/screens/student/admissions/document-verification/use-document-permissions';
import type {
  AdmissionDocumentRequirement,
  ApplicationDocumentVerification,
} from 'src/redux/student/admissions/admission-document-types';

import { useMemo, useState } from 'react';
import { useBoolean } from 'src/hooks/use-boolean';
import { Stack, Button, Typography } from '@mui/material';
import { StudentFeedback } from 'src/components/student-feedback';
import { DocumentReviewDialog } from 'src/screens/student/admissions/document-verification/document-review-dialog';
import { getDocumentReviewActions } from 'src/screens/student/admissions/document-verification/document-review-model';
import { DocumentRequirementTable } from 'src/screens/student/admissions/document-verification/document-requirement-table';

type Permissions = ReturnType<typeof useDocumentPermissions>;

export function StudentOnboardingDocumentWorkspace({
  summary,
  permissions,
  disabled,
  isRefreshing = false,
  readOnly,
  onAction,
  onRecordPhysicalReceipt,
  executeAction,
  onCheckOriginal,
  checkingOriginalCode,
  checkOriginalDisabled = false,
}: {
  summary: ApplicationDocumentVerification;
  permissions: Permissions;
  disabled: boolean;
  isRefreshing?: boolean;
  readOnly: boolean;
  onAction: (action: DocumentAction, requirement: AdmissionDocumentRequirement) => void;
  onRecordPhysicalReceipt?: (requirement: AdmissionDocumentRequirement) => void;
  executeAction: DocumentActionExecutor;
  onCheckOriginal?: (requirement: AdmissionDocumentRequirement) => void;
  checkingOriginalCode?: string;
  checkOriginalDisabled?: boolean;
}) {
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const showNotApplicable = useBoolean();
  const visible = useMemo(
    () =>
      summary.requirements.filter(
        (item) => item.status !== 'notRequired' || showNotApplicable.value
      ),
    [summary.requirements, showNotApplicable.value]
  );
  const notApplicable = summary.requirements.filter((item) => item.status === 'notRequired').length;
  const selected = visible.find((item) => item.code === previewCode);
  const originals = summary.requirements.filter((item) => item.physicalOriginalRequired);
  const originalsChecked = originals.filter((item) => item.physicalOriginalCheckedAt).length;
  const locked =
    readOnly ||
    !summary.requirements.some(
      (item) =>
        getDocumentReviewActions(item, permissions, false).length > 0 ||
        (permissions.original &&
          ((Boolean(onRecordPhysicalReceipt) && item.canRecordPhysicalReceipt) ||
            (Boolean(onCheckOriginal) && item.canCheckPhysicalOriginal)))
    );
  const visibleRowBlockers = new Set(visible.flatMap((item) => item.blockers));
  const blockers = summary.blockers.filter(
    (blocker) =>
      !visibleRowBlockers.has(blocker) &&
      !(locked && !summary.isActive && blocker === 'This document verification stage is read-only.')
  );
  return (
    <Stack spacing={1} sx={{ minWidth: 0 }}>
      {originals.length > 0 && (
        <Stack direction="row" justifyContent="flex-end" gap={1} useFlexGap flexWrap="wrap">
          <Typography variant="caption" color="text.secondary">
            {originalsChecked} of {originals.length} originals checked
          </Typography>
        </Stack>
      )}
      {summary.policy?.requireIndependentReview && (
        <Typography variant="caption" color="text.secondary">
          A different authorized reviewer must check collected evidence.
        </Typography>
      )}
      {blockers.length > 0 && !readOnly && (
        <StudentFeedback notificationKey="STU-0990" presentation="persistent" severity="warning">
          {blockers.join(' ')}
        </StudentFeedback>
      )}
      <DocumentRequirementTable
        applicationId={summary.applicationId}
        stageInstanceId={summary.stageInstanceId}
        policy={summary.policy}
        requirements={visible}
        permissions={permissions}
        disabled={disabled}
        isRefreshing={isRefreshing}
        readOnly={readOnly}
        onView={(requirement) => setPreviewCode(requirement.code)}
        onAction={onAction}
        onRecordPhysicalReceipt={onRecordPhysicalReceipt}
        enrollment={{ onCheckOriginal, checkingOriginalCode, checkOriginalDisabled }}
      />
      {selected && permissions.view && (
        <DocumentReviewDialog
          key={selected.code}
          summary={summary}
          requirement={selected}
          permissions={{ ...permissions, waive: false }}
          disabled={disabled || checkOriginalDisabled}
          readOnly={readOnly}
          executeAction={executeAction}
          onClose={() => setPreviewCode(null)}
        />
      )}
      {notApplicable > 0 && (
        <Button
          size="small"
          sx={{ alignSelf: 'flex-start' }}
          aria-expanded={showNotApplicable.value}
          onClick={() => {
            setPreviewCode(null);
            showNotApplicable.onToggle();
          }}
        >
          {showNotApplicable.value ? 'Hide' : 'Show'} not applicable ({notApplicable})
        </Button>
      )}
    </Stack>
  );
}

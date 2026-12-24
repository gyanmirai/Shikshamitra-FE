import type { RootState } from 'src/redux/store';
import type { AdmissionApplicationStage } from 'src/redux/student/admissions/admission-applications-api';
import type {
  AdmissionDocumentRequirement,
  ApplicationDocumentVerification,
} from 'src/redux/student/admissions/admission-document-types';

import { useId, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { hasGrantedPermission } from 'src/utils/permissions';
import { StudentFeedback } from 'src/components/student-feedback';
import { skeletonReducedMotionSx } from 'src/theme/styles/skeleton';
import { Box, Card, Alert, Stack, Button, Skeleton, Typography } from '@mui/material';
import { useGetApplicationDocumentsQuery } from 'src/redux/student/admissions/admission-document-verification-api';

import { AdmissionQueryError } from '../admission-query-error';
import { DocumentActionDialog } from './document-action-dialog';
import { DocumentReviewDialog } from './document-review-dialog';
import { getDocumentReviewActions } from './document-review-model';
import { useDocumentPermissions } from './use-document-permissions';
import { DocumentChecklistContent } from './document-checklist-content';
import { DocumentRequirementTable } from './document-requirement-table';
import { DocumentPhysicalReceiptDialog } from './document-physical-receipt-dialog';
import { AdmissionFormToolbarIcon } from '../form-print/admission-form-toolbar-icon';
import { useApplicationStageReadiness } from '../application-detail/application-stage-readiness';
import { ParentRegistrationPanel } from '../application-detail/parent-registration/parent-registration-panel';
import { AdmissionFamilyNotificationAction } from '../application-detail/admission-family-notification-action';
import {
  getDocumentStageBlockers,
  documentOnboardingReminder,
  hasDeferredRequiredDocuments,
} from './document-stage-guidance';

import type { DocumentAction } from './document-action-model';
import type { ApplicationStageReadinessHandler } from '../application-detail/application-stage-readiness';

export function ApplicationDocumentsPanel({
  applicationId,
  stage,
  canAdvance = false,
  advancing = false,
  onComplete,
  historical = false,
  disabled = false,
  layout = 'cards',
  showStageTitle = true,
  headerActions,
  showCompletionAction = true,
  onReadinessChange,
}: {
  applicationId: string;
  stage: AdmissionApplicationStage;
  canAdvance?: boolean;
  advancing?: boolean;
  onComplete?: () => void;
  historical?: boolean;
  disabled?: boolean;
  layout?: 'cards' | 'table';
  showStageTitle?: boolean;
  headerActions?: HTMLElement | null;
  showCompletionAction?: boolean;
  onReadinessChange?: ApplicationStageReadinessHandler;
}) {
  const permissions = useDocumentPermissions();
  const reminderId = useId();
  const [parentMutationBusy, setParentMutationBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [uploadedCode, setUploadedCode] = useState<string | null>(null);
  const grants = useSelector((state: RootState) => state.auth.permissions);
  const canViewApplication = hasGrantedPermission(grants, 'Students.Admissions.Applications.View');
  const canManageParentRegistration =
    canViewApplication && hasGrantedPermission(grants, 'Students.Admissions.Applications.Edit');
  const query = useGetApplicationDocumentsQuery(
    { applicationId, stageInstanceId: stage.id },
    { skip: !permissions.view }
  );
  const [selected, setSelected] = useState<{
    action: DocumentAction | 'view' | 'physicalReceipt';
    requirement: AdmissionDocumentRequirement;
    summary: ApplicationDocumentVerification;
    readOnly?: boolean;
  } | null>(null);
  const summary = query.currentData;
  useEffect(() => {
    if (!query.isFetching) setUploadedCode(null);
  }, [query.isFetching, uploadedCode]);
  const initialLoading = !summary && (query.isLoading || query.isFetching);
  const refreshInHeader = headerActions !== undefined;
  const showLocalRefresh = !refreshInHeader && permissions.view;
  const refreshChecklist = async () => {
    if (refreshing || query.isFetching || advancing) return;
    setRefreshing(true);
    try {
      await query.refetch();
    } finally {
      setRefreshing(false);
    }
  };
  const readOnly =
    historical ||
    !(
      summary?.isActive ||
      summary?.canCollectDuringForm ||
      summary?.requirements.some(
        (requirement) =>
          requirement.canUpload ||
          requirement.canRecordOriginal ||
          requirement.canRecordPhysicalReceipt ||
          requirement.canReview ||
          requirement.canWaive
      )
    );
  const stageBlockers =
    summary && !readOnly && !summary.canComplete ? getDocumentStageBlockers(summary) : [];
  const documentsDeferred = Boolean(
    summary && !readOnly && !query.isError && hasDeferredRequiredDocuments(summary)
  );
  useApplicationStageReadiness(onReadinessChange, {
    stageId: stage.id,
    canComplete: Boolean(!historical && permissions.view && summary?.canComplete && !query.isError),
    busy: disabled || query.isFetching || advancing || Boolean(selected) || parentMutationBusy,
    concurrencyStamp: summary?.concurrencyStamp,
    documentsDeferred,
  });
  return (
    <Card
      aria-busy={query.isFetching}
      sx={{
        ...skeletonReducedMotionSx,
        p: historical ? 0 : 2,
        boxShadow: historical ? 'none' : undefined,
        ...(layout === 'table' && {
          flex: 1,
          minWidth: 0,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
        }),
      }}
    >
      {refreshInHeader &&
        headerActions &&
        permissions.view &&
        createPortal(
          <AdmissionFormToolbarIcon
            label="Refresh documents"
            icon={GlobalIcons.refresh}
            disabled={query.isFetching || advancing}
            loading={refreshing}
            onClick={refreshChecklist}
          />,
          headerActions
        )}
      <Stack
        spacing={2}
        sx={layout === 'table' ? { flex: 1, minWidth: 0, minHeight: 0 } : undefined}
      >
        {(showStageTitle || showLocalRefresh) && (
          <Stack
            direction="row"
            justifyContent={showStageTitle ? 'space-between' : 'flex-end'}
            alignItems="center"
            gap={1}
          >
            {showStageTitle && (
              <Typography variant="h6" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                {stage.name}
              </Typography>
            )}
            {showLocalRefresh && (
              <Button
                size="small"
                disabled={query.isFetching || advancing}
                loading={refreshing}
                startIcon={<Iconify icon={GlobalIcons.refresh} />}
                onClick={refreshChecklist}
              >
                Refresh
              </Button>
            )}
          </Stack>
        )}
        {!permissions.view ? (
          <StudentFeedback notificationKey="STU-0303" presentation="inline" severity="info">
            Document access is required to view this checklist. Contact an admissions administrator.
          </StudentFeedback>
        ) : initialLoading ? (
          layout === 'table' ? (
            <>
              <Box
                role="status"
                aria-label="Loading Document Checklist"
                sx={{
                  position: 'absolute',
                  width: '1px',
                  height: '1px',
                  m: '-1px',
                  p: 0,
                  border: 0,
                  overflow: 'hidden',
                  clip: 'rect(0 0 0 0)',
                  whiteSpace: 'nowrap',
                }}
              >
                Loading document checklist…
              </Box>
              <DocumentRequirementTable
                applicationId={applicationId}
                stageInstanceId={stage.id}
                permissions={permissions}
                isLoading
              />
            </>
          ) : (
            <Stack role="status" aria-label="Loading Document Checklist" spacing={1}>
              <Skeleton variant="text" width="40%" />
              <Skeleton variant="rounded" height={140} />
            </Stack>
          )
        ) : query.isError || !summary ? (
          <AdmissionQueryError onRetry={refreshChecklist} />
        ) : !summary.documentVerificationEnabled || !summary.policy ? (
          <StudentFeedback notificationKey="STU-0304" presentation="inline" severity="info">
            Document management is not enabled for this step. Refresh the application to load its
            current workflow.
          </StudentFeedback>
        ) : (
          <>
            {!historical && canManageParentRegistration && (
              <ParentRegistrationPanel
                applicationId={applicationId}
                documentStageId={stage.id}
                canView={permissions.view}
                canManage={canManageParentRegistration}
                disabled={disabled || query.isFetching || advancing || Boolean(selected)}
                currentValues={{}}
                onBusyChange={setParentMutationBusy}
              />
            )}
            {canViewApplication && !readOnly && summary.concurrencyStamp && (
              <AdmissionFamilyNotificationAction
                key={applicationId}
                applicationId={applicationId}
                concurrencyStamp={summary.concurrencyStamp}
                kind="document-reminder"
                disabled={
                  disabled || query.isFetching || advancing || parentMutationBusy || Boolean(selected)
                }
              />
            )}
            {stageBlockers.length > 0 && (
              <Alert severity="warning" variant="outlined">
                {stageBlockers.map((blocker) => (
                  <Typography key={blocker} variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                    {blocker}
                  </Typography>
                ))}
              </Alert>
            )}
            <DocumentChecklistContent
              layout={layout}
              showStageGuidance={false}
              summary={summary}
              permissions={permissions}
              isRefreshing={query.isFetching}
              refreshingUploadCode={query.isFetching ? uploadedCode : null}
              disabled={disabled || query.isFetching || advancing || parentMutationBusy}
              readOnly={readOnly}
              onAction={(action, requirement) => setSelected({ action, requirement, summary })}
              onRecordPhysicalReceipt={(requirement) =>
                setSelected({ action: 'physicalReceipt', requirement, summary })
              }
              onView={(requirement) =>
                setSelected({ action: 'view', requirement, summary, readOnly })
              }
            />
            {showCompletionAction && !historical && summary.isActive && canAdvance && (
              <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
                {documentsDeferred && (
                  <Typography id={reminderId} variant="body2" color="text.secondary">
                    {documentOnboardingReminder}
                  </Typography>
                )}
                <Button
                  size="small"
                  variant="contained"
                  aria-describedby={documentsDeferred ? reminderId : undefined}
                  disabled={
                    !summary.canComplete ||
                    query.isFetching ||
                    advancing ||
                    Boolean(selected) ||
                    parentMutationBusy
                  }
                  onClick={() => onComplete?.()}
                >
                  {advancing ? 'Continuing…' : 'Continue'}
                </Button>
              </Stack>
            )}
          </>
        )}
        {selected &&
          permissions.view &&
          (selected.action === 'view' ? (
            <DocumentReviewDialog
              summary={selected.summary}
              requirement={selected.requirement}
              readOnly={historical || selected.readOnly === true}
              disabled={disabled || query.isFetching || advancing}
              permissions={permissions}
              onClose={() => setSelected(null)}
            />
          ) : selected.action === 'physicalReceipt' ? (
            <DocumentPhysicalReceiptDialog
              documentName={selected.requirement.name}
              target={{
                applicationId,
                stageInstanceId: stage.id,
                code: selected.requirement.code,
                concurrencyStamp: summary?.concurrencyStamp ?? selected.summary.concurrencyStamp,
              }}
              canSubmit={Boolean(
                permissions.original && !readOnly && !disabled && !query.isFetching &&
                !query.isError && !advancing && !parentMutationBusy &&
                summary?.requirements.find((row) => row.code === selected.requirement.code)
                  ?.canRecordPhysicalReceipt
              )}
              onClose={() => setSelected(null)}
            />
          ) : (
            <DocumentActionDialog
              action={selected.action}
              summary={selected.summary}
              requirement={selected.requirement}
              canSubmit={
                !disabled &&
                !query.isFetching &&
                !advancing &&
                getDocumentReviewActions(
                  selected.requirement,
                  permissions,
                  historical || selected.readOnly === true,
                  selected.summary.policy?.allowWaivers === true
                ).includes(selected.action)
              }
              onClose={() => setSelected(null)}
              onSuccess={() => {
                if (selected.action === 'upload') setUploadedCode(selected.requirement.code);
                setSelected(null);
              }}
            />
          ))}
      </Stack>
    </Card>
  );
}

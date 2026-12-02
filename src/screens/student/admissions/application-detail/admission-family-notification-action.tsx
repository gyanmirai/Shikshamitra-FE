'use client';

import type { AdmissionFamilyNotificationKind } from 'src/redux/student/admissions/admission-family-notifications-api';

import { useRef, useState } from 'react';
import { Label } from 'src/components/label';
import { Stack, Button } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { StudentFeedback } from 'src/components/student-feedback';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useGetAdmissionFamilyNotificationsQuery } from 'src/redux/student/admissions/admission-family-notifications-api';

import { familyEmailAction } from './admission-family-notification-model';
import { useAdmissionFamilyNotificationCommand } from './use-admission-family-notification-command';
import { AdmissionFamilyNotificationConfirmation } from './admission-family-notification-confirmation';

import type { AdmissionFamilyEmailAction } from './admission-family-notification-model';

const titles = {
  decision: 'Decision Email',
  'document-reminder': 'Document Reminder',
} satisfies Record<AdmissionFamilyNotificationKind, string>;

const statusLabels: Record<string, string> = {
  PendingApproval: 'Pending Approval',
  PartiallyFailed: 'Partially Failed',
};

type Target = {
  recipient?: string;
  stamp: string;
  campaignId?: string;
  status?: string;
  action?: AdmissionFamilyEmailAction['kind'];
};

export function AdmissionFamilyNotificationAction({
  applicationId,
  concurrencyStamp,
  kind,
  disabled = false,
}: {
  applicationId: string;
  concurrencyStamp: string;
  kind: AdmissionFamilyNotificationKind;
  disabled?: boolean;
}) {
  const [openTarget, setOpenTarget] = useState<Target>();
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const query = useGetAdmissionFamilyNotificationsQuery(applicationId, {
    refetchOnMountOrArgChange: true,
  });
  const runCommand = useAdmissionFamilyNotificationCommand(applicationId, kind, query.refetch);
  const context = query.isError ? undefined : query.currentData;
  const isDecision = kind === 'decision';
  const title = titles[kind];
  const recipient = (isDecision ? context?.decisionRecipient : context?.documentReminderRecipient)
    ?.trim() || undefined;
  const stamp = context?.concurrencyStamp || concurrencyStamp;
  const campaign = isDecision ? context?.decisionCampaign : context?.documentReminderCampaign;
  const canPrepare = Boolean(
    recipient &&
      stamp &&
      (isDecision ? context?.canPrepareDecision : context?.canPrepareDocumentReminder)
  );
  const canReview = Boolean(campaign?.campaignId);
  const action = familyEmailAction({
    title, recipient, campaign, canPrepare, canApprove: context?.canApprove, canPublish: context?.canPublish,
  });
  const target: Target = {
    recipient, stamp, campaignId: campaign?.campaignId, status: campaign?.status, action: action?.kind,
  };
  const matchesTarget =
    openTarget?.stamp === target.stamp &&
    openTarget?.recipient === target.recipient &&
    openTarget?.campaignId === target.campaignId &&
    openTarget?.status === target.status &&
    openTarget?.action === target.action;
  const canAct = !disabled && !query.isFetching && matchesTarget;
  const failedStatus = query.error && 'status' in query.error ? query.error.status : undefined;
  const canRetryRead = query.isError && !query.isFetching &&
    failedStatus !== 401 && failedStatus !== 403 && failedStatus !== 404;

  const confirm = async () => {
    if (!action || !canAct || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await runCommand(action.kind, stamp, target.campaignId);
      setOpenTarget(undefined);
    } catch (error) {
      shikshaMitraToast.error({
        message: parseApiProblemDetail(error).detail || 'Unable to update this email. Try again.',
      });
      await query.refetch();
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  };

  const status = campaign?.status ? statusLabels[campaign.status] ?? campaign.status : undefined;
  return (
    <>
      {canRetryRead && (
        <StudentFeedback
          notificationKey="admission-family-email-context"
          scopeKey={applicationId}
          presentation="inline"
          severity="error"
          role="alert"
          aria-label={isDecision ? 'Decision email details' : 'Document reminder details'}
          action={<Button size="small" onClick={() => query.refetch()}>Retry</Button>}
        >
          {isDecision ? 'Could not load the decision email details.' : 'Could not load the document reminder details.'}
        </StudentFeedback>
      )}
      {(canPrepare || canReview) && (
        <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
          <Button
            type="button"
            size="small"
            color="inherit"
            variant="outlined"
            disabled={disabled || query.isFetching}
            startIcon={<Iconify icon="mdi:email-outline" />}
            onClick={() => {
              setOpenTarget(target);
              if (canReview) query.refetch();
            }}
          >
            {canReview ? `Review ${title}` : `Prepare ${title}`}
          </Button>
          {status && <Label role="status">{status}</Label>}
        </Stack>
      )}
      {openTarget && (
        <AdmissionFamilyNotificationConfirmation
          title={openTarget.campaignId ? `Review ${title}` : `Prepare ${title}`}
          recipient={recipient}
          campaign={campaign}
          status={status}
          action={matchesTarget ? action : undefined}
          busy={busy}
          disabled={!canAct}
          targetChanged={!matchesTarget}
          onClose={() => setOpenTarget(undefined)}
          onConfirm={confirm}
        />
      )}
    </>
  );
}

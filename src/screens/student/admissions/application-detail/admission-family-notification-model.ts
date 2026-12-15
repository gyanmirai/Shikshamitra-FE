import type { AdmissionFamilyCampaign } from 'src/redux/student/admissions/admission-family-notifications-api';

type ActionKind = 'prepare' | 'retry' | 'requestApproval' | 'approve' | 'publish';

export type AdmissionFamilyEmailAction = {
  kind: ActionKind;
  label: string;
  icon: string;
  description: string;
};

type ActionContext = {
  title: string;
  recipient?: string;
  campaign?: AdmissionFamilyCampaign | null;
  canPrepare: boolean;
  canApprove?: boolean;
  canPublish?: boolean;
};

export function familyEmailAction({
  title, recipient, campaign, canPrepare, canApprove, canPublish,
}: ActionContext): AdmissionFamilyEmailAction | undefined {
  if (!campaign) {
    return canPrepare ? {
      kind: 'prepare',
      label: `Prepare ${title}`,
      icon: 'mdi:email-outline',
      description: 'Prepare an email for staff review. Sending requires a separate action.',
    } : undefined;
  }

  if (!recipient || !campaign.subject || !campaign.body) return undefined;
  if (campaign.canRetry && canPrepare) {
    return {
      kind: 'retry',
      label: 'Prepare Retry',
      icon: 'mdi:email-outline',
      description: 'Prepare a new email for staff review. Sending requires a separate action.',
    };
  }
  if (campaign.status === 'Draft' && campaign.requiresApproval) {
    return canPrepare ? {
      kind: 'requestApproval',
      label: 'Request Approval',
      icon: 'mdi:check',
      description: 'Submit this draft for approval before it can be sent.',
    } : undefined;
  }
  if (canApprove && campaign.status === 'PendingApproval') {
    return {
      kind: 'approve',
      label: 'Approve Email',
      icon: 'mdi:check',
      description: 'Approve this email for a separate sending step.',
    };
  }
  if (canPublish && (campaign.status === 'Approved' || campaign.status === 'Draft')) {
    return {
      kind: 'publish',
      label: 'Send Email',
      icon: 'mdi:send-outline',
      description: 'Communication will apply the school’s approval and delivery settings.',
    };
  }
  return undefined;
}

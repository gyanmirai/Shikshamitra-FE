import type { AdmissionFamilyNotificationKind } from 'src/redux/student/admissions/admission-family-notifications-api';

import { useRef } from 'react';
import { usePrepareAdmissionFamilyNotificationMutation } from 'src/redux/student/admissions/admission-family-notifications-api';
import {
  useApproveCommunicationCampaignMutation,
  usePublishCommunicationCampaignMutation,
  useRequestCommunicationCampaignApprovalMutation,
} from 'src/redux/communication/communicationApi';

import type { AdmissionFamilyEmailAction } from './admission-family-notification-model';

type PreparationKey = { stamp: string; retryCampaignId?: string; key: string };

export function useAdmissionFamilyNotificationCommand(
  applicationId: string,
  kind: AdmissionFamilyNotificationKind,
  refresh: () => PromiseLike<unknown>
) {
  const preparation = useRef<PreparationKey | undefined>(undefined);
  const [prepare] = usePrepareAdmissionFamilyNotificationMutation();
  const [approve] = useApproveCommunicationCampaignMutation();
  const [publish] = usePublishCommunicationCampaignMutation();
  const [requestApproval] = useRequestCommunicationCampaignApprovalMutation();

  return async (action: AdmissionFamilyEmailAction['kind'], stamp: string, campaignId?: string) => {
    if (action === 'prepare' || action === 'retry') {
      const retryCampaignId = action === 'retry' ? campaignId : undefined;
      if (preparation.current?.stamp !== stamp || preparation.current.retryCampaignId !== retryCampaignId) {
        preparation.current = { stamp, retryCampaignId, key: crypto.randomUUID() };
      }
      await prepare({
        applicationId,
        kind,
        input: { concurrencyStamp: stamp, idempotencyKey: preparation.current.key, retryCampaignId },
      }).unwrap();
      preparation.current = undefined;
    } else if (campaignId) {
      const command = { approve, publish, requestApproval }[action];
      await command(campaignId).unwrap();
      await refresh();
    }
  };
}

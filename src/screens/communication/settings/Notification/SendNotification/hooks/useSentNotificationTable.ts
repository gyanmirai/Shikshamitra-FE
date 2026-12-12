'use client';

import type { RootState } from 'src/redux/store';
import type { CommunicationCampaignDto } from 'src/redux/communication/communicationTypes';
import type { INotification } from 'src/screens/communication/NotificationHistory/type';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useBoolean } from 'src/hooks/use-boolean';
import { channelLabel } from 'src/redux/communication/communicationMappers';
import { DeliveryStatus } from 'src/enums/notification-delivery-status';
import {
  CommunicationCampaignStatus,
  CommunicationImportanceLevel,
} from 'src/redux/communication/communicationTypes';
import { useGetSentNotificationHistoryQuery } from 'src/redux/communication/setting/importanceLevel';

function campaignDeliveryStatus(campaign: CommunicationCampaignDto) {
  if (campaign.status === CommunicationCampaignStatus.Cancelled) return DeliveryStatus.Skipped;
  if (campaign.failedCount > 0) return DeliveryStatus.Failed;
  if (campaign.deliveredCount > 0) return DeliveryStatus.Delivered;
  return campaign.status === CommunicationCampaignStatus.Sent
    ? DeliveryStatus.Sent
    : DeliveryStatus.Queued;
}

/**
 * Custom Hook: useSentNotificationTable
 * Responsibilities:
 * - Fetching sent notification history data
 * - Managing dialog state for viewing notification details
 * - Managing selected notification state for the detail view
 */
export const useSentNotificationTable = () => {
  const viewNotificationDialog = useBoolean(false);
  const [selectedNotification, setSelectedNotification] = useState<INotification | null>(null);

  const academicYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const { currentData: notificationData, isFetching: isLoading } =
    useGetSentNotificationHistoryQuery(academicYearId ? { academicYearId } : undefined, {
      skip: !academicYearId,
    });

  return {
    notificationData: notificationData?.items
      .filter(
        (campaign: CommunicationCampaignDto) =>
          campaign.status >= CommunicationCampaignStatus.Queued
      )
      .map((campaign: CommunicationCampaignDto) => ({
        id: campaign.id,
        dateTime: campaign.publishedAt ?? campaign.scheduledAt ?? '',
        title: campaign.title,
        subject: campaign.subject ?? '',
        body: campaign.body,
        category: campaign.campaignType,
        sentBy: '—',
        recipients: campaign.recipientCount,
        channels: campaign.channels.map(channelLabel),
        importanceLevel: CommunicationImportanceLevel[campaign.importanceLevel],
        priorityName: campaign.priorityName,
        status: campaignDeliveryStatus(campaign),
        totalRecipients: campaign.recipientCount,
        delivered: campaign.deliveredCount,
        opened: 0,
        failed: campaign.failedCount,
      })),
    isLoading,
    viewNotificationDialog,
    selectedNotification,
    setSelectedNotification,
  };
};

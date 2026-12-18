import type { CommunicationDeliveryPerformance } from 'src/redux/communication/communicationTypes';

import dayjs from 'dayjs';
import { communicationPaths } from 'src/constants/comminication-menu';
import {
  CommunicationChannelType,
  CommunicationDeliveryOutcome,
} from 'src/redux/communication/communicationTypes';

export function formatDeliveryPeriod({
  fromDate,
  toDate,
}: Pick<CommunicationDeliveryPerformance, 'fromDate' | 'toDate'>) {
  const from = dayjs(fromDate);
  const to = dayjs(toDate);
  return `${from.format(from.year() === to.year() ? 'D MMM' : 'D MMM YYYY')} – ${to.format('D MMM YYYY')}`;
}

export function deliveryShare(count: number, total: number): number | null {
  return total > 0 ? (count / total) * 100 : null;
}

export function deliveryHistoryHref(
  { fromDate, toDate }: Pick<CommunicationDeliveryPerformance, 'fromDate' | 'toDate'>,
  outcome?: CommunicationDeliveryOutcome,
  channel?: CommunicationChannelType
) {
  const params = new URLSearchParams({ fromDate, toDate });
  if (outcome !== undefined) params.set('outcome', String(outcome));
  if (channel !== undefined) params.set('channel', String(channel));
  return `${communicationPaths.history}?${params.toString()}`;
}

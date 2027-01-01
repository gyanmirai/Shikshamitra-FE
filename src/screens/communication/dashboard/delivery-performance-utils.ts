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

export const communicationActivityMaxDays = 93;

export type CommunicationActivityRange = Pick<
  CommunicationDeliveryPerformance,
  'fromDate' | 'toDate'
>;

export function isCommunicationActivityRange(range: CommunicationActivityRange): boolean {
  const { fromDate, toDate } = range;
  const from = dayjs.utc(fromDate);
  const to = dayjs.utc(toDate);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(fromDate) &&
    /^\d{4}-\d{2}-\d{2}$/.test(toDate) &&
    from.isValid() &&
    to.isValid() &&
    from.format('YYYY-MM-DD') === fromDate &&
    to.format('YYYY-MM-DD') === toDate &&
    fromDate !== '0001-01-01' &&
    toDate !== '9999-12-31' &&
    to.diff(from, 'day') >= 0 &&
    to.diff(from, 'day') < communicationActivityMaxDays
  );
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

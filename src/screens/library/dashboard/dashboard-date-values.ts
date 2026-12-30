import type { LibrarySchoolDateEvidence } from 'src/redux/library/read-date-types';
import type { LibraryDashboardOverview } from 'src/redux/library/library-adapters';
import type { LibraryOverdueClassification } from 'src/redux/library/member-statistics-types';

import { fNumber } from 'src/utils/format-number';

import { loanAsOfDate } from '../circulation/loan-read-query';

export const metric = (value: number | null | undefined) =>
  value == null ? 'Unavailable' : fNumber(value);
export const rate = (value: number | null | undefined) =>
  value == null ? 'Unavailable' : `${fNumber(value)}%`;

export const hasSchoolDay = (value?: LibrarySchoolDateEvidence) =>
  Boolean(loanAsOfDate(value?.schoolAsOfDate)) &&
  (value?.schoolDateSource === 'ConfirmedLibraryClock' ||
    value?.schoolDateSource === 'ExplicitSchoolDate');
export const hasOverdueDay = (value?: LibraryOverdueClassification) =>
  Boolean(loanAsOfDate(value?.overdueAsOfDate)) &&
  (value?.overdueDateSource === 'ConfirmedLibraryClock' ||
    value?.overdueDateSource === 'ExplicitSchoolDate');
export const completeOverdue = (value?: LibraryOverdueClassification) =>
  hasOverdueDay(value) &&
  value?.overdueClassificationAvailable === true &&
  value.unknownDueDateCount === 0;

export function overdueValue(count: number | null, evidence?: LibraryOverdueClassification) {
  if (completeOverdue(evidence)) return metric(count);
  if (count == null && hasOverdueDay(evidence)) return 'Unavailable';
  return hasOverdueDay(evidence) && evidence?.overdueClassificationAvailable === false
    ? `${fNumber(count)} confirmed`
    : 'Not classified';
}
export function movementValue(
  overview: LibraryDashboardOverview | undefined,
  period: 'today' | 'week'
) {
  if (!overview || !hasSchoolDay(overview)) return 'Not classified';
  const { circulation } = overview;
  const issued = period === 'today' ? circulation.issuesToday : circulation.issuesThisWeek;
  const returned = period === 'today' ? circulation.returnsToday : circulation.returnsThisWeek;
  if (issued == null || returned == null) return 'Unavailable';
  const value = issued + returned;
  const complete = overview?.unknownIssueDateCount === 0 && overview?.unknownReturnDateCount === 0;
  return `${fNumber(value)}${complete ? '' : ' confirmed'}`;
}

import type { CpdPeriod } from 'src/redux/hr/school-cpd-api';

import {
  ClaimKind, ClaimStatus, CreditDomain, DeliveryMode, CreditChannel,
} from 'src/redux/hr/teacher-performance-pilot-api';

import type { PilotField } from '../pilot/teacher-pilot-ui';

const option = (value: string | number, label: string) => ({ value: String(value), label });

export const domainOptions = [
  option(CreditDomain.Ethics, 'Core values and ethics'),
  option(CreditDomain.KnowledgeAndPractice, 'Knowledge and practice'),
  option(CreditDomain.ProfessionalGrowth, 'Professional growth and development'),
];
export const modeOptions = [
  option(DeliveryMode.InPerson, 'In person'), option(DeliveryMode.Online, 'Online'),
  option(DeliveryMode.Blended, 'Blended'), option(DeliveryMode.Contribution, 'Prescribed contribution'),
];
export const channelOptions = [
  option(CreditChannel.BoardGovernment, 'Board or government'),
  option(CreditChannel.SchoolComplex, 'School or school complex'),
  option(CreditChannel.LocalOnly, 'Local record'),
];
export const booleanOptions = [option('true', 'Yes'), option('false', 'No')];
export const creditStatuses: Record<ClaimStatus, string> = {
  [ClaimStatus.Draft]: 'Draft',
  [ClaimStatus.Submitted]: 'Needs review',
  [ClaimStatus.NeedsCorrection]: 'Returned for correction',
  [ClaimStatus.Rejected]: 'Rejected',
  [ClaimStatus.Verified]: 'Credited',
  [ClaimStatus.Reversed]: 'Credit reversed',
};

export const formatPeriod = (period: CpdPeriod) =>
  `${period.boardName} · ${period.startsOn} to ${period.endsOn}`;

export const periodOptions = (periods: CpdPeriod[]) =>
  periods.map((period) => option(period.id, formatPeriod(period)));

export const activityFields: PilotField[] = [
  { name: 'activity', label: 'Activity', required: true, maxLength: 160 },
  { name: 'provider', label: 'Provider', required: true, maxLength: 160 },
  { name: 'sessionReference', label: 'Event reference', maxLength: 160 },
  { name: 'completedOn', label: 'Completed on', type: 'date', required: true },
  { name: 'mode', label: 'Delivery mode', options: modeOptions, required: true },
  {
    name: 'minutes', label: 'Actual minutes', type: 'number', required: true,
    visible: (values) => Number(values.mode) !== DeliveryMode.Contribution,
  },
  { name: 'evidenceReference', label: 'School-held evidence reference', maxLength: 160 },
];

export function activityBody(values: Record<string, string>) {
  const mode = Number(values.mode);
  return {
    activity: values.activity,
    provider: values.provider,
    sessionReference: values.sessionReference,
    completedOn: values.completedOn,
    mode,
    kind: mode === DeliveryMode.Contribution ? ClaimKind.PrescribedContribution : ClaimKind.Attendance,
    minutes: mode === DeliveryMode.Contribution ? null : Number(values.minutes),
    evidenceReference: values.evidenceReference,
  };
}

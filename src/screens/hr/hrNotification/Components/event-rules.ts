import type { EventChange, HrNotificationEvent } from 'src/redux/hr/hr-notification-events-api';

// The server decides the final recipients. These lines describe them for the person choosing.
const eventText: Record<string, [label: string, recipients: string]> = {
  'HR.Leave.Submitted': [
    'Leave request submitted',
    'Eligible reporting managers and school administrators',
  ],
  'HR.Leave.PendingReminder': [
    'Leave request still waiting two days before it starts',
    'Eligible reporting managers and school administrators',
  ],
  'HR.Leave.Approved': ['Leave approved', 'The staff member'],
  'HR.Leave.Rejected': ['Leave rejected', 'The staff member'],
  'HR.Leave.Cancelled': ['Leave cancelled by someone else', 'The staff member'],
  'HR.LeaveCredit.ReviewRequested': [
    'Leave credit waiting for review',
    'Authorized leave credit reviewers',
  ],
  'HR.LeaveCredit.Approved': ['Leave credit approved', 'The staff member'],
  'HR.LeaveCredit.Declined': ['Leave credit declined', 'The staff member'],
  'HR.Payroll.ApprovalRequested': [
    'Payroll ready for review',
    'The payroll approver or section reviewers',
  ],
  'HR.Payroll.Approved': ['Payroll approved', 'The person who submitted it'],
  'HR.Payroll.Returned': ['Payroll returned', 'The person who submitted it'],
  'HR.Payslip.Issued': ['Payslip issued', 'The staff member'],
  'HR.Payslip.Corrected': ['Corrected payslip issued', 'The staff member'],
  'HR.PayslipCorrection.ApprovalRequested': [
    'Payslip correction waiting for approval',
    'The payroll approver',
  ],
  'HR.ExitCorrection.Requested': [
    'Exit correction waiting for a decision',
    'Staff who may decide it',
  ],
  'HR.ExitCorrection.Decided': ['Exit correction decided', 'The person who requested it'],
  'HR.Onboarding.Submitted': ['Staff application submitted', 'School-wide onboarding reviewers'],
  'HR.Appraisal.Published': ['Appraisal published', 'The staff member'],
};

export function eventInfo(event: Pick<HrNotificationEvent, 'eventKey' | 'sampleSubject'>) {
  const [name, audience] = eventText[event.eventKey] ?? [
    event.sampleSubject,
    'Eligible recipients',
  ];
  return { name, audience };
}

export function deliveryChoice({ enabled, emailEnabled }: EventChange) {
  if (!enabled) return 'Off';
  return emailEnabled ? 'In app + email' : 'In app';
}

export type Drafts = Record<string, EventChange>;

export function applyChoices(
  drafts: Drafts,
  events: HrNotificationEvent[],
  choice: Partial<Pick<EventChange, 'enabled' | 'emailEnabled'>>
) {
  const next = { ...drafts };
  events.forEach((event) => {
    const { eventKey, concurrencyStamp } = event;
    const current = drafts[eventKey] ?? event;
    const enabled = choice.enabled ?? current.enabled;
    const emailEnabled =
      enabled && event.supportsEmail && (choice.emailEnabled ?? current.emailEnabled);
    if (enabled === event.enabled && emailEnabled === event.emailEnabled) delete next[eventKey];
    else next[eventKey] = { eventKey, concurrencyStamp, enabled, emailEnabled };
  });
  return next;
}

export const filters = [
  { value: 'all', label: 'All events' },
  { value: 'email', label: 'Email on' },
  { value: 'inApp', label: 'In app only' },
  { value: 'off', label: 'Off' },
];

export function matches(event: HrNotificationEvent, filter: string, search: string) {
  const { name, audience } = eventInfo(event);
  const state = !event.enabled ? 'off' : event.emailEnabled ? 'email' : 'inApp';
  return (
    (filter === 'all' || filter === state) &&
    [name, audience, event.category].some((text) =>
      text.toLowerCase().includes(search.trim().toLowerCase())
    )
  );
}

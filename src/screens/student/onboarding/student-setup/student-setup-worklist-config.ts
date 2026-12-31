import type { LabelColor } from 'src/components/label';
import type { StudentOnboardingStatus } from 'src/redux/student/onboarding/student-onboarding-types';

import { studentSetupStatusMeta } from './student-setup-summary';
import { onboardingCaseStage, type OnboardingItemStatus } from './student-onboarding-model';

export const studentSetupStatusOptions: Array<{
  value: string;
  statuses: StudentOnboardingStatus[];
  label: string;
  color: LabelColor;
}> = [
  {
    value: '1',
    statuses: [0, 1, 6],
    ...studentSetupStatusMeta['to-prepare'],
  },
  {
    value: '3',
    statuses: [3],
    ...studentSetupStatusMeta['action-required'],
  },
  {
    value: '2',
    statuses: [2],
    ...studentSetupStatusMeta['ready-to-activate'],
  },
  {
    value: '4',
    statuses: [4],
    ...studentSetupStatusMeta.completed,
  },
];

export const activeStudentSetupStatuses = studentSetupStatusOptions.flatMap(
  ({ statuses }) => statuses
);
export const cancelledStudentSetupStatus = 5;

export const getStudentSetupWorklistStatus = (status: OnboardingItemStatus) =>
  studentSetupStatusOptions.find(({ statuses }) =>
    statuses.some((value) => onboardingCaseStage[value] === status)
  ) ?? { label: 'Cancelled', color: 'default' as const };

export const studentSetupSortFields: Record<string, string> = {
  studentName: 'StudentName',
  placement: 'Placement',
  divisionTask: 'Placement',
  rollNumberTask: 'RollNumber',
  ownerName: 'OwnerName',
  statusLabel: 'SetupStatus',
};

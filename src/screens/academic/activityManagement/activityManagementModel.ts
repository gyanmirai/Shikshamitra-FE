import type { Dayjs } from 'dayjs';

import dayjs from 'dayjs';

export enum ActivityCategory {
  ACADEMIC = 'Academic',
  SPORTS = 'Sports',
  CULTURAL = 'Cultural',
  CLUB = 'Club',
  VOLUNTEER = 'Volunteer',
}
type ActivityStatus = 'Scheduled' | 'Active' | 'Completed';

export interface Activity {
  id: number;
  activityName: string;
  category: ActivityCategory;
  status: ActivityStatus;
  startDate: Dayjs | null;
  endDate: Dayjs | null;
}

export const initialActivities: Activity[] = [
  {
    id: 1,
    activityName: 'Math Club',
    category: ActivityCategory.ACADEMIC,
    status: 'Completed',
    startDate: dayjs('2024-10-28'),
    endDate: dayjs('2024-11-04'),
  },
  {
    id: 2,
    activityName: 'Basketball Team',
    category: ActivityCategory.SPORTS,
    status: 'Active',
    startDate: dayjs('2024-12-01'),
    endDate: dayjs('2024-12-03'),
  },
  {
    id: 3,
    activityName: 'Drama Society',
    category: ActivityCategory.CULTURAL,
    status: 'Scheduled',
    startDate: dayjs('2024-12-10'),
    endDate: dayjs('2024-12-11'),
  },
];

export const getActivityStatus = (
  startDate: Dayjs | null,
  endDate: Dayjs | null
): ActivityStatus => {
  const now = dayjs();
  if (!startDate) return 'Scheduled';

  if (startDate.isAfter(now)) return 'Scheduled';

  if (endDate && endDate.isBefore(now)) return 'Completed';

  return 'Active';
};

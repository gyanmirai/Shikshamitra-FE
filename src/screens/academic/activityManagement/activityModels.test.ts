import dayjs from 'dayjs';
import { it, expect } from 'vitest';

import { INITIAL_GROUPS } from './dynamicGroupModel';
import { getActivityStatus, initialActivities } from './activityManagementModel';

it('identifies exactly one row for each activity or group edit and deletion', () => {
  [INITIAL_GROUPS, initialActivities].forEach((rows) => {
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
  });
});

it('distinguishes scheduled, active and completed activities', () => {
  const past = dayjs().subtract(2, 'day');
  const future = dayjs().add(1, 'day');
  expect(getActivityStatus(null, null)).toBe('Scheduled');
  expect(getActivityStatus(future, null)).toBe('Scheduled');
  expect(getActivityStatus(past, null)).toBe('Active');
  expect(getActivityStatus(past, future)).toBe('Active');
  expect(getActivityStatus(past, past.add(1, 'day'))).toBe('Completed');
});

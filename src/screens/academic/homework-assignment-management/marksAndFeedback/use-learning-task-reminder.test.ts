import { it, vi, expect, describe } from 'vitest';

import { getPendingReminderRecipients } from './use-learning-task-reminder';

vi.mock('src/components/academic-notification-action', () => ({}));

describe('getPendingReminderRecipients', () => {
  it('includes each eligible pending student only once', () => {
    const studentId = '11111111-1111-1111-1111-111111111111';
    const secondStudentId = '22222222-2222-2222-2222-222222222222';

    expect(
      getPendingReminderRecipients([
        { id: '1', studentId, studentName: 'Asha', status: 0 },
        { id: '2', studentId, studentName: 'Asha', status: '0' },
        { id: '3', studentId: secondStudentId, studentName: 'Dev', status: 0 },
        { id: '4', studentId: '33333333-3333-3333-3333-333333333333', status: 4 },
        { id: '5', studentId: '44444444-4444-4444-4444-444444444444', status: 0, isLateJoiner: true },
        { id: '6', studentId: 'invalid', status: 0 },
        { id: '7', studentId: '55555555-5555-5555-5555-555555555555', status: null },
      ])
    ).toEqual([
      { studentId, studentName: 'Asha' },
      { studentId: secondStudentId, studentName: 'Dev' },
    ]);
  });
});

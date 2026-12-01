import { it, expect, describe } from 'vitest';

import {
  reviewSlotAssignment,
  isDefinitiveSlotAssignmentFailure,
} from './assessment-slot-assignment-model';

const bookedCandidate = {
  applicationId: 'app-1',
  stageInstanceId: 'stage-1',
  concurrencyStamp: 'fresh-stamp',
  applicantName: 'First student',
  applicationNumber: 'APP-1',
  admissionOfferingId: 'offering',
  workflowStageDefinitionId: 'definition',
};
const unrelatedCandidate = {
  ...bookedCandidate,
  applicationId: 'app-2',
  stageInstanceId: 'stage-2',
};
const preview = {
  availableCount: 10,
  proposedBookings: [unrelatedCandidate, bookedCandidate],
} as const;

describe('assessment slot assignment review', () => {
  it('uses only explicitly selected applicants with the current preview stamps', () => {
    const review = reviewSlotAssignment([bookedCandidate], preview, 'exam');

    expect(review).toEqual({
      bookings: [
        { applicationId: 'app-1', stageInstanceId: 'stage-1', concurrencyStamp: 'fresh-stamp' },
      ],
      error: '',
    });
  });

  it('blocks confirmation instead of silently booking part of the selection', () => {
    const rows = [bookedCandidate, unrelatedCandidate];
    const full = reviewSlotAssignment(rows, { ...preview, availableCount: 1 }, 'exam');
    const ineligible = reviewSlotAssignment(
      rows,
      { ...preview, proposedBookings: [bookedCandidate] },
      'exam'
    );

    expect(full.bookings).toHaveLength(0);
    expect(full.error).toContain('Only 1 seat');
    expect(ineligible.bookings).toHaveLength(0);
    expect(ineligible.error).toContain('1 of 2');
  });

  it('requires distinct appointment times for individual interviews', () => {
    const startsAt = '2026-12-05T09:00:00+05:30';
    const interview = {
      ...preview,
      proposedBookings: [bookedCandidate, unrelatedCandidate].map((row) => ({
        ...row,
        slotStartsAt: startsAt,
      })),
    };

    expect(
      reviewSlotAssignment([bookedCandidate], interview, 'individualInterview').bookings[0]
    ).toHaveProperty('slotStartsAt', startsAt);
    expect(
      reviewSlotAssignment([bookedCandidate, unrelatedCandidate], interview, 'individualInterview')
        .bookings
    ).toHaveLength(0);
  });

  it('only drops the confirmation payload when a rejection is definitive', () => {
    expect(isDefinitiveSlotAssignmentFailure({ status: 409 })).toBe(true);
    expect(isDefinitiveSlotAssignmentFailure({ status: 408 })).toBe(false);
    expect(isDefinitiveSlotAssignmentFailure({ status: 503 })).toBe(false);
    expect(isDefinitiveSlotAssignmentFailure({ status: 'FETCH_ERROR' })).toBe(false);
  });
});

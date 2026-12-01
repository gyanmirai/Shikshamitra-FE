import type { AssessmentRosterItem } from 'src/redux/student/admissions/admission-assessment-roster-api';
import type {
  AssessmentSessionType,
  AssessmentBookingPreview,
  AssessmentSelectedBooking,
} from 'src/redux/student/admissions/admission-assessment-types';

import { studentBookingKey } from './assessment-student-booking-model';

export const assessmentSlotPageSize = 25;

export function reviewSlotAssignment(
  rows: Pick<AssessmentRosterItem, 'applicationId' | 'stageInstanceId'>[],
  preview: Pick<AssessmentBookingPreview, 'availableCount'> & {
    proposedBookings: Readonly<AssessmentBookingPreview['proposedBookings']>;
  },
  assessmentType: AssessmentSessionType
): { bookings: AssessmentSelectedBooking[]; error: string } {
  const selected = new Set(rows.map(studentBookingKey));
  if (!rows.length || selected.size !== rows.length) {
    return { bookings: [], error: 'Select distinct students to assign.' };
  }
  if (rows.length > preview.availableCount) {
    const unit = assessmentType === 'individualInterview' ? 'interview times' : 'seats';
    return { bookings: [], error: `Only ${preview.availableCount} ${unit} are available.` };
  }

  const proposals = new Map(
    preview.proposedBookings.map((candidate) => [studentBookingKey(candidate), candidate])
  );
  const times = new Set<string>();
  const bookings = rows.flatMap((row) => {
    const candidate = proposals.get(studentBookingKey(row));
    if (!candidate?.concurrencyStamp) return [];
    if (assessmentType === 'individualInterview') {
      if (!candidate.slotStartsAt || times.has(candidate.slotStartsAt)) return [];
      times.add(candidate.slotStartsAt);
    }
    return [
      {
        applicationId: row.applicationId,
        stageInstanceId: row.stageInstanceId,
        concurrencyStamp: candidate.concurrencyStamp,
        ...(candidate.slotStartsAt && { slotStartsAt: candidate.slotStartsAt }),
      },
    ];
  });
  return bookings.length === rows.length
    ? { bookings, error: '' }
    : {
        bookings: [],
        error: `Only ${bookings.length} of ${rows.length} selected students can be assigned. Change the slot or student selection.`,
      };
}

export function isDefinitiveSlotAssignmentFailure(failure: unknown) {
  const status =
    failure && typeof failure === 'object' && 'status' in failure ? failure.status : undefined;
  return typeof status === 'number' && status >= 400 && status < 500 && status !== 408;
}

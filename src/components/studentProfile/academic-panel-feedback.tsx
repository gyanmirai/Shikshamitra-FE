import type { AcademicAvailability } from 'src/redux/student/records/student-profile-academic-api';

import { EmptyContent } from 'src/components/empty-content';
import { Alert, Stack, Button, Skeleton } from '@mui/material';

const availabilityMessages: Record<Exclude<AcademicAvailability, 'available'>, string> = {
  noEnrollment: 'No enrollment for this academic year.',
  placementRequired: 'A class and division are required to show academic records.',
  noPublishedTimetable: 'No published timetable for this class and division.',
  electiveSetupRequired:
    'The student’s timetable will be available after their electives are approved.',
  admissionDateRequired: 'An admission date is required to show the student’s examinations.',
};

export function AcademicAccessNotice() {
  return (
    <Alert severity="info">
      You don’t have access to this student’s academic records in this section.
    </Alert>
  );
}

export function AcademicLoading({ label }: { label: string }) {
  return (
    <Stack role="status" aria-label={label} spacing={1.5} sx={{ p: 1 }}>
      <Skeleton width="36%" />
      <Skeleton variant="rounded" height={48} />
      <Skeleton variant="rounded" height={48} />
      <Skeleton variant="rounded" height={48} />
    </Stack>
  );
}

export function AcademicLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" onClick={onRetry}>
          Retry
        </Button>
      }
    >
      Academic records couldn’t be loaded.
    </Alert>
  );
}

export function AcademicAvailabilityNotice({
  availability,
}: {
  availability: Exclude<AcademicAvailability, 'available'>;
}) {
  return <EmptyContent sx={{ py: 3 }} title={availabilityMessages[availability]} />;
}

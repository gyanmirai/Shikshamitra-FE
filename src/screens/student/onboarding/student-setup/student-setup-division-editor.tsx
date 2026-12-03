'use client';

import { Stack, Button } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import { StudentFeedback } from 'src/components/student-feedback';
import { useGetStudentOnboardingPlacementOptionsQuery } from 'src/redux/student/onboarding/student-onboarding-api';

/** Worklist choices are scoped to the row's class. The placement command validates capacity. */
export default function StudentSetupDivisionEditor({
  caseId,
  currentDivisionId,
  studentName,
  classDivisions,
  autoFocus,
  value,
  disabled,
  onChange,
  onBlur,
  error,
}: {
  caseId: string;
  currentDivisionId?: string | null;
  studentName: string;
  classDivisions?: { id: string; name: string }[];
  autoFocus?: boolean;
  value: string;
  disabled: boolean;
  onChange: (value: string | number) => void;
  onBlur: () => void;
  error: boolean;
}) {
  const divisions = useGetStudentOnboardingPlacementOptionsQuery(caseId, {
    skip: classDivisions !== undefined,
    refetchOnMountOrArgChange: true,
  });
  return (
    <Stack spacing={0.5} sx={{ minWidth: 0 }}>
      <ShakingTextField error={error || divisions.isError} animateOnError={false}>
        <CustomSelect
          fullWidth
          label="Division"
          autoFocus={autoFocus}
          multiple={false}
          value={value}
          labelKey="name"
          valueKey="id"
          options={classDivisions ?? divisions.currentData ?? []}
          size="small"
          disabledValues={(divisions.currentData ?? [])
            .filter((division) => division.isFull && division.id !== currentDivisionId)
            .map((division) => division.id)}
          disabledLabel="Full"
          inputProps={{ 'aria-label': `Division for ${studentName}` }}
          onChange={onChange}
          onBlur={onBlur}
          isLoading={divisions.isFetching}
          disabled={disabled || divisions.isFetching || divisions.isError}
          error={error || divisions.isError}
        />
      </ShakingTextField>
      {divisions.isError && (
        <StudentFeedback
          notificationKey="STU-1045"
          presentation="toast"
          severity="error"
          toastAction={
            <Button size="small" disabled={disabled} onClick={() => divisions.refetch()}>
              Retry divisions
            </Button>
          }
        >
          Could not load available divisions.
        </StudentFeedback>
      )}
    </Stack>
  );
}

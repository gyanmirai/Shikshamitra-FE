import { Alert, Stack, Button, Skeleton } from '@mui/material';
import { useGetSeatingWorkspaceQuery } from 'src/redux/transport/seating-api';

import SeatSelectionPanel from './seat-selection-panel';

import type { SeatSelectionDraft } from './seating-model';

type Props = {
  academicYearId: string;
  routeId: string;
  effectiveDate: string;
  pickupStopId?: string;
  dropStopId?: string;
  studentId?: string;
  selections: SeatSelectionDraft[];
  onChange: (selections: SeatSelectionDraft[]) => void;
  onAssignLater: () => void;
  disabled?: boolean;
  showLinkedControl?: boolean;
};

export default function ApprovalSeatPicker({
  academicYearId,
  routeId,
  effectiveDate,
  pickupStopId,
  dropStopId,
  studentId,
  selections,
  onChange,
  onAssignLater,
  disabled,
  showLinkedControl,
}: Props) {
  const query = useGetSeatingWorkspaceQuery(
    { academicYearId, routeId, effectiveDate },
    { refetchOnMountOrArgChange: true }
  );
  if (query.isFetching && !query.currentData) return <Skeleton variant="rounded" height={300} />;
  if (query.isError)
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" onClick={() => query.refetch()}>
            Retry
          </Button>
        }
      >
        Could not load the seat layout.
      </Alert>
    );
  const workspace = query.currentData;
  const matching =
    workspace?.timings.filter((timing) =>
      timing.direction === 'Pickup'
        ? !!pickupStopId && timing.stopIds.includes(pickupStopId)
        : !!dropStopId && timing.stopIds.includes(dropStopId)
    ) ?? [];
  const eligible = matching.filter(
    (timing) =>
      timing.layout &&
      !timing.setupIssue &&
      matching.filter((candidate) => candidate.direction === timing.direction).length === 1
  );
  const primary = eligible[0];
  if (!primary || !workspace?.canEdit)
    return (
      <Alert
        severity="warning"
        action={
          <Button color="inherit" onClick={onAssignLater}>
            Assign later
          </Button>
        }
      >
        Seat assignment is unavailable for the selected date or vehicle. You can approve the request
        and assign seats later.
      </Alert>
    );
  const assignmentId =
    workspace.students.find((student) => student.studentId === studentId)?.assignmentId ?? null;
  return (
    <Stack spacing={1.5}>
      <SeatSelectionPanel
        timings={eligible}
        primary={primary}
        assignmentId={assignmentId}
        selections={selections}
        onChange={onChange}
        disabled={disabled || query.isFetching}
        showLinkedControl={showLinkedControl}
      />
    </Stack>
  );
}

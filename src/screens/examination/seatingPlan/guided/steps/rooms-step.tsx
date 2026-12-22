import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Checkbox from '@mui/material/Checkbox';
import Typography from '@mui/material/Typography';
import FormControlLabel from '@mui/material/FormControlLabel';
import { FormSectionCard } from 'src/components/form-section-card';

import type { GuidedStepProps } from '../types';

export function RoomsStep({ workflow, workspace }: GuidedStepProps) {
  const plan = workflow.selectedPlan;
  if (!plan) return <Alert severity="warning">Choose a seating plan before selecting rooms.</Alert>;

  const selectedCapacity = plan.availableRooms
    .filter((room) => workflow.formik.values.selectedRoomIds.includes(room.roomId))
    .reduce((total, room) => total + room.usableCapacity, 0);
  const remaining = Math.max(0, plan.totalStudents - selectedCapacity);
  const capacitySummary = `${plan.totalStudents} students · ${selectedCapacity} usable seats selected`;
  const divisionNames = new Map(plan.divisions.map((division) => [division.id, division.name]));
  const divisionSummary = plan.divisions
    .map((division) => division.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
    .join(', ');

  return (
    <FormSectionCard
      icon="mdi:door"
      title="Rooms"
      descriptionTooltip="Select rooms for this plan. Disabled seats are excluded from usable capacity. Seat gaps and division assignments can reduce the number of students the selected rooms can accommodate."
    >
      <Stack spacing={1}>
        <Typography variant="body2" color="text.secondary">
          {[workspace.standardName, plan.name, divisionSummary].filter(Boolean).join(' · ')}
        </Typography>
        {remaining > 0 ? (
          <Alert severity="warning">
            {capacitySummary} · {remaining} more needed. Select more rooms to continue.
          </Alert>
        ) : (
          <Typography variant="body2" color="text.secondary">
            {capacitySummary}
          </Typography>
        )}
        {plan.availableRooms.length === 0 ? (
          <Alert severity="error">No rooms are assigned to the subjects in this plan.</Alert>
        ) : (
          <Stack direction="row" flexWrap="wrap" gap={1} useFlexGap>
            {plan.availableRooms.map((room) => {
              const checked = workflow.formik.values.selectedRoomIds.includes(room.roomId);
              const assignedDivisions = (room.divisionIds ?? [])
                .map((id) => divisionNames.get(id))
                .filter(Boolean)
                .join(', ');
              return (
                <FormControlLabel
                  key={room.roomId}
                  control={
                    <Checkbox
                      size="small"
                      checked={checked}
                      name="selectedRoomIds"
                      onChange={() => {
                        const roomIds = checked
                          ? workflow.formik.values.selectedRoomIds.filter(
                              (id) => id !== room.roomId
                            )
                          : [...workflow.formik.values.selectedRoomIds, room.roomId];
                        workflow.formik.setFieldValue('selectedRoomIds', roomIds);
                        if (workflow.formik.values.allocationMode === 'automatic')
                          workflow.resetPreview();
                      }}
                    />
                  }
                  label={
                    <Stack>
                      <Typography variant="subtitle2">{room.roomName}</Typography>
                      {assignedDivisions && (
                        <Typography variant="caption" color="text.secondary">
                          Assigned to {assignedDivisions}
                        </Typography>
                      )}
                      <Typography
                        variant="caption"
                        color={checked ? 'text.primary' : 'text.secondary'}
                      >
                        {room.usableCapacity} usable of {room.capacity} seats
                        {room.disabledSeats ? ` · ${room.disabledSeats} disabled` : ''}
                      </Typography>
                    </Stack>
                  }
                  sx={{
                    m: 0,
                    width: { xs: '100%', sm: 260 },
                    maxWidth: '100%',
                    px: 1,
                    py: 0.5,
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 1.5,
                    bgcolor: checked ? 'action.selected' : 'background.paper',
                  }}
                />
              );
            })}
          </Stack>
        )}
      </Stack>
    </FormSectionCard>
  );
}

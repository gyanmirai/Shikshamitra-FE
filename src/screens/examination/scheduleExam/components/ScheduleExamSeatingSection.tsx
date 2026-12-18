import type { ExaminationSeatingReadinessDto } from 'src/redux/academicAPI/ExaminationApi/ScheduleExamApi/seat-allocation-v2.types';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { DetailField } from 'src/components/detail-view';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Alert, Stack, Button, Divider, Skeleton, Typography } from '@mui/material';

import type { IRoomDetails } from '../type';
import type { SubjectRowItem } from './ScheduleExamScheduleSection';

type Division = { id: string; name: string };

type Props = {
  subjects: SubjectRowItem[];
  divisions: Division[];
  roomDetails: IRoomDetails;
  roomNames: Record<string, string>;
  roomError: boolean;
  retryRooms: () => void;
  seating?: ExaminationSeatingReadinessDto;
  seatingLoading: boolean;
  seatingError: boolean;
  canViewSeating: boolean;
  retrySeating: () => void;
};

function getRoomAllocationSummary(
  subjects: SubjectRowItem[],
  divisions: Division[],
  roomDetails: IRoomDetails
) {
  const entries = subjects
    .filter(
      (subject) => !subject.groupName || (subject.examDate && subject.startTime && subject.endTime)
    )
    .flatMap((subject) =>
      divisions.map((division) => ({
        subject,
        division,
        roomIds: roomDetails[subject.subjectId]?.[division.id]?.roomIds ?? [],
      }))
    );
  const assignedCount = entries.filter((entry) => entry.roomIds.length > 0).length;
  return { entries, assignedCount };
}

function getSeatingStatus(seating: ExaminationSeatingReadinessDto) {
  if (seating.isPublished) return { label: 'Published', color: 'success' } as const;
  if (seating.isReadyToPublish) return { label: 'Ready to publish', color: 'success' } as const;
  if (seating.totalPlanCount === 0) return { label: 'Not started', color: 'default' } as const;
  return { label: 'In progress', color: 'warning' } as const;
}

export function ScheduleExamSeatingSection({
  subjects,
  divisions,
  roomDetails,
  roomNames,
  roomError,
  retryRooms,
  seating,
  seatingLoading,
  seatingError,
  canViewSeating,
  retrySeating,
}: Props) {
  const { entries, assignedCount } = getRoomAllocationSummary(subjects, divisions, roomDetails);
  const total = entries.length;
  const allAssigned = total > 0 && assignedCount === total;
  const seatingStatus = seating && getSeatingStatus(seating);

  return (
    <FormSectionCard
      title="Seating Allocation"
      icon={GlobalIcons.building}
      descriptionTooltip="Room assignments are saved with the exam schedule. Student seating is allocated and published separately."
      titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
      sx={{ boxShadow: 'none', minWidth: 0 }}
    >
      <Stack spacing={1}>
        <Typography variant="body2" color="text.secondary">
          Student seating status
        </Typography>
        {!canViewSeating ? (
          <Typography variant="body2" color="text.secondary">
            Requires seating allocation view access.
          </Typography>
        ) : seatingLoading ? (
          <Skeleton variant="rounded" width={140} height={24} />
        ) : seatingError || !seatingStatus || !seating ? (
          <Alert
            severity="error"
            action={
              <Button size="small" onClick={retrySeating}>
                Try again
              </Button>
            }
          >
            Seating status could not be loaded.
          </Alert>
        ) : (
          <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
            <Label color={seatingStatus.color}>{seatingStatus.label}</Label>
            {seating.totalStudentSeats > 0 && (
              <Typography variant="body2" color="text.secondary">
                {seating.allocatedStudentSeats} of {seating.totalStudentSeats} seats allocated
              </Typography>
            )}
          </Stack>
        )}
      </Stack>
      <Divider />
      <Stack spacing={1}>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          flexWrap="wrap"
        >
          <Typography variant="subtitle2">Room assignments by division</Typography>
          {!roomError && total > 0 && (
            <Label color={allAssigned ? 'success' : assignedCount ? 'warning' : 'default'}>
              {allAssigned ? 'Assigned' : assignedCount ? 'Partially assigned' : 'Not assigned'}
            </Label>
          )}
        </Stack>
        {roomError ? (
          <Alert
            severity="error"
            action={
              <Button size="small" onClick={retryRooms}>
                Try again
              </Button>
            }
          >
            Room assignments could not be loaded.
          </Alert>
        ) : total === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No subject and division room assignments to review.
          </Typography>
        ) : (
          <>
            <Typography variant="body2" color="text.secondary">
              {assignedCount} of {total} subject–division assignments have rooms.
            </Typography>
            <Stack divider={<Divider />} spacing={1.5}>
              {subjects.map((subject) => {
                const subjectEntries = entries.filter(
                  (entry) => entry.subject.subjectId === subject.subjectId
                );
                if (!subjectEntries.length) return null;
                return (
                  <Stack key={subject.subjectId} spacing={1}>
                    <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
                      {subject.subjectName || 'Subject name unavailable'}
                    </Typography>
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                        gap: 2,
                      }}
                    >
                      {subjectEntries.map(({ division, roomIds }) => (
                        <DetailField
                          key={division.id}
                          label={division.name}
                          labelAppearance="standard"
                          value={
                            roomIds.length ? (
                              <Stack spacing={0.5}>
                                {roomIds.map((id) => (
                                  <Box key={id}>{roomNames[id] || 'Room name unavailable'}</Box>
                                ))}
                              </Stack>
                            ) : (
                              <Label color="default">Not assigned</Label>
                            )
                          }
                        />
                      ))}
                    </Box>
                  </Stack>
                );
              })}
            </Stack>
          </>
        )}
      </Stack>
    </FormSectionCard>
  );
}

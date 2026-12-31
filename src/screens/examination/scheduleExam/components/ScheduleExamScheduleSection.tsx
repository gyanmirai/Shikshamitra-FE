import dayjs from 'dayjs';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Divider, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';

export type SubjectRowItem = {
  endTime?: string | dayjs.Dayjs | null;
  examDate?: string | dayjs.Dayjs | null;
  groupName?: string;
  name?: string;
  startTime?: string | dayjs.Dayjs | null;
  subjectId: string;
  subjectName: string;
};

export type DateGroup = {
  dateKey: string;
  dayOfWeek: string;
  formattedDate: string;
  subjects: SubjectRowItem[];
};

type ScheduleExamScheduleSectionProps = {
  dateGroups: DateGroup[];
  subjectCount: number;
};

const getDurationText = (
  startTime?: string | dayjs.Dayjs | null,
  endTime?: string | dayjs.Dayjs | null
) => {
  if (!startTime || !endTime) return null;
  const start = dayjs(startTime);
  const end = dayjs(endTime);
  if (!start.isValid() || !end.isValid()) return null;
  const diffMinutes = end.diff(start, 'minute');
  if (diffMinutes <= 0) return null;
  const hours = Math.floor(diffMinutes / 60);
  const mins = diffMinutes % 60;
  if (hours > 0 && mins > 0) return `${hours} hr ${mins} min`;
  if (hours > 0) return `${hours} hr${hours > 1 ? 's' : ''}`;
  return `${mins} min`;
};

export function ScheduleExamScheduleSection({
  dateGroups,
  subjectCount,
}: ScheduleExamScheduleSectionProps) {
  return (
    <FormSectionCard
      aria-label="Subjects & Schedule"
      title="Subjects & Schedule"
      icon={GlobalIcons.calendar}
      titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
      descriptionTooltip="Scheduled subjects, exam dates, start and end times, and duration."
      sx={{ boxShadow: 'none', minWidth: 0 }}
    >
      {subjectCount === 0 ? (
        <Box>
          <Typography variant="body2" color="text.secondary">
            No subjects have been scheduled for this exam yet.
          </Typography>
        </Box>
      ) : (
        <Box>
          {dateGroups.map((group, groupIndex) => (
            <Box key={group.dateKey}>
              {groupIndex > 0 && <Divider sx={{ my: 1.5 }} />}
              <Box sx={{ pb: 0.5 }}>
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  spacing={1}
                >
                  <Stack direction="row" spacing={0.75} alignItems="center" minWidth={0}>
                    <Iconify
                      icon={GlobalIcons.calendar}
                      width={15}
                      sx={{ color: 'text.secondary', flexShrink: 0 }}
                    />
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}
                    >
                      {group.formattedDate}
                      {group.dayOfWeek ? ` · ${group.dayOfWeek}` : ''}
                    </Typography>
                  </Stack>
                </Stack>
              </Box>

              <Stack divider={<Divider />}>
                {group.subjects.map((subject) => {
                  const duration = getDurationText(subject.startTime, subject.endTime);
                  const hasTime = Boolean(subject.startTime && subject.endTime);

                  return (
                    <Stack
                      key={subject.subjectId || subject.name || subject.subjectName}
                      direction={{ xs: 'column', sm: 'row' }}
                      alignItems={{ xs: 'flex-start', sm: 'center' }}
                      justifyContent="space-between"
                      gap={0.75}
                      sx={{ py: 1, flexWrap: 'wrap' }}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                          {subject.subjectName || '-'}
                        </Typography>
                        {subject.groupName && (
                          <Typography variant="caption" color="text.secondary">
                            Elective group · {subject.groupName}
                          </Typography>
                        )}
                      </Box>

                      {hasTime ? (
                        <Stack
                          direction="row"
                          alignItems="center"
                          spacing={0.75}
                          sx={{ flexWrap: 'wrap' }}
                        >
                          <Iconify
                            icon={GlobalIcons.clock}
                            width={14}
                            height={16}
                            sx={{ color: 'text.secondary' }}
                          />
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}
                          >
                            {dayjs(subject.startTime).format('hh:mm A')} –{' '}
                            {dayjs(subject.endTime).format('hh:mm A')}
                          </Typography>
                          {duration && (
                            <Typography variant="caption" color="text.secondary">
                              · {duration}
                            </Typography>
                          )}
                        </Stack>
                      ) : (
                        <Label color="warning">Time not set</Label>
                      )}
                    </Stack>
                  );
                })}
              </Stack>
            </Box>
          ))}
        </Box>
      )}
    </FormSectionCard>
  );
}

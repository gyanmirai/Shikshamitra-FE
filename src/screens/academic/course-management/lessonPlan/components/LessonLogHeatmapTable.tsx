import type { Ref } from 'react';
import type {
  LessonLogHeatmapRow,
  LessonLogHeatmapPeriod,
} from 'src/redux/academicAPI/CurriculumManagementApi/LessonPlanApi/lesson-log-api';

import { useMemo, useState } from 'react';
import { Label } from 'src/components/label';
import CheckIcon from '@mui/icons-material/Check';
import ScheduleIcon from '@mui/icons-material/Schedule';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import { varAlpha, getSemanticTextStyles } from 'src/theme/styles';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import {
  Box,
  Stack,
  Table,
  Avatar,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  ButtonBase,
  Typography,
  TableContainer,
} from '@mui/material';

import { heatmapStatuses, hasUnspecifiedLeave } from './lesson-log-heatmap-model';
import { periodTime, periodLabel, periodClassName } from '../lessonLogPeriodDisplay';

const excuseLabels = {
  approvedLeave: 'Approved leave',
  approvedMorningLeave: 'Approved morning leave',
  approvedAfternoonLeave: 'Approved afternoon leave',
  confirmedSubstitution: 'Confirmed substitution',
};

const leaveReviewLabels = {
  approvedLeavePartialOverlap: 'Approved leave covers part of this lesson. Review coverage.',
  approvedLeaveIntervalUnavailable: 'Approved leave hours are unavailable. Review coverage.',
};

const statusIcons = {
  logged: CheckIcon,
  missing: ErrorOutlineIcon,
  excused: ShieldOutlinedIcon,
  upcoming: ScheduleIcon,
  unavailable: HelpOutlineIcon,
};

const teacherColumnWidth = { xs: 112, sm: 164, lg: 192 };
const periodColumnWidth = 116;
const teacherColumnSx = {
  position: 'sticky',
  left: 0,
  zIndex: 1,
  bgcolor: 'background.paper',
  width: teacherColumnWidth,
  borderRight: 1,
  borderColor: 'divider',
} as const;

const assignmentSubject = (period: LessonLogHeatmapPeriod) => period.subjectName || 'Assigned subject';
const assignmentId = (period: LessonLogHeatmapPeriod) => JSON.stringify(period.key);

function groupAssignments(rows: LessonLogHeatmapRow[]) {
  return rows.map((row) => {
    const groups = new Map<number | null, LessonLogHeatmapPeriod[]>();
    row.periods.forEach((period) => {
      const number = period.periodNumber ?? null;
      const assignments = groups.get(number);
      if (assignments) assignments.push(period);
      else groups.set(number, [period]);
    });
    return { row, groups };
  });
}

function PeriodDetails({ period, teacher }: { period: LessonLogHeatmapPeriod; teacher: string }) {
  const { title, tone } = heatmapStatuses[period.status];
  return (
    <Stack
      direction="row"
      spacing={0.75}
      useFlexGap
      flexWrap="wrap"
      alignItems="center"
      sx={{ px: 1.25, py: 0.75, borderRadius: 1, bgcolor: 'background.neutral' }}
    >
      <Label color={tone}>{title}</Label>
      <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
        {assignmentSubject(period)}
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
        {[teacher, periodClassName(period), periodLabel(period), periodTime(period)].filter(Boolean).join(' · ')}
      </Typography>
      {period.excuseReason && <Typography variant="caption">{excuseLabels[period.excuseReason]}</Typography>}
      {period.leaveCoverageReviewReason && (
        <Typography variant="caption" color="warning.main">
          {leaveReviewLabels[period.leaveCoverageReviewReason]}
        </Typography>
      )}
      {period.isSubstitution && period.excuseReason !== 'confirmedSubstitution' && (
        <Typography variant="caption">Substitution</Typography>
      )}
    </Stack>
  );
}

type Selection = { teacherId: string; assignmentId: string };

export function LessonLogHeatmapTable({
  rows,
  columns,
  scrollRef,
}: {
  rows: LessonLogHeatmapRow[];
  columns: (number | null)[];
  scrollRef: Ref<HTMLDivElement>;
}) {
  const [selection, setSelection] = useState<Selection>();
  // One index maps each teacher's assignments to their columns for the rendered grid.
  const groupedRows = useMemo(() => groupAssignments(rows), [rows]);
  const selectedRow = rows.find(({ teacherId }) => teacherId === selection?.teacherId);
  const selectedPeriod = selectedRow?.periods.find((period) => assignmentId(period) === selection?.assignmentId);
  const periodsWidth = columns.length * periodColumnWidth;

  return (
    <>
      <TableContainer
        ref={scrollRef}
        tabIndex={0}
        role="region"
        aria-label="Lesson log heatmap scroll area"
        sx={{
          flex: { md: 1 },
          minWidth: 0,
          minHeight: 0,
          maxHeight: { xs: '55dvh', md: 'none' },
          overflow: 'auto',
          scrollbarGutter: 'stable',
          border: 1,
          borderColor: 'divider',
          borderRadius: 1.5,
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
        }}
      >
        <Table
          stickyHeader
          size="small"
          aria-label="Lesson log heatmap"
          sx={{
            tableLayout: 'fixed',
            minWidth: {
              xs: teacherColumnWidth.xs + periodsWidth,
              sm: teacherColumnWidth.sm + periodsWidth,
              lg: teacherColumnWidth.lg + periodsWidth,
            },
            '& .MuiTableCell-head': { py: 1, bgcolor: 'background.neutral', fontVariantNumeric: 'tabular-nums' },
            '& .MuiTableCell-body': { borderBottom: 1, borderColor: 'divider' },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell scope="col" sx={{ ...teacherColumnSx, top: 0, zIndex: 4, px: { xs: 1, sm: 1.5 } }}>
                Teacher
              </TableCell>
              {columns.map((period) => (
                <TableCell
                  scope="col"
                  key={period ?? 'unnumbered'}
                  align="center"
                  sx={{ px: 1 }}
                >
                  {period == null ? 'Unnumbered periods' : `Period ${period}`}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {groupedRows.map(({ row, groups }) => {
              const teacher = row.teacherName || 'Teacher name unavailable';
              return (
                <TableRow key={row.teacherId} hover>
                  <TableCell component="th" scope="row" sx={{ ...teacherColumnSx, px: { xs: 1, sm: 1.5 } }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Avatar
                        aria-hidden="true"
                        sx={(theme) => ({
                          display: { xs: 'none', sm: 'flex' },
                          flexShrink: 0,
                          width: 28,
                          height: 28,
                          fontSize: '0.6875rem',
                          fontWeight: 'fontWeightBold',
                          bgcolor: varAlpha(theme.vars.palette.primary.mainChannel, 0.12),
                          ...getSemanticTextStyles(theme, 'primary'),
                        })}
                      >
                        {row.teacherName?.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join('')}
                      </Avatar>
                      <Stack sx={{ minWidth: 0 }}>
                        <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>{teacher}</Typography>
                        {hasUnspecifiedLeave(row) && (
                          <Typography variant="caption" color="text.secondary">Approved half-day leave</Typography>
                        )}
                      </Stack>
                    </Stack>
                  </TableCell>
                  {columns.map((column) => {
                    const assignments = groups.get(column);
                    return (
                      <TableCell
                        key={column ?? 'unnumbered'}
                        align="center"
                        aria-label={assignments ? undefined : 'No assigned period'}
                        sx={{ p: 0.5 }}
                      >
                        {assignments ? (
                          <Stack spacing={0.25}>
                            {assignments.map((period) => {
                              const id = assignmentId(period);
                              const selected = selection?.teacherId === row.teacherId && selection.assignmentId === id;
                              const { title, tone } = heatmapStatuses[period.status];
                              const StatusIcon = statusIcons[period.status];
                              return (
                                <ButtonBase
                                  key={id}
                                  type="button"
                                  aria-label={[teacher, periodLabel(period), assignmentSubject(period), title].join(', ')}
                                  aria-pressed={selected}
                                  onClick={() => setSelection(selected ? undefined : { teacherId: row.teacherId, assignmentId: id })}
                                  sx={(theme) => {
                                    const neutral = tone === 'default';
                                    const channel = neutral ? theme.vars.palette.text.secondaryChannel : theme.vars.palette[tone].mainChannel;
                                    return {
                                      display: 'flex',
                                      flexDirection: 'column',
                                      alignItems: 'flex-start',
                                      width: 1,
                                      minHeight: 44,
                                      minWidth: 0,
                                      px: 0.875,
                                      py: 0.375,
                                      border: '1px solid',
                                      borderColor: varAlpha(channel, 0.18),
                                      borderRadius: 1,
                                      textAlign: 'left',
                                      bgcolor: varAlpha(channel, neutral ? 0.075 : 0.13),
                                      ...(neutral ? { color: 'text.secondary' } : getSemanticTextStyles(theme, tone)),
                                      '&:hover': { bgcolor: varAlpha(channel, 0.21), borderColor: varAlpha(channel, 0.42) },
                                      '&[aria-pressed="true"], &.Mui-focusVisible': {
                                        outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2,
                                      },
                                    };
                                  }}
                                >
                                  <Stack direction="row" spacing={0.5} alignItems="center">
                                    <StatusIcon aria-hidden="true" sx={{ fontSize: 13 }} />
                                    <Typography component="span" variant="caption" sx={{ fontWeight: 'fontWeightBold', lineHeight: 1.3 }}>
                                      {period.status === 'unavailable' ? 'Unresolved' : title}
                                    </Typography>
                                  </Stack>
                                  <Typography component="span" variant="caption" color="text.primary" sx={{ maxWidth: 1, overflowWrap: 'anywhere', lineHeight: 1.35 }}>
                                    {assignmentSubject(period)}
                                  </Typography>
                                </ButtonBase>
                              );
                            })}
                          </Stack>
                        ) : (
                          <Box aria-hidden="true" sx={{ mx: 'auto', width: 12, borderTop: 2, borderColor: 'divider', borderRadius: 1 }} />
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
      <Stack role="region" aria-label="Selected period details" aria-live="polite" sx={{ flexShrink: 0 }}>
        {selectedRow && selectedPeriod ? (
          <PeriodDetails period={selectedPeriod} teacher={selectedRow.teacherName || 'Teacher name unavailable'} />
        ) : (
          <Typography variant="caption" color="text.secondary">
            Select a period to see its lesson details.
          </Typography>
        )}
      </Stack>
    </>
  );
}

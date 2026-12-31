'use client';

import type { DashboardPerson, AttendanceDashboard } from 'src/redux/hr/hrOperationalDashboardApi';

import { Label } from 'src/components/label';
import { Box, Typography } from '@mui/material';
import {
  dailyStatus,
  attendanceHref,
} from 'src/screens/hr/hr-dashboard/operational-dashboard-state';
import {
  PersonList,
  formatCount,
  type PersonRow,
  DashboardSection,
} from 'src/screens/hr/components/dashboard';

function NamedGroup({ title, total, rows }: { title: string; total: number; rows: PersonRow[] }) {
  if (total === 0) return null;
  return (
    <div>
      <Typography
        component="h3"
        variant="subtitle2"
        sx={{ px: 1.25, py: 0.75, borderRadius: 1, bgcolor: 'action.hover' }}
      >
        {title} ({formatCount(total)})
      </Typography>
      <PersonList label={title} rows={rows} />
      {total > rows.length && (
        <Typography variant="caption" color="text.secondary">
          Showing {rows.length} of {formatCount(total)}. Open the register to see everyone.
        </Typography>
      )}
    </div>
  );
}

export function AttendanceFollowUp({
  data,
  unavailable,
  canViewNames,
  registerHref,
}: {
  data: AttendanceDashboard;
  unavailable: boolean;
  canViewNames: boolean;
  registerHref?: string;
}) {
  const { summary, review = [], absent = [], notMarked = [] } = data;
  const person = (row: DashboardPerson): PersonRow => ({
    id: row.employeeId,
    name: row.name,
    secondary: row.department,
    href: attendanceHref(row.employeeId, summary.date),
    linkLabel: `View attendance for ${row.name}`,
  });
  const nothingToDo = summary.needsReview === 0 && summary.absent === 0 && summary.notMarked === 0;

  return (
    <DashboardSection
      icon="mdi:clipboard-list-outline"
      title="Follow Up"
      link={
        canViewNames && registerHref && !unavailable
          ? { href: registerHref, label: 'Open register' }
          : undefined
      }
    >
      {unavailable ? (
        <Typography variant="body2" color="text.secondary">
          Follow-up is unavailable for this date.
        </Typography>
      ) : summary.staffCount === 0 ? (
        <Typography variant="body2" color="text.secondary">
          Follow-up applies to eligible staff on the selected date.
        </Typography>
      ) : nothingToDo ? (
        <Typography variant="body2" color="text.secondary">
          Nobody is absent, unmarked or flagged for review on this date.
        </Typography>
      ) : canViewNames ? (
        <Box
          sx={{
            gap: 3,
            display: 'grid',
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              md: 'repeat(auto-fit, minmax(260px, 1fr))',
            },
          }}
        >
          <NamedGroup
            title="Needs review"
            total={summary.needsReview}
            rows={review.map((row) => ({
              ...person(row),
              secondary: row.flags.map((flag) => <div key={flag.code}>{flag.message}</div>),
              trailing: (
                <Label variant="inverted" color={dailyStatus[row.status].color}>
                  {dailyStatus[row.status].label}
                </Label>
              ),
            }))}
          />
          <NamedGroup title="Not marked" total={summary.notMarked} rows={notMarked.map(person)} />
          <NamedGroup title="Absent" total={summary.absent} rows={absent.map(person)} />
        </Box>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {summary.needsReview > 0 &&
            `${formatCount(summary.needsReview)} of ${formatCount(summary.staffCount)} staff have review flags. `}
          Names are available to staff with Attendance Tracking access.
        </Typography>
      )}
    </DashboardSection>
  );
}

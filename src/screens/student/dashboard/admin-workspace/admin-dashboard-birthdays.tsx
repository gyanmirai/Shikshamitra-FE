import type { DateRange } from 'src/components/custom-date-range-picker';
import type { StudentDashboardScope } from 'src/redux/student/dashboard/student-module-dashboard-types';

import Link from 'next/link';
import { useState } from 'react';
import { Scrollbar } from 'src/components/scrollbar';
import { EmptyContent } from 'src/components/empty-content';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import { useGetStudentBirthdaysQuery } from 'src/redux/student/records/student-birthdays-api';
import { dashboardLiveQueryOptions } from 'src/redux/student/dashboard/student-dashboard-cache';
import { Box, Stack, Avatar, Button, Skeleton, Typography, Link as MuiLink } from '@mui/material';

import { AdminDashboardPanel } from './admin-dashboard-panel';
import { useBirthdaySchoolDay } from '../../records/use-birthday-school-day';
import {
  parseBirthdayDate,
  formatBirthdayDate,
  birthdayPresetDates,
  getBirthdayDateRange,
  birthdayDateShortcuts,
} from '../../records/student-birthday-filters';

export function useAdminDashboardBirthdays({
  identityKey,
  academicYearId,
  scope,
  enabled,
  live = false,
}: {
  identityKey: string;
  academicYearId?: string;
  scope: StudentDashboardScope;
  enabled: boolean;
  live?: boolean;
}) {
  const schoolDayKey = useBirthdaySchoolDay();
  const [requestedRange, setRequestedRange] = useState<{ startDate: string; endDate: string }>();
  const customRange = requestedRange
    ? getBirthdayDateRange(requestedRange.startDate, requestedRange.endDate)
    : undefined;
  const invalid =
    !!customRange && (!customRange.dates[0] || !customRange.dates[1] || !!customRange.error);
  const query = useGetStudentBirthdaysQuery(
    {
      ...scope,
      academicYearId: academicYearId ?? '',
      identityKey,
      schoolDayKey,
      period: requestedRange ? 'custom' : 'today',
      ...requestedRange,
      skipCount: 0,
      maxResultCount: 8,
    },
    {
      skip: !enabled || !academicYearId || !identityKey || invalid,
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
      refetchOnReconnect: true,
      ...(live ? dashboardLiveQueryOptions : {}),
    }
  );
  const schoolDate = query.currentData?.schoolDate ?? schoolDayKey;
  const referenceDate = parseBirthdayDate(schoolDate);
  const today = referenceDate ? birthdayPresetDates('today', referenceDate) : undefined;
  const applyRange = ([start, end]: DateRange) => {
    const startDate = start?.isValid() ? start.format('YYYY-MM-DD') : '';
    const endDate = end?.isValid() ? end.format('YYYY-MM-DD') : '';
    setRequestedRange(
      (!start && !end) || (startDate === schoolDate && endDate === schoolDate)
        ? undefined
        : { startDate, endDate }
    );
  };
  return { ...query, requestedRange, customRange, invalid, referenceDate, today, applyRange };
}

export function AdminDashboardBirthdays({
  query,
  birthdaysHref,
}: {
  query: ReturnType<typeof useAdminDashboardBirthdays>;
  birthdaysHref?: string;
}) {
  const errorStatus = query.error && 'status' in query.error ? query.error.status : undefined;
  const restricted = !birthdaysHref || errorStatus === 401 || errorStatus === 403;
  const roster = !restricted && !query.isError && !query.invalid ? query.currentData : undefined;
  const hasRange = Boolean(query.requestedRange);
  const title = hasRange ? 'Birthdays' : "Today's birthdays";
  const showMoreHref =
    birthdaysHref && query.requestedRange
      ? `${birthdaysHref}&${new URLSearchParams({ period: 'custom', ...query.requestedRange })}`
      : birthdaysHref;

  return (
    <AdminDashboardPanel
      title={title}
      icon="mdi:cake-variant-outline"
      actionFullWidthOnMobile
      description="Birthdays are from the active student list in the selected academic scope and date range."
      action={
        !restricted && (
          <Box sx={{ width: { xs: '100%', sm: 248 }, maxWidth: '100%' }}>
            <CustomDateRangePicker
              label="Birthday dates"
              dateFormat="DD/MM/YYYY"
              referenceDate={query.referenceDate ?? undefined}
              value={query.customRange?.dates ?? query.today}
              showShortcuts
              shortcuts={
                query.referenceDate ? birthdayDateShortcuts(query.referenceDate) : undefined
              }
              error={query.invalid}
              helperText={query.customRange?.error}
              onChange={query.applyRange}
            />
          </Box>
        )
      }
    >
      <Stack spacing={1} useFlexGap sx={{ flex: 1 }} aria-busy={!restricted && query.isFetching}>
        {restricted ? (
          <Typography variant="body2" color="text.secondary">
            Birthday information is unavailable with your current access.
          </Typography>
        ) : query.invalid ? (
          <Typography variant="body2" color="text.secondary" role="status">
            Choose a valid date range to view birthdays.
          </Typography>
        ) : query.isError ? (
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            gap={1}
            flexWrap="wrap"
          >
            <Typography variant="body2" color="error.main" role="status">
              {title} could not be loaded.
            </Typography>
            <Button size="small" variant="outlined" color="inherit" onClick={() => query.refetch()}>
              Retry
            </Button>
          </Stack>
        ) : !roster ? (
          <Stack spacing={1} aria-label={`Loading ${title.toLowerCase()}`}>
            <Skeleton variant="rounded" height={36} />
            <Skeleton variant="rounded" height={36} />
          </Stack>
        ) : roster.items.length ? (
          <Scrollbar ariaLabel="Birthday list" sx={{ maxHeight: 144 }}>
            <Box component="ul" sx={{ listStyle: 'none', m: 0, pr: 1.5, pl: 0 }}>
              {roster.items.map((student) => (
                <Stack
                  component="li"
                  key={`${student.studentId}:${student.occurrenceDate}`}
                  direction="row"
                  alignItems="center"
                  gap={1}
                  sx={{ minHeight: 40, py: 0.5, borderBottom: 1, borderColor: 'divider' }}
                >
                  <Avatar
                    aria-hidden
                    sx={{
                      width: 32,
                      height: 32,
                      typography: 'subtitle2',
                      bgcolor: 'background.neutral',
                      color: 'text.secondary',
                    }}
                  >
                    {Array.from(student.studentName.trim())[0]?.toLocaleUpperCase()}
                  </Avatar>
                  <Typography
                    variant="subtitle2"
                    sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}
                  >
                    {student.studentName}
                  </Typography>
                  {(hasRange || student.standardName || student.divisionName) && (
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ maxWidth: '42%', textAlign: 'right', overflowWrap: 'anywhere' }}
                    >
                      {[
                        hasRange && formatBirthdayDate(student.occurrenceDate, 'DD MMM YYYY'),
                        student.standardName,
                        student.divisionName,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Typography>
                  )}
                </Stack>
              ))}
            </Box>
          </Scrollbar>
        ) : (
          <EmptyContent
            title={
              hasRange
                ? 'No birthdays in the selected date range.'
                : 'No birthdays today in the selected scope.'
            }
            sx={{ py: 2 }}
            slotProps={{ img: { maxWidth: { xs: 88, sm: 112 } } }}
          />
        )}
        {showMoreHref && Boolean(roster?.items.length) && (
          <MuiLink
            component={Link}
            href={showMoreHref}
            prefetch={false}
            aria-label="Show more birthdays"
            variant="body2"
            color="text.primary"
            underline="always"
            sx={{ mt: 'auto', alignSelf: 'flex-end', py: 0.5 }}
          >
            Show more
          </MuiLink>
        )}
      </Stack>
    </AdminDashboardPanel>
  );
}

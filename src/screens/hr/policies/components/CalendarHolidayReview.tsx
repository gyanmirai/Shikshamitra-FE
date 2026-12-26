import dayjs from 'dayjs';
import { Iconify } from 'src/components/iconify';
import { toDateOnly } from 'src/utils/date-only';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import {
  Box,
  Chip,
  Alert,
  Radio,
  Paper,
  Stack,
  Table,
  Button,
  Select,
  Tooltip,
  MenuItem,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  TextField,
  RadioGroup,
  IconButton,
  Typography,
  FormControl,
  InputAdornment,
  LinearProgress,
  TableContainer,
  FormControlLabel,
} from '@mui/material';

import { getHolidayFromDate } from '../holiday-overlap-utils';
import { EmptyRows, DrawerField, PolicySection, HolidayMetricCard } from './HRPolicySharedUI';
import {
  getHolidaySummary,
  getHolidayDayCount,
  getHolidayMonthOptions,
  formatHolidayDateRange,
} from '../hr-policy-workspace-utils';

import type { CalendarHolidayRow } from '../hooks/work-calendar-draft';
import type { HolidayReviewFilter } from '../types/hr-policy-workspace.types';
import type { HRPolicyWorkspaceContext } from '../hooks/useHRPolicyWorkspace';

export function CalendarHolidayReview({ ctx }: { ctx: HRPolicyWorkspaceContext }) {
  const {
    academicYearId,
    centralHolidayPreviewRows,
    holidayReviewFilters,
    setHolidayReviewFilters,
    holidayReviewError,
    holidayReviewInfo,
    loadCalendarHolidaysState,
    loadHolidayImportPreviewState,
    importCentralHolidays,
    openManualHolidayDialog,
    removeManualHoliday,
    calendarHolidayRows,
    centralHolidaysLoaded,
    followsSchoolCalendar,
    changeHolidaySource,
    toggleCalendarHoliday,
    activePolicyOperation,
  } = ctx;
  const holidaySummary = getHolidaySummary(calendarHolidayRows.map((row) => row.holiday));

  const filtersActive = Boolean(
    holidayReviewFilters.search ||
    holidayReviewFilters.month ||
    holidayReviewFilters.source !== 'all'
  );

  const hasCentralPreview = centralHolidayPreviewRows.length > 0;
  const hasFinalizedHolidays = followsSchoolCalendar || calendarHolidayRows.length > 0;
  const reviewHolidayRows: CalendarHolidayRow[] = hasFinalizedHolidays
    ? [...calendarHolidayRows].sort((left, right) =>
        toDateOnly(getHolidayFromDate(left.holiday)).localeCompare(
          toDateOnly(getHolidayFromDate(right.holiday))
        )
      )
    : centralHolidayPreviewRows.map((holiday) => ({ holiday, savedIndex: null }));

  const holidayMonthOptions = getHolidayMonthOptions(reviewHolidayRows.map((row) => row.holiday));

  const search = holidayReviewFilters.search.trim().toLowerCase();
  const filteredHolidays = reviewHolidayRows.filter(({ holiday }) => {
    const matchesSearch = !search || holiday.holidayName.toLowerCase().includes(search);
    const matchesMonth =
      !holidayReviewFilters.month ||
      toDateOnly(getHolidayFromDate(holiday)).slice(0, 7) === holidayReviewFilters.month;
    const matchesSource =
      holidayReviewFilters.source === 'all' ||
      (holidayReviewFilters.source === 'included' && holiday.isIncluded) ||
      (holidayReviewFilters.source === 'removed' && !holiday.isIncluded) ||
      holiday.source === holidayReviewFilters.source;
    return matchesSearch && matchesMonth && matchesSource;
  });
  return (
    <PolicySection
      title="Holiday Review"
      help="Review the school and manual holidays this work calendar uses before saving it."
      description="Payroll and Attendance policies decide how each holiday is treated."
    >
      <Stack spacing={2}>
        <RadioGroup
          aria-label="Holiday source"
          name="calendarHolidaySource"
          value={followsSchoolCalendar ? 'school' : 'fixed'}
          onChange={(_, value) => changeHolidaySource(value === 'school')}
        >
          {[
            {
              value: 'school',
              label: 'Follow the school calendar',
              description:
                'Holidays added, moved or deleted in the school Calendar apply here automatically. You can still remove some or add your own.',
              disabled: false,
            },
            {
              value: 'fixed',
              label: 'Use only the holidays listed here',
              description: 'Later changes in the school Calendar do not reach this work calendar.',
              // The current school holidays are copied, so they must be known first.
              disabled: followsSchoolCalendar && !centralHolidaysLoaded,
            },
          ].map((option) => (
            <FormControlLabel
              key={option.value}
              value={option.value}
              disabled={option.disabled || Boolean(activePolicyOperation)}
              sx={{ alignItems: 'flex-start' }}
              control={<Radio size="small" inputProps={{ 'aria-label': option.label }} />}
              label={
                <Box sx={{ pt: 0.75, pb: 0.5 }}>
                  <Typography variant="subtitle2">{option.label}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {option.description}
                  </Typography>
                </Box>
              }
            />
          ))}
        </RadioGroup>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1.5}
          justifyContent="space-between"
          alignItems={{ xs: 'stretch', md: 'center' }}
        >
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
            <HolidayMetricCard label="Central Available" value={centralHolidayPreviewRows.length} />
            <HolidayMetricCard
              label="Included"
              value={holidaySummary.included}
              color="success.main"
            />
            <HolidayMetricCard
              label="Removed"
              value={holidaySummary.removed}
              color="warning.main"
            />
            <HolidayMetricCard label="Manual" value={holidaySummary.manual} color="info.main" />
          </Stack>
          {followsSchoolCalendar ? null : (
            <Button
              size="small"
              variant="outlined"
              startIcon={<Iconify icon="mdi:calendar-import" />}
              disabled={!academicYearId}
              loading={loadHolidayImportPreviewState.isFetching}
              onClick={importCentralHolidays}
            >
              {hasFinalizedHolidays ? 'Import from central Calendar' : 'Add all to calendar'}
            </Button>
          )}
        </Stack>
        {holidayReviewError ? <Alert severity="error">{holidayReviewError}</Alert> : null}
        {holidayReviewInfo ? <HrNotice severity="info">{holidayReviewInfo}</HrNotice> : null}
        {!academicYearId ? (
          <Alert severity="warning">
            Select an academic year before importing central holidays.
          </Alert>
        ) : null}
        {academicYearId && !hasFinalizedHolidays && hasCentralPreview ? (
          <HrNotice severity="info">
            {centralHolidayPreviewRows.length} central holidays are available. Review them, then add
            all to this work calendar.
          </HrNotice>
        ) : null}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              md: filtersActive
                ? 'minmax(0, 1fr) minmax(180px, 220px) auto'
                : 'minmax(0, 1fr) minmax(180px, 220px)',
            },
            gap: 1.25,
            alignItems: 'flex-end',
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search holiday name"
              value={holidayReviewFilters.search}
              onChange={(event) =>
                setHolidayReviewFilters((current) => ({
                  ...current,
                  search: event.target.value,
                }))
              }
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Iconify icon="mdi:magnify" width={18} />
                  </InputAdornment>
                ),
              }}
            />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <DrawerField label="Month">
              <FormControl fullWidth size="small">
                <Select
                  value={holidayReviewFilters.month}
                  displayEmpty
                  renderValue={(selected) =>
                    selected ? dayjs(`${selected}-01`).format('MMM YYYY') : 'All months'
                  }
                  onChange={(event) =>
                    setHolidayReviewFilters((current) => ({
                      ...current,
                      month: event.target.value,
                    }))
                  }
                >
                  <MenuItem value="">All months</MenuItem>
                  {holidayMonthOptions.map((month) => (
                    <MenuItem key={month} value={month}>
                      {dayjs(`${month}-01`).format('MMM YYYY')}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </DrawerField>
          </Box>
          {filtersActive ? (
            <Button
              size="small"
              sx={{ whiteSpace: 'nowrap' }}
              onClick={() => setHolidayReviewFilters({ search: '', month: '', source: 'all' })}
            >
              Clear filters
            </Button>
          ) : null}
        </Box>
        <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap">
          {(
            [
              ['all', 'All'],
              ['included', 'Included'],
              ['removed', 'Removed'],
              ['central_calendar', 'Central'],
              ['manual', 'Manual'],
            ] as const
          ).map(([value, label]) => (
            <Chip
              key={value}
              size="small"
              clickable
              label={label}
              color={holidayReviewFilters.source === value ? 'primary' : 'default'}
              variant={holidayReviewFilters.source === value ? 'filled' : 'outlined'}
              onClick={() =>
                setHolidayReviewFilters((current) => ({
                  ...current,
                  source: value as HolidayReviewFilter,
                }))
              }
            />
          ))}
        </Stack>
        <Stack direction="row" justifyContent="flex-end">
          <Button
            variant="outlined"
            onClick={() => openManualHolidayDialog()}
            startIcon={<Iconify icon="mdi:plus" />}
            size="small"
          >
            Add Manual Holiday
          </Button>
        </Stack>
        {loadCalendarHolidaysState.isFetching ? <LinearProgress /> : null}
        <TableContainer
          sx={{
            border: (theme) => `1px solid ${(theme.vars || theme).palette.divider}`,
            borderRadius: 1,
            maxHeight: 360,
          }}
        >
          <Table size="small" stickyHeader aria-label="Work calendar holiday configuration">
            <TableHead>
              <TableRow>
                {['Date / Range', 'Days', 'Holiday', 'Source', 'Notes', 'Status', 'Actions'].map(
                  (column) => (
                    <TableCell key={column} align="left">
                      {column}
                    </TableCell>
                  )
                )}
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredHolidays.length ? (
                filteredHolidays.map((row) => {
                  const { holiday, savedIndex } = row;
                  return (
                    <TableRow
                      key={`${holiday.calendarHolidayId || holiday.holidayName}-${getHolidayFromDate(holiday)}-${savedIndex ?? 'school'}`}
                      hover
                      sx={{ opacity: holiday.isIncluded ? 1 : 0.55 }}
                    >
                      <TableCell sx={{ whiteSpace: 'nowrap', minWidth: 190 }}>
                        {formatHolidayDateRange(holiday)}
                      </TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        {getHolidayDayCount(holiday)}
                      </TableCell>
                      <TableCell sx={{ minWidth: 180 }}>{holiday.holidayName}</TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={holiday.source === 'manual' ? 'Manual' : 'Central'}
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell sx={{ minWidth: 220, maxWidth: 300 }}>
                        <Tooltip title={holiday.notes || ''} disableHoverListener={!holiday.notes}>
                          <Typography variant="body2" noWrap>
                            {holiday.notes || '-'}
                          </Typography>
                        </Tooltip>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          color={
                            hasFinalizedHolidays
                              ? holiday.isIncluded
                                ? 'success'
                                : 'default'
                              : 'info'
                          }
                          label={
                            hasFinalizedHolidays
                              ? holiday.isIncluded
                                ? 'Included'
                                : 'Removed'
                              : 'Available'
                          }
                          variant={holiday.isIncluded ? 'filled' : 'outlined'}
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        {!hasFinalizedHolidays ? (
                          <Typography variant="caption" color="text.secondary">
                            Add all first
                          </Typography>
                        ) : holiday.source === 'manual' && savedIndex !== null ? (
                          <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                            <Tooltip title="Edit manual holiday">
                              <IconButton
                                aria-label={`Edit ${holiday.holidayName}`}
                                size="small"
                                onClick={() => openManualHolidayDialog(savedIndex)}
                              >
                                <Iconify icon="mdi:pencil-outline" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Delete manual holiday">
                              <IconButton
                                aria-label={`Delete ${holiday.holidayName}`}
                                size="small"
                                color="error"
                                onClick={() => removeManualHoliday(savedIndex)}
                              >
                                <Iconify icon="mdi:delete-outline" />
                              </IconButton>
                            </Tooltip>
                          </Stack>
                        ) : (
                          <Tooltip
                            leaveDelay={0}
                            TransitionProps={{ timeout: 120 }}
                            slotProps={{ popper: { sx: { pointerEvents: 'none' } } }}
                            title={
                              holiday.isIncluded
                                ? 'Remove from this calendar'
                                : 'Restore to calendar'
                            }
                          >
                            <IconButton
                              size="small"
                              color={holiday.isIncluded ? 'error' : 'primary'}
                              aria-label={`${holiday.isIncluded ? 'Remove' : 'Restore'} ${holiday.holidayName}`}
                              onClick={() => toggleCalendarHoliday(row)}
                            >
                              <Iconify
                                icon={holiday.isIncluded ? 'mdi:trash-can-outline' : 'mdi:restore'}
                              />
                            </IconButton>
                          </Tooltip>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <EmptyRows
                  colSpan={7}
                  message={
                    hasCentralPreview && !hasFinalizedHolidays
                      ? 'Central holidays are available. Add them to finalize this calendar.'
                      : 'No holidays match current filters.'
                  }
                />
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <Paper variant="outlined" sx={{ p: 1.25, bgcolor: 'action.hover' }}>
          <Typography variant="caption" color="text.secondary">
            Save summary
          </Typography>
          <Typography variant="body2">
            {followsSchoolCalendar
              ? 'This calendar will follow the school Calendar. It now has'
              : 'This calendar will store'}{' '}
            {holidaySummary.included} included holidays, {holidaySummary.removed} removed central
            holidays, and {holidaySummary.manual} manual holidays.
          </Typography>
        </Paper>
      </Stack>
    </PolicySection>
  );
}

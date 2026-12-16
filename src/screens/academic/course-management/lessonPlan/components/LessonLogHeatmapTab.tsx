'use client';

import type { Dayjs } from 'dayjs';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { useId, useRef, useMemo, useState } from 'react';
import { EmptyContent } from 'src/components/empty-content';
import { useGetLessonLogHeatmapQuery } from 'src/redux/academicAPI/CurriculumManagementApi/LessonPlanApi/lesson-log-api';
import { Card, Alert, Stack, Button, Tooltip, Skeleton, TextField, Typography, IconButton, InputAdornment } from '@mui/material';

import { LessonLogHeatmapTable } from './LessonLogHeatmapTable';
import { DayHeaderNavigator } from './timeline/DayHeaderNavigator';
import { filterHeatmap, heatmapStatuses, summarizeHeatmap, heatmapStatusKeys, hasUnspecifiedLeave } from './lesson-log-heatmap-model';

import type { HeatmapStatus } from './lesson-log-heatmap-model';

const accessMessage = 'The heatmap is available to school administrators and reporting managers with Lesson Plan access.';
const statusOptions = [
  { value: 'all', label: 'All statuses' },
  ...heatmapStatusKeys.map((value) => ({ value, label: heatmapStatuses[value].title })),
];

function CoverageSummary({ counts }: { counts: ReturnType<typeof summarizeHeatmap>['counts'] }) {
  const presentStatuses = heatmapStatusKeys.filter((key) => counts[key] > 0);
  if (!presentStatuses.length) return null;

  const statuses = counts.logged > 0 ? presentStatuses : ['logged' as const, ...presentStatuses];

  return (
    <Stack direction="row" gap={0.75} useFlexGap flexWrap="wrap" role="group" aria-label="Period status totals">
      {statuses.map((key) => (
        <Label
          key={key}
          color={counts[key] ? heatmapStatuses[key].tone : 'default'}
          sx={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {heatmapStatuses[key].title} {counts[key]}
        </Label>
      ))}
    </Stack>
  );
}

type Props = {
  academicYearId?: string;
  academicMediumId?: string;
  standardId?: string;
  divisionId?: string;
  selectedDate: Dayjs;
  onDateChange: (date: Dayjs) => void;
  canView: boolean;
};

export function LessonLogHeatmapTab({
  academicYearId,
  academicMediumId,
  standardId,
  divisionId,
  selectedDate,
  onDateChange,
  canView,
}: Props) {
  const id = useId();
  const searchInput = useRef<HTMLInputElement>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<HeatmapStatus | 'all'>('all');
  const hasScope = Boolean(academicYearId && academicMediumId);
  const query = useGetLessonLogHeatmapQuery({
    date: selectedDate.format('YYYY-MM-DD'),
    academicYearId: academicYearId ?? '',
    academicMediumId: academicMediumId ?? '',
    standardId,
    divisionId,
  }, { skip: !canView || !hasScope, refetchOnMountOrArgChange: true });
  const denied = query.error && 'status' in query.error && query.error.status === 403;

  const rows = denied ? undefined : query.currentData?.rows;
  // Cache the full day's column layout and totals while the user filters the loaded grid.
  const summary = useMemo(() => summarizeHeatmap(rows ?? []), [rows]);
  const { assignments, hasMatchingTeachers } = filterHeatmap(rows ?? [], search, status);
  const className = standardId ? rows?.[0]?.periods[0]?.standardName : undefined;
  const canFilter = hasScope && !query.isError && Boolean(rows?.length);

  if (!canView) return <Alert severity="info">{accessMessage}</Alert>;

  const updateSearch = (value: string) => {
    setSearch(value);
    if (scrollArea.current) scrollArea.current.scrollTop = 0;
  };

  return (
    <Card sx={{ display: 'flex', flexDirection: 'column', flex: { md: 1 }, minWidth: 0, minHeight: 0, overflow: { md: 'hidden' } }}>
      <Stack
        component="section"
        aria-labelledby={`${id}-coverage-heading`}
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        useFlexGap
        gap={1.5}
        sx={{
          flexShrink: 0,
          px: { xs: 1.25, sm: 2 },
          py: 1.5,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Stack direction="row" alignItems="center" useFlexGap flexWrap="wrap" columnGap={2} rowGap={1} sx={{ minWidth: 0 }}>
          <Stack spacing={0.25}>
            <Typography id={`${id}-coverage-heading`} component="h2" variant="subtitle1">Daily Lesson Coverage</Typography>
            {rows && rows.length > 0 && (
              <Typography variant="caption" color="text.secondary">
                {className ? `${className} · School time` : 'School time'}
              </Typography>
            )}
          </Stack>
          <CoverageSummary counts={summary.counts} />
        </Stack>
        <DayHeaderNavigator variant="inline" selectedDate={selectedDate} onChangeDate={onDateChange} />
      </Stack>
      <Stack spacing={1.25} aria-busy={query.isFetching} sx={{ flex: 1, minWidth: 0, minHeight: 0, p: { xs: 1.25, sm: 2 } }}>
        {!hasScope ? (
          <Alert severity="info">Select an academic year and medium to see the lesson log heatmap.</Alert>
        ) : query.isError ? (
          <Alert
            severity={denied ? 'warning' : 'error'}
            action={denied ? undefined : (
              <Button size="small" color="inherit" onClick={() => query.refetch()}>Retry</Button>
            )}
          >
            {denied ? accessMessage : 'Could not load the lesson log heatmap.'}
          </Alert>
        ) : (
          <>
            <Stack
              direction="row"
              spacing={1}
              useFlexGap
              alignItems="center"
              flexWrap="wrap"
              sx={{ flexShrink: 0 }}
            >
              <TextField
                label="Search teacher"
                type="search"
                size="small"
                value={search}
                disabled={!canFilter}
                onChange={(event) => updateSearch(event.target.value)}
                inputRef={searchInput}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <Iconify icon="solar:magnifer-linear" width={18} />
                      </InputAdornment>
                    ),
                    endAdornment: search && (
                      <InputAdornment position="end">
                        <Tooltip title="Clear teacher search">
                          <IconButton
                            size="small"
                            aria-label="Clear teacher search"
                            onClick={() => {
                              updateSearch('');
                              searchInput.current?.focus();
                            }}
                          >
                            <Iconify icon="mingcute:close-line" width={18} />
                          </IconButton>
                        </Tooltip>
                      </InputAdornment>
                    ),
                  },
                }}
                sx={{
                  width: { xs: '100%', sm: 256 },
                  '& input::-webkit-search-cancel-button': { appearance: 'none' },
                }}
              />
              <CustomSelect
                id={`${id}-status`}
                name="lessonLogStatus"
                label="Status"
                size="small"
                options={statusOptions}
                value={status}
                disabled={!canFilter}
                onChange={(value) => {
                  setStatus(value as HeatmapStatus | 'all');
                  if (scrollArea.current) scrollArea.current.scrollTop = 0;
                }}
                formControlProps={{ sx: { flex: { xs: '1 1 132px', sm: '0 0 168px' } } }}
              />
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                loading={query.isFetching}
                disabled={!rows}
                startIcon={<Iconify icon={GlobalIcons.refresh} />}
                onClick={() => query.refetch()}
                sx={{ ml: 'auto' }}
              >
                Refresh
              </Button>
            </Stack>
            {!rows ? (
              <Stack spacing={1} role="status" aria-label="Loading lesson log heatmap">
                <Skeleton variant="rounded" height={34} />
                <Skeleton variant="rounded" height={156} />
              </Stack>
            ) : !rows.length ? (
              <EmptyContent title="No teaching periods" description="Choose another date or medium to check the timetable." sx={{ flex: 1, minHeight: 0 }} />
            ) : (
              <>
                {rows.some(hasUnspecifiedLeave) && (
                  <Alert severity="warning" sx={{ flexShrink: 0 }}>
                    Some approved half-day leave has no session recorded. Confirm which periods it covered before following up.
                  </Alert>
                )}
                {assignments.length ? (
                  <LessonLogHeatmapTable rows={assignments} columns={summary.columns} scrollRef={scrollArea} />
                ) : (
                  <EmptyContent
                    title={hasMatchingTeachers ? 'No periods match the selected status.' : 'No teachers match your search.'}
                    sx={{ flex: 1, minHeight: 0 }}
                  />
                )}
                <Typography variant="caption" color="text.secondary" aria-live="polite" sx={{ flexShrink: 0 }}>
                  {assignments.length} of {rows.length} {rows.length === 1 ? 'teacher' : 'teachers'}
                </Typography>
              </>
            )}
          </>
        )}
      </Stack>
    </Card>
  );
}

'use client';

import type { DateRange } from 'src/components/custom-date-range-picker';

import dayjs from 'dayjs';
import Link from 'next/link';
import { useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { CustomTabs } from 'src/components/custom-tabs';
import { useRouter, useSearchParams } from 'next/navigation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { communicationPaths } from 'src/constants/comminication-menu';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import { Box, Tab, Paper, Alert, Stack, Button, Typography } from '@mui/material';

import { useCommunicationDashboard } from './use-communication-dashboard';
import { CommunicationAnalysis } from './components/CommunicationAnalysis';
import { CommunicationOverview } from './components/CommunicationOverview';
import { CommunicationChecklist } from './components/CommunicationChecklist';
import {
  communicationActivityMaxDays,
  isCommunicationActivityRange,
} from './delivery-performance-utils';

import type { CommunicationDashboardTab } from './use-communication-dashboard';

const tabs = [
  { value: 'overview', label: 'Overview', icon: 'mdi:view-dashboard-outline' },
  { value: 'analysis', label: 'Analysis', icon: 'mdi:chart-box-outline' },
  { value: 'checklist', label: 'Checklist', icon: 'mdi:clipboard-list-outline' },
] as const;

export default function CommunicationDashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [pickerVersion, setPickerVersion] = useState(0);
  const tab = tabs.find(({ value }) => value === searchParams.get('tab'))?.value ?? 'overview';
  const requestedRange = {
    fromDate: searchParams.get('fromDate') ?? '',
    toDate: searchParams.get('toDate') ?? '',
  };
  const selectedRange = isCommunicationActivityRange(requestedRange) ? requestedRange : undefined;
  const hasRangeParams = searchParams.has('fromDate') || searchParams.has('toDate');
  const invalidRange = hasRangeParams && !selectedRange;
  const dateError =
    rangeError ??
    (invalidRange
      ? `Select a valid date range of up to ${communicationActivityMaxDays} days.`
      : null);
  const tabHref = (value: CommunicationDashboardTab) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === 'overview') params.delete('tab');
    else params.set('tab', value);
    return `${communicationPaths.dashboard}${params.size ? `?${params}` : ''}`;
  };
  const dashboard = useCommunicationDashboard(tab, selectedRange);
  const updateRange = (range?: { fromDate: string; toDate: string }) => {
    const params = new URLSearchParams(searchParams.toString());
    if (range) {
      params.set('fromDate', range.fromDate);
      params.set('toDate', range.toDate);
    } else {
      params.delete('fromDate');
      params.delete('toDate');
      setPickerVersion((version) => version + 1);
    }
    setRangeError(null);
    router.replace(`${communicationPaths.dashboard}${params.size ? `?${params}` : ''}`);
  };
  const selectRange = ([start, end]: DateRange) => {
    if (!start && !end) {
      updateRange();
      return;
    }
    const range = {
      fromDate: start?.format('YYYY-MM-DD') ?? '',
      toDate: end?.format('YYYY-MM-DD') ?? '',
    };
    if (!isCommunicationActivityRange(range)) {
      setRangeError(`Select a valid date range of up to ${communicationActivityMaxDays} days.`);
      return;
    }
    updateRange(range);
  };
  const latestSnapshot = dashboard.delivery?.data ?? dashboard.announcements?.data;
  const updatedAt =
    latestSnapshot &&
    new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: latestSnapshot.timeZone,
    }).format(new Date(latestSnapshot.generatedAt));

  return (
    <Stack spacing={1.5} sx={{ minWidth: 0, pb: 2, height: 1, minHeight: 0 }}>
      <CustomBreadcrumbs
        heading="Communication Dashboard"
        headingComponent="h1"
        description="Review school communication activity, delivery performance and pending work."
        links={[
          { name: 'Communication', href: communicationPaths.dashboard },
          { name: 'Dashboard' },
        ]}
        action={
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            flexWrap="wrap"
            alignItems="center"
            justifyContent="flex-end"
          >
            <Typography variant="caption" color="text.secondary" role="status">
              {dashboard.refreshing
                ? 'Refreshing dashboard…'
                : updatedAt
                  ? `Updated ${updatedAt}`
                  : ''}
            </Typography>
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<Iconify icon={GlobalIcons.refresh} width={18} />}
              disabled={!dashboard.canRefresh || dashboard.refreshing}
              onClick={dashboard.refresh}
            >
              Refresh
            </Button>
          </Stack>
        }
        slotProps={{ action: { alignSelf: { xs: 'flex-end', md: 'center' } } }}
      />
      {!dashboard.canViewDashboard ? (
        <Alert severity="warning">
          Delivery performance requires Communication Dashboard view permission.
        </Alert>
      ) : !dashboard.year?.id ? (
        <Alert severity="info">
          Select an academic year in the school header to view your communication dashboard.
        </Alert>
      ) : (
        <>
          <Paper variant="outlined" sx={{ borderRadius: 2, minWidth: 0, p: 1.5, flexShrink: 0 }}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              alignItems={{ xs: 'stretch', sm: 'center' }}
              useFlexGap
              flexWrap="wrap"
            >
              <Box sx={{ width: { xs: 1, sm: 300 }, minWidth: 0 }}>
                <CustomDateRangePicker
                  key={pickerVersion}
                  label="Activity date range"
                  title="Select activity date range"
                  value={[
                    dayjs(dashboard.activityRange.fromDate),
                    dayjs(dashboard.activityRange.toDate),
                  ]}
                  onChange={selectRange}
                  dateFormat="DD MMM YYYY"
                  calendarIconPosition="start"
                  showShortcuts={false}
                  allowManualInput
                  error={Boolean(dateError)}
                  helperText={dateError ?? undefined}
                />
              </Box>
              <Button
                color="inherit"
                variant="outlined"
                size="small"
                disabled={!hasRangeParams && !rangeError}
                onClick={() => updateRange()}
              >
                Reset dates
              </Button>
              <Typography variant="caption" color="text.secondary" sx={{ flex: '1 1 240px' }}>
                Filters dated activity and charts. Today&apos;s agenda, pending worklists and setup
                use current status.
              </Typography>
            </Stack>
          </Paper>
          <Paper
            variant="outlined"
            sx={{
              borderRadius: 2,
              minWidth: 0,
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              flexShrink: 0,
            }}
          >
            <CustomTabs
              value={tab}
              guardUnsavedChanges={false}
              density="compact"
              variant="scrollable"
              scrollButtons="auto"
              allowScrollButtonsMobile
              aria-label="Communication dashboard views"
              sx={{
                flex: '1 1 300px',
                minWidth: 0,
                borderRadius: 'inherit',
                '& .MuiTabs-indicator': { display: 'none' },
              }}
              slotProps={{
                flexContainer: { gap: 1 },
                tab: { gap: 0.75, minWidth: 'auto', borderRadius: 1, color: 'text.secondary' },
                selected: { color: 'text.primary', bgcolor: 'action.selected' },
              }}
            >
              {tabs.map(({ value, label, icon }) => (
                <Tab
                  key={value}
                  component={Link}
                  href={tabHref(value)}
                  prefetch={false}
                  value={value}
                  label={label}
                  icon={<Iconify icon={icon} width={20} aria-hidden />}
                  iconPosition="start"
                  id={`communication-dashboard-tab-${value}`}
                  aria-controls={`communication-dashboard-panel-${value}`}
                />
              ))}
            </CustomTabs>
            <Typography variant="caption" color="text.secondary" sx={{ p: 1, ml: 'auto' }}>
              {dashboard.year.name ? `Academic year ${dashboard.year.name} · ` : ''}
              {dashboard.zone}
            </Typography>
          </Paper>
          {dashboard.delivery?.forbidden && (
            <Alert severity="warning">
              Delivery performance requires Dashboard access and permission to view the entire
              selected academic year.
            </Alert>
          )}
          <Scrollbar
            ariaLabel="Communication dashboard content"
            sx={{ flex: '1 1 0', minHeight: 0 }}
          >
            <Box
              role="tabpanel"
              id={`communication-dashboard-panel-${tab}`}
              aria-labelledby={`communication-dashboard-tab-${tab}`}
              sx={{ minWidth: 0, pb: 2 }}
            >
              {tab === 'overview' && (
                <CommunicationOverview dashboard={dashboard} checklistHref={tabHref('checklist')} />
              )}
              {tab === 'analysis' && <CommunicationAnalysis {...dashboard.analysisProps} />}
              {tab === 'checklist' && <CommunicationChecklist dashboard={dashboard} />}
            </Box>
          </Scrollbar>
        </>
      )}
    </Stack>
  );
}

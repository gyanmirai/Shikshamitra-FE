'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { CustomTabs } from 'src/components/custom-tabs';
import CustomSelect from 'src/components/custom-select';
import { EmptyContent } from 'src/components/empty-content';
import { Box, Tab, Alert, Stack, Button, Skeleton, LinearProgress } from '@mui/material';
import { CompactHeaderHelpContext } from 'src/components/custom-tooltip/header-help-spacing';

import { BalancedGrid } from './academic-balanced-components';
import { AcademicDesignHeader } from '../dashboard-design/academic-design-header';
import { getAcademicInsightsDisplayAreas } from '../insights/academic-insights-model';
import { useAcademicDesignAttention } from '../dashboard-design/use-academic-design-attention';
import { useAcademicDesignTeachingWeek } from '../dashboard-design/use-academic-design-teaching-week';
import { AcademicInsightsRequestState } from '../insights/components/academic-insights-request-state';
import { ClassChecklist, MarksReviewCard, OverduePlansCard, BalancedAttention } from './academic-balanced-attention';
import { BalancedOverview, BalancedSettings, BalancedReadiness, BalancedOperationalReview } from './academic-balanced-summary';

import type { useAcademicDashboardBalanced } from '../insights/use-academic-dashboard-balanced';

const BalancedAnalytics = dynamic(
  () => import('./academic-balanced-analytics').then((module) => module.BalancedAnalytics),
  { loading: () => <BalancedGrid><Skeleton variant="rounded" height={240} /><Skeleton variant="rounded" height={240} /></BalancedGrid> }
);

export type AcademicBalancedTab = 'overview' | 'analytics' | 'checklist';
const tabs = [
  { value: 'overview', label: 'Overview', icon: GlobalIcons.dashboard },
  { value: 'analytics', label: 'Analytics', icon: GlobalIcons.usage },
  { value: 'checklist', label: 'Checklist', icon: GlobalIcons.tick },
] as const;
const allOption = '__academic-dashboard-all__';
const displayOptions = (options: { value: string; label: string }[]) =>
  options.map((option) => ({ ...option, value: option.value || allOption }));
const scopeValue = (value: string | number) => String(value) === allOption ? '' : String(value);

type AcademicBalancedDashboardProps = {
  dashboard: ReturnType<typeof useAcademicDashboardBalanced>;
  activeTab: AcademicBalancedTab;
  onTabChange: (tab: AcademicBalancedTab) => void;
  tabHref: (tab: AcademicBalancedTab) => string;
};

export default function AcademicBalancedDashboard({ dashboard, activeTab, onTabChange, tabHref }: AcademicBalancedDashboardProps) {
  const { query, role, classOptions, divisionOptions, standardId, divisionId,
    selectClass, selectDivision, scopedRows, classOverview } = dashboard;
  const areas = query.data ? getAcademicInsightsDisplayAreas(query.data, query.permissions) : [];
  const {attentionScope} = query;
  const scope = {
    scope: attentionScope,
    role,
    permissions: query.permissions,
    enabled: query.hasContext && query.authorized && !query.studentId && !query.isError && !dashboard.scopeAccessBlocked,
  };
  const attention = useAcademicDesignAttention({ ...scope, enabled: scope.enabled && activeTab !== 'analytics' });
  const week = useAcademicDesignTeachingWeek({ ...scope, enabled: scope.enabled && activeTab !== 'checklist' });
  const refresh = () => {
    if (query.hasContext && query.authorized && !query.isFetching) query.refetch();
    if (!classOverview.isUninitialized && !classOverview.isFetching) classOverview.refetch();
    if (attention.visible && !attention.isFetching) attention.refetch();
    if (week.visible && !week.isFetching) week.refetch();
  };
  const rowState = {
    hasData: Boolean(classOverview.data),
    isFetching: classOverview.isFetching,
    isError: classOverview.isError,
    refetch: classOverview.refetch,
  };
  const requestReady = query.data && !query.isError && !dashboard.scopeAccessBlocked;
  const checklistAreas = ['classrooms', 'timetable', 'settings', 'calendar', 'reports', 'notifications', 'audits'];
  const checklistVisible = attention.visible || areas.some(({ area }) => checklistAreas.includes(area.key));
  return (
    <CompactHeaderHelpContext.Provider value>
      <Stack data-testid="academic-image-dashboard" spacing={1} sx={{ minWidth: 0, pb: 2 }}>
        <AcademicDesignHeader query={query} refresh={refresh} showScope={false} />
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems={{ xs: 'stretch', sm: 'center' }} sx={{ px: 1 }}>
          <Box sx={{ width: { xs: 1, sm: 220 }, minWidth: 0 }}>
            <CustomSelect label="Class" name="academicDashboardClass" size="small" fullWidth multiple={false}
              value={standardId || allOption} options={displayOptions(classOptions)} labelKey="label" valueKey="value"
              onChange={(value) => selectClass(scopeValue(value))}
              disabled={!classOverview.data || classOverview.isError} />
          </Box>
          <Box sx={{ width: { xs: 1, sm: 220 }, minWidth: 0 }}>
            <CustomSelect label="Division" name="academicDashboardDivision" size="small" fullWidth multiple={false}
              value={divisionId || allOption} options={displayOptions(divisionOptions)} labelKey="label" valueKey="value"
              onChange={(value) => selectDivision(scopeValue(value))}
              disabled={!standardId || !classOverview.data || classOverview.isError}
              formControlProps={{ sx: { width: '100%', '& .MuiOutlinedInput-root.Mui-disabled': { bgcolor: 'action.disabledBackground' } } }} />
          </Box>
        </Stack>
        {classOverview.isError && <Alert severity="error" action={<Button size="small" color="inherit" onClick={refresh}>Retry</Button>}>
          Class and division comparisons could not be loaded.
        </Alert>}
        {dashboard.scopeAccessBlocked && !query.isError && !classOverview.isError && !query.isFetching && !classOverview.isFetching &&
          <Alert severity="error" action={<Button size="small" color="inherit" onClick={refresh}>Retry</Button>}>
            Academic access must be revalidated.
          </Alert>}
        <CustomTabs density="compact" guardUnsavedChanges={false} value={activeTab}
          onChange={(event, tab: AcademicBalancedTab) => {
            // The Link owns normal click navigation and modifier clicks.
            if (event.type === 'keydown') onTabChange(tab);
          }}
          aria-label="Academic dashboard tabs" variant="scrollable" scrollButtons="auto"
          sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
          {tabs.map((tab) => <Tab component={Link} href={tabHref(tab.value)} scroll={false} key={tab.value} value={tab.value}
            label={tab.label} icon={<Iconify icon={tab.icon} width={20} />} iconPosition="start"
            id={`academic-balanced-tab-${tab.value}`} aria-controls={`academic-balanced-panel-${tab.value}`} />)}
        </CustomTabs>
        {(query.isFetching && query.data) || classOverview.isFetching || classOverview.isLoading ? <LinearProgress aria-label="Refreshing academic insights" /> : null}
        <AcademicInsightsRequestState query={query} onRetry={refresh} />
        {requestReady && (
          <Box role="tabpanel" id={`academic-balanced-panel-${activeTab}`}
            aria-labelledby={`academic-balanced-tab-${activeTab}`} sx={{ minWidth: 0 }}>
            {areas.length === 0 && !attention.visible && !week.visible ? (
              <EmptyContent title="No academic insights available"
                description="No sections are available for your current permissions and academic scope." sx={{ minHeight: 280 }} />
            ) : activeTab === 'overview' ? (
              <BalancedOverview areas={areas} retry={refresh} refreshing={query.isFetching}
                week={week} attention={attention} permissions={query.permissions} scope={attentionScope}
                analyticsHref={tabHref('analytics')} checklistHref={tabHref('checklist')} />
            ) : activeTab === 'analytics' ? (
              <BalancedAnalytics areas={areas} rows={scopedRows} standardId={standardId} state={rowState}
                retry={refresh} refreshing={query.isFetching} week={week} scope={attentionScope} permissions={query.permissions} />
            ) : !checklistVisible ? (
              <EmptyContent title="No checklist sections available"
                description="No checklist sections are available for your current permissions and selected academic scope." sx={{ minHeight: 280 }} />
            ) : (
              <Stack spacing={1}>
                <BalancedGrid wideLeft>
                  <BalancedAttention attention={attention} permissions={query.permissions} scope={attentionScope}
                    checklistHref={tabHref('checklist')} detailed />
                  <BalancedReadiness areas={areas} rows={scopedRows} hasClassData={rowState.hasData && !rowState.isError} />
                </BalancedGrid>
                <BalancedGrid>
                  <ClassChecklist rows={scopedRows} standardId={standardId} permissions={query.permissions} state={rowState} selectClass={selectClass} />
                  <MarksReviewCard attention={attention} permissions={query.permissions} scope={attentionScope} />
                </BalancedGrid>
                <BalancedGrid wideLeft>
                  <OverduePlansCard attention={attention} permissions={query.permissions} scope={attentionScope} />
                  <BalancedOperationalReview areas={areas} />
                </BalancedGrid>
                <BalancedSettings areas={areas} retry={refresh} refreshing={query.isFetching} />
              </Stack>
            )}
          </Box>
        )}
      </Stack>
    </CompactHeaderHelpContext.Provider>
  );
}

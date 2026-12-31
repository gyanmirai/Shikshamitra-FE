'use client';

import type { RootState } from 'src/redux/store';
import type { GrantedPermission } from 'src/utils/permissions';
import type { TabScrollButtonProps } from '@mui/material/TabScrollButton';

import { useSelector } from 'react-redux';
import { useSession } from 'next-auth/react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { CustomTabs } from 'src/components/custom-tabs';
import { useRouter, useSearchParams } from 'src/routes/hooks';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useMemo, useState, useEffect, type SyntheticEvent } from 'react';
import { useGetMyEmployeesUnderManagerQuery } from 'src/redux/hr/employeeApi';
import { Box, Tab, Alert, Paper, Button, Skeleton, IconButton, tabsClasses } from '@mui/material';

import ApplyLeave from './apply-leave';
import LeaveApprovals from './leave-approvals';
import { useLeaveOverview } from './use-leave-overview';
import { LeaveTeamOverviewPanel } from './leave-team-overview';
import { LeaveBalanceLoading, LeaveCenterOverviewPanel } from './leave-center-overview';
import {
  isAdminFromProfile,
  type LeaveCenterTab,
  resolveLeaveCenterTab,
  type LeaveCenterContext,
  getLeaveCenterVisibleTabs,
} from './leave-request.utils';

type LeaveCenterProps = {
  context: LeaveCenterContext;
  initialTab?: LeaveCenterTab;
};

const HR_ROUTE = hrPaths.leaveManagement.leaveCenter;
const SELF_ROUTE = '/dashboard/my-leave';

function LeaveTabScrollButton({ direction, className, disabled, onClick }: TabScrollButtonProps) {
  const left = direction === 'left';
  return (
    <IconButton
      className={className}
      aria-label={left ? 'Scroll leave tabs left' : 'Scroll leave tabs right'}
      disabled={disabled}
      sx={{ width: 40, flexShrink: 0 }}
      onClick={(event) => {
        const scroller = event.currentTarget.parentElement?.querySelector(
          `.${tabsClasses.scroller}`
        );
        if (!scroller) {
          onClick?.(event);
          return;
        }
        // Finish paging before a subsequent keyboard focus change can be scrolled out of view.
        scroller.scrollBy({ left: (left ? -1 : 1) * scroller.clientWidth, behavior: 'instant' });
      }}
    >
      <Iconify icon={left ? 'mdi:chevron-left' : 'mdi:chevron-right'} />
    </IconButton>
  );
}

const LeaveCenter = ({ context, initialTab = 'balance' }: LeaveCenterProps) => {
  const isSelfContext = context === 'self';
  const [actionsContainer, setActionsContainer] = useState<HTMLDivElement | null>(null);
  const [openCreateOnMount, setOpenCreateOnMount] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status: sessionStatus } = useSession();
  const { permissions, employee, user } = useSelector((state: RootState) => state.auth);
  const { currentYear, academicYearReady } = useSelector((state: RootState) => state.globalState);

  const isAdminUser = isAdminFromProfile(
    session && 'profile' in session ? session.profile : undefined
  );
  const hasApprovalPermission = permissions?.some(
    (permission: GrantedPermission) =>
      permission?.name === `${hrPermissions.leaveManagement.approvals}.Add` && permission?.isGranted
  );
  const shouldCheckReports = !isSelfContext && !isAdminUser && !hasApprovalPermission;
  const { data: myReportsData, isLoading: isCheckingReports } = useGetMyEmployeesUnderManagerQuery(
    undefined,
    {
      skip: !shouldCheckReports,
      refetchOnMountOrArgChange: true,
    }
  );
  const hasReportingHierarchy = Boolean(myReportsData?.employees?.length);
  const canReviewLeaves =
    !isSelfContext && Boolean(isAdminUser || hasApprovalPermission || hasReportingHierarchy);
  const isSelfLeaveBlocked = isSelfContext && isAdminUser;
  const visibleTabs = useMemo(
    () => getLeaveCenterVisibleTabs(context, canReviewLeaves),
    [canReviewLeaves, context]
  );

  useEffect(() => {
    if (isSelfLeaveBlocked) {
      router.replace('/dashboard/');
    }
  }, [isSelfLeaveBlocked, router]);

  // Reviewers open on the team because deciding requests is why they come here.
  const defaultTab: LeaveCenterTab = visibleTabs.includes('team') ? 'team' : initialTab;
  const requestedTab = visibleTabs.find((tab) => tab === searchParams.get('tab')) ?? defaultTab;
  const activeTab = resolveLeaveCenterTab(requestedTab, visibleTabs, initialTab);
  // Wait for the reviewer check rather than opening My Balance and then switching tabs.
  const isChoosingTab =
    !isSelfContext &&
    !canReviewLeaves &&
    searchParams.get('tab') !== 'balance' &&
    searchParams.get('tab') !== 'my-requests' &&
    (sessionStatus === 'loading' || isCheckingReports);
  useEffect(() => {
    if (activeTab === 'my-requests') setOpenCreateOnMount(false);
  }, [activeTab]);

  const leaveOverviewState = useLeaveOverview({
    mode: isSelfContext ? 'self' : 'hr',
    enabled: !isSelfLeaveBlocked && !isChoosingTab && activeTab === 'balance',
  });

  const pageTitle = isSelfContext ? 'My Leave' : 'Leave Center';
  const pageDescription = isSelfContext
    ? 'Track leave balance and request history for the current academic year.'
    : 'Decide requests, see who is away, and track your own leave.';

  const breadcrumbItems = isSelfContext
    ? [{ name: 'Dashboard', href: '/dashboard/' }, { name: 'My Leave' }]
    : [{ name: pageTitle }];

  const handleTabChange = (_event: SyntheticEvent, nextTab: LeaveCenterTab) => {
    if (!visibleTabs.includes(nextTab)) {
      return;
    }

    if (nextTab !== 'my-requests') setOpenCreateOnMount(false);

    const nextParams = new URLSearchParams(searchParams.toString());
    if (nextTab === defaultTab) {
      nextParams.delete('tab');
    } else {
      nextParams.set('tab', nextTab);
    }
    const query = nextParams.toString();
    const route = isSelfContext ? SELF_ROUTE : HR_ROUTE;
    router.push(query ? `${route}?${query}` : route);
  };

  if (isSelfLeaveBlocked) {
    return null;
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        gap: 1,
      }}
    >
      <CustomBreadcrumbs
        layout="inline"
        heading={pageTitle}
        headingComponent="h1"
        hideRedundantLink={!isSelfContext}
        links={breadcrumbItems}
        description={pageDescription}
      />

      <Paper
        sx={{
          flexShrink: 0,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          borderRadius: 1,
          border: '1px solid',
          borderColor: 'divider',
          overflow: 'hidden',
          boxShadow: 'none',
        }}
      >
        <CustomTabs
          value={activeTab}
          onChange={handleTabChange}
          aria-label={pageTitle}
          density="compact"
          variant="scrollable"
          scrollButtons="auto"
          slots={{ scrollButtons: LeaveTabScrollButton }}
          sx={{
            flex: { xs: '1 1 100%', md: 1 },
            minWidth: 0,
            containerType: 'inline-size',
            '& .MuiTabs-indicator': { display: 'none' },
          }}
          slotProps={{
            scroller: {
              '@container (max-width: 36rem)': { px: 0, scrollSnapType: 'x mandatory' },
            },
            flexContainer: { gap: 1 },
            tab: {
              px: 1,
              borderRadius: 1,
              scrollSnapAlign: 'start',
              // Fit two whole tabs around the gap, or one when the arrows leave too little room.
              '@container (max-width: 36rem)': { flexBasis: 'calc(50% - 4px)', px: 0.5 },
              ...(visibleTabs.length > 2 && {
                '@container (max-width: 21rem)': { flexBasis: '100%' },
              }),
            },
            selected: { bgcolor: 'action.selected', color: 'text.primary' },
          }}
        >
          {visibleTabs.includes('team') && (
            <Tab
              id={`${context}-leave-tab-team`}
              aria-controls={`${context}-leave-panel`}
              label="Team"
              value="team"
              icon={<Iconify icon="mdi:account-group-outline" width={20} />}
              iconPosition="start"
            />
          )}
          {visibleTabs.includes('approvals') && (
            <Tab
              id={`${context}-leave-tab-approvals`}
              aria-controls={`${context}-leave-panel`}
              label="Approvals"
              value="approvals"
              icon={<Iconify icon="mdi:check-circle-outline" width={20} />}
              iconPosition="start"
            />
          )}
          {visibleTabs.includes('balance') && (
            <Tab
              id={`${context}-leave-tab-balance`}
              aria-controls={`${context}-leave-panel`}
              label="My Balance"
              value="balance"
              icon={<Iconify icon="mdi:scale-balance" width={20} />}
              iconPosition="start"
            />
          )}
          {visibleTabs.includes('my-requests') && (
            <Tab
              id={`${context}-leave-tab-my-requests`}
              aria-controls={`${context}-leave-panel`}
              label="My Requests"
              value="my-requests"
              icon={<Iconify icon="mdi:file-document-edit-outline" width={20} />}
              iconPosition="start"
            />
          )}
        </CustomTabs>
        <Box
          ref={setActionsContainer}
          sx={{
            p: 1,
            ml: 'auto',
            flexShrink: 0,
            display: activeTab === 'approvals' || activeTab === 'team' ? 'none' : undefined,
          }}
        >
          {activeTab === 'balance' && !isChoosingTab && (
            <Button
              variant="contained"
              color="inherit"
              size="small"
              disabled={
                !currentYear?.id ||
                Boolean(leaveOverviewState.selfAccessError) ||
                (isSelfContext &&
                  (leaveOverviewState.isLoadingBalance || leaveOverviewState.isLoadingHistory))
              }
              startIcon={<Iconify icon={GlobalIcons.addIcon} />}
              onClick={(event) => {
                setOpenCreateOnMount(true);
                handleTabChange(event, 'my-requests');
              }}
            >
              Apply Leave
            </Button>
          )}
        </Box>
      </Paper>

      {leaveOverviewState.selfAccessError && (
        <Alert severity="warning">{leaveOverviewState.selfAccessError}</Alert>
      )}

      <Box
        id={`${context}-leave-panel`}
        role="tabpanel"
        aria-labelledby={`${context}-leave-tab-${activeTab}`}
        sx={{
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          overflow: activeTab === 'balance' || activeTab === 'team' ? 'auto' : 'hidden',
        }}
      >
        {isChoosingTab && <Skeleton variant="rounded" height={240} aria-label="Loading leave" />}
        {activeTab === 'team' && <LeaveTeamOverviewPanel />}
        {activeTab === 'my-requests' && (
          <ApplyLeave
            key={JSON.stringify([context, user?.tenantid, user?.sub, currentYear?.id])}
            mode={isSelfContext ? 'self' : 'hr'}
            showBreadcrumbs={false}
            actionsContainer={actionsContainer}
            openCreateOnMount={openCreateOnMount}
          />
        )}
        {activeTab === 'approvals' && canReviewLeaves && <LeaveApprovals showBreadcrumbs={false} />}
        {activeTab === 'balance' &&
          !isChoosingTab &&
          !leaveOverviewState.selfAccessError &&
          (!currentYear?.id && !academicYearReady ? (
            <LeaveBalanceLoading />
          ) : !currentYear?.id ? (
            <HrNotice severity="info">
              Select an academic year to view your leave balances.
            </HrNotice>
          ) : !isSelfContext && !employee?.id ? (
            <Alert severity="warning">
              Your user is not linked to an employee profile. Contact admin/HR.
            </Alert>
          ) : (
            <LeaveCenterOverviewPanel
              overview={leaveOverviewState.overview}
              isLoading={leaveOverviewState.isLoadingBalance}
              error={leaveOverviewState.balanceError}
              onRetry={leaveOverviewState.refetchBalance}
            />
          ))}
      </Box>
    </Box>
  );
};

export default LeaveCenter;

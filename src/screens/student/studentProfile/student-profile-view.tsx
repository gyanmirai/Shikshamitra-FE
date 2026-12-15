import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';
import type { UseTabsReturn } from 'src/hooks/use-tabs';
import type { ReactElement, ComponentType } from 'react';
import type { StudentRecordProfile } from 'src/redux/student/student-profile-types';

import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { Scrollbar } from 'src/components/scrollbar';
import { CustomTabs } from 'src/components/custom-tabs';
import { useResponsive } from 'src/hooks/use-responsive';
import { hasGrantedPermission } from 'src/utils/permissions';
import { StudentFeedback } from 'src/components/student-feedback';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { Box, Tab, Menu, Stack, Paper, Button, Skeleton, MenuItem } from '@mui/material';
import { useGetStudentRecordDetailsQuery } from 'src/redux/student/records/student-record-details-api';
import { useGetStudentRecordChangesQuery } from 'src/redux/student/records/student-record-changes-api';
import {
  recordsQueryUrl,
  financeProfileQueryReset,
  academicProfileQueryReset,
} from 'src/screens/student/records/records-url-state';

import { StudentProfileHeader } from './student-profile-header';
import { StudentGrNumberAction } from './student-gr-number-dialog';
import { StudentProfileOverview } from './student-profile-overview';
import { StudentProfilePhotoAction } from './student-profile-photo-action';
import { StudentRecordHistoryPanel } from './student-record-history-panel';
import { StudentRegistrationFormPanel } from './student-registration-form-panel';
import { LEGACY_PROFILE_SECTIONS, pendingRegistrationFields } from './student-record-profile-model';

import type { ProfileAcademicYearContext } from './student-profile-data-boundary';

export type StudentProfileContentProps = {
  student: StudentRecordProfile;
  tabs: UseTabsReturn;
  refetch: () => unknown;
};
type Section = {
  value: string;
  label: string;
  icon: ReactElement;
  component: ComponentType<StudentProfileContentProps>;
};
type Props = {
  student: StudentRecordProfile;
  refetch: () => unknown;
  sections?: Section[];
  documents?: ComponentType<StudentProfileContentProps>;
  academicYearContext?: ProfileAcademicYearContext;
  onFormEditingChange?: (editing: boolean) => void;
  onNavigationGuardChange?: (requestNavigation: ((proceed: () => void) => void) | null) => void;
};
const START_TABS = [
  { value: 'overview', label: 'Overview', icon: <Iconify icon={GlobalIcons.dashboard} /> },
  { value: 'details', label: 'Details', icon: <Iconify icon={GlobalIcons.studentProfile} /> },
  { value: 'documents', label: 'Documents', icon: <Iconify icon={GlobalIcons.documentIcon} /> },
];
const HISTORY_TAB = {
  value: 'history',
  label: 'History',
  icon: <Iconify icon={GlobalIcons.history} />,
};
const PROFILE_TABS = [...START_TABS, HISTORY_TAB];
const MAIN_MODULES = ['attendance', 'academic', 'finance', 'remarks'];
export function StudentProfileView({
  student,
  refetch,
  sections = [],
  documents,
  academicYearContext,
  onFormEditingChange,
  onNavigationGuardChange,
}: Props) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const desktop = useResponsive('up', 'lg');
  const currentYear = useSelector((state: RootState) => state.globalState.currentYear);
  const profileAcademicYearId = academicYearContext ? academicYearContext.id : currentYear?.id;
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const legacyTab = params.get('tab');
  const legacyView =
    legacyTab === 'information' || LEGACY_PROFILE_SECTIONS[legacyTab ?? '']
      ? 'details'
      : legacyTab === 'dashboard'
        ? 'activity'
        : legacyTab === 'calender'
          ? 'calendar'
          : legacyTab;
  const requestedView = params.get('view') ?? legacyView ?? 'overview';
  const requested = requestedView === 'admission' ? 'details' : requestedView;
  const view = [...PROFILE_TABS, ...sections].some((item) => item.value === requested)
    ? requested
    : 'overview';
  const modules = sections.filter(
    (item) => !PROFILE_TABS.some((tab) => tab.value === item.value) && item.value !== 'dashboard'
  );
  const primaryTabs = [
    ...START_TABS,
    ...modules.filter((item) => MAIN_MODULES.includes(item.value)),
    HISTORY_TAB,
  ];
  const related = modules.filter((item) => !MAIN_MODULES.includes(item.value));
  const selectedTab = primaryTabs.find((item) => item.value === view);
  const [relatedAnchor, setRelatedAnchor] = useState<HTMLElement | null>(null);
  const [historyPage, setHistoryPage] = useState(0);
  const [historyDate, setHistoryDate] = useState<Dayjs | null>(null);
  const canViewChanges = hasGrantedPermission(permissions, 'Students.Records.Changes.View');
  const canChangePhoto =
    canViewChanges &&
    hasGrantedPermission(permissions, 'Students.Records.Changes.Add') &&
    student.recordsAccess === 'Full' &&
    !student.maskedFields?.includes('Identity');
  const canReadGrRequest =
    view === 'overview' &&
    canViewChanges &&
    student.recordsAccess === 'Full' &&
    student.status === 6 &&
    !student.grNumber?.trim() &&
    student.grNo == null &&
    !student.maskedFields?.includes('Identity') &&
    [student.firstName, student.middleName, student.lastName].some((name) => name?.trim());
  const canAssignGrNumber = hasGrantedPermission(permissions, 'Students.Records.Changes.Add');
  const detailsQuery = useGetStudentRecordDetailsQuery(
    {
      studentId: student.studentId,
      academicYearId: view === 'history' ? undefined : profileAcademicYearId,
    },
    {
      skip: !['overview', 'details', 'history'].includes(view),
      refetchOnMountOrArgChange: true,
    }
  );
  const detailsErrorStatus =
    detailsQuery.error && typeof detailsQuery.error === 'object' && 'status' in detailsQuery.error
      ? detailsQuery.error.status
      : undefined;
  const detailsAccessDenied = detailsErrorStatus === 401 || detailsErrorStatus === 403;
  const details =
    detailsQuery.currentData?.studentId === student.studentId && !detailsAccessDenied
      ? detailsQuery.currentData
      : undefined;
  const historyStart = view === 'history' ? historyDate?.startOf('day') : undefined;
  const pendingDetails =
    details?.formSources?.reduce(
      (count, source) => count + pendingRegistrationFields(source).length,
      0
    ) ?? 0;
  const changes = useGetStudentRecordChangesQuery(
    {
      studentId: student.studentId,
      maxResultCount: 25,
      skipCount: view === 'history' ? historyPage * 25 : 0,
      ...(historyStart && {
        createdFrom: historyStart.toISOString(),
        createdBefore: historyStart.add(1, 'day').toISOString(),
      }),
    },
    { skip: !canViewChanges || !['overview', 'history'].includes(view) }
  );
  const changeItems = !changes.isError ? (changes.currentData?.items ?? []) : [];
  const viewHref = (nextView: string) =>
    recordsQueryUrl(pathname, params.toString(), {
      view: nextView,
      section: undefined,
      tab: undefined,
      edit: undefined,
      correctEmail: undefined,
      reviewRequest: undefined,
      pendingDetails: undefined,
      ...(nextView !== 'academic' && academicProfileQueryReset),
      ...(nextView !== 'finance' && financeProfileQueryReset),
    });
  const tabs = useMemo<UseTabsReturn>(
    () => ({
      value: view,
      setValue: (next) => {
        const value = typeof next === 'function' ? next(view) : next;
        router.push(
          recordsQueryUrl(pathname, params.toString(), {
            view:
              value === 'information'
                ? 'details'
                : value === 'dashboard'
                  ? 'activity'
                  : String(value),
            tab: undefined,
            edit: undefined,
            correctEmail: undefined,
            reviewRequest: undefined,
            pendingDetails: undefined,
            ...(value !== 'academic' && academicProfileQueryReset),
            ...(value !== 'finance' && financeProfileQueryReset),
          }),
          { scroll: false }
        );
      },
      onChange: (_event, next) =>
        router.push(
          recordsQueryUrl(pathname, params.toString(), {
            view: String(next),
            tab: undefined,
            edit: undefined,
            correctEmail: undefined,
            reviewRequest: undefined,
            pendingDetails: undefined,
            ...(next !== 'academic' && academicProfileQueryReset),
            ...(next !== 'finance' && financeProfileQueryReset),
          }),
          { scroll: false }
        ),
    }),
    [view, router, pathname, params]
  );
  const Documents = documents ?? sections.find((item) => item.value === 'documents')?.component;
  const Module = modules.find((item) => item.value === view)?.component;
  const loadingDetails = detailsQuery.isLoading || (detailsQuery.isFetching && !details);
  const fillsProfilePanel =
    ['details', 'documents', 'history', 'attendance'].includes(view) ||
    (desktop && ['academic', 'finance'].includes(view));
  const ProfilePanel = fillsProfilePanel ? Box : Scrollbar;
  const detailsSkeleton = (
    <Stack spacing={1.5} aria-label="Loading student details">
      <Skeleton variant="rounded" height={180} />
      <Skeleton variant="rounded" height={180} />
    </Stack>
  );
  return (
    <>
      <StudentProfileHeader
        student={student}
        photoAction={
          canChangePhoto && (
            <StudentProfilePhotoAction
              key={`profile-photo-${student.studentId}`}
              studentId={student.studentId}
              hasPhoto={student.hasPhoto}
            />
          )
        }
        grNumberAction={
          canReadGrRequest && (
            <StudentGrNumberAction
              key={`profile-gr-${student.studentId}`}
              student={student}
              canAssign={canAssignGrNumber}
            />
          )
        }
      />
      <Paper
        variant="outlined"
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          alignItems: { xs: 'stretch', sm: 'center' },
          flexShrink: 0,
          minWidth: 0,
          borderRadius: 1,
          overflow: 'hidden',
        }}
      >
        <CustomTabs
          value={selectedTab?.value ?? false}
          guardUnsavedChanges={false}
          variant="scrollable"
          scrollButtons="auto"
          allowScrollButtonsMobile
          aria-label="Student profile tabs"
          slotProps={{ scroller: { py: 0.5 } }}
          sx={{ minWidth: 0, flex: 1 }}
        >
          {primaryTabs.map((item) => (
            <Tab
              key={item.value}
              id={`student-profile-tab-${item.value}`}
              component={RouterLink}
              href={viewHref(item.value)}
              value={item.value}
              icon={item.icon}
              iconPosition="start"
              label={
                item.value === 'details' && pendingDetails ? (
                  <Stack direction="row" alignItems="center" spacing={0.75}>
                    <span>{item.label}</span>
                    <Label color="warning">{pendingDetails} pending</Label>
                  </Stack>
                ) : (
                  item.label
                )
              }
              aria-controls={`student-profile-panel-${item.value}`}
            />
          ))}
        </CustomTabs>
        {related.length > 0 && (
          <>
            <Button
              size="small"
              color="inherit"
              onClick={(event) => setRelatedAnchor(event.currentTarget)}
              aria-haspopup="menu"
              aria-expanded={Boolean(relatedAnchor)}
              endIcon={<Iconify icon={GlobalIcons.expandMore} />}
              sx={{ flexShrink: 0, mx: 1, my: 0.5, alignSelf: { xs: 'flex-end', sm: 'center' } }}
            >
              {related.find((item) => item.value === view)?.label ?? 'Related modules'}
            </Button>
            <Menu
              anchorEl={relatedAnchor}
              open={Boolean(relatedAnchor)}
              onClose={() => setRelatedAnchor(null)}
              slotProps={{ list: { disabledItemsFocusable: true } }}
            >
              {related.map((item) => (
                <MenuItem
                  key={item.value}
                  disabled
                  sx={{ gap: 1, '&.Mui-disabled': { opacity: 1, color: 'text.secondary' } }}
                >
                  {item.icon}
                  <Box component="span" sx={{ flex: 1 }}>
                    {item.label}
                  </Box>
                  <Label sx={{ flexShrink: 0 }}>Coming soon</Label>
                </MenuItem>
              ))}
            </Menu>
          </>
        )}
      </Paper>
      {academicYearContext && academicYearContext.id !== currentYear?.id && (
        <StudentFeedback notificationKey="STU-0763" presentation="persistent" severity="info">
          This form is being edited for {academicYearContext.name || 'the original academic year'}.
          Finish editing to switch the profile to the selected year.
        </StudentFeedback>
      )}
      <ProfilePanel
        sx={{
          flex: 1,
          minHeight: 0,
          ...(fillsProfilePanel && {
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }),
        }}
      >
        <Box
          role="tabpanel"
          id={`student-profile-panel-${view}`}
          aria-busy={detailsQuery.isFetching && ['overview', 'details', 'history'].includes(view)}
          aria-labelledby={selectedTab ? `student-profile-tab-${selectedTab.value}` : undefined}
          sx={{
            minWidth: 0,
            ...(fillsProfilePanel && {
              height: 1,
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
            }),
          }}
        >
          <Stack spacing={2} sx={fillsProfilePanel ? { flex: 1, minHeight: 0 } : undefined}>
            {detailsQuery.isError && ['overview', 'details', 'history'].includes(view) && (
              <StudentFeedback
                notificationKey="STU-0764"
                presentation="toast"
                severity="error"
                toastAction={<Button onClick={() => detailsQuery.refetch()}>Retry details</Button>}
              >
                Student details could not be loaded. Your profile context has been kept.
              </StudentFeedback>
            )}
            {changes.isError && view === 'overview' && canViewChanges && (
              <StudentFeedback
                notificationKey="STU-0765"
                presentation="toast"
                severity="error"
                toastAction={<Button onClick={() => changes.refetch()}>Retry history</Button>}
              >
                Record change history could not be loaded.
              </StudentFeedback>
            )}
            {view === 'overview' && (
              <StudentProfileOverview
                student={student}
                details={details}
                changes={changeItems}
                changesLoading={changes.isLoading || (changes.isFetching && !changes.currentData)}
                changesError={changes.isError}
                canReadChanges={canViewChanges}
                detailsLoading={loadingDetails}
                detailsError={detailsQuery.isError}
                academicYear={academicYearContext ?? currentYear}
                historyHref={viewHref('history')}
              />
            )}
            {view === 'details' &&
              (loadingDetails ? (
                detailsSkeleton
              ) : details ? (
                <StudentRegistrationFormPanel
                  key={details.studentId}
                  details={details}
                  student={student}
                  focusPending={params.get('pendingDetails') === '1'}
                  onEditingChange={onFormEditingChange}
                  onNavigationGuardChange={onNavigationGuardChange}
                  onSaved={() => {
                    refetch();
                    detailsQuery.refetch();
                  }}
                />
              ) : null)}
            {view === 'documents' && Documents && (
              <Documents student={student} tabs={tabs} refetch={refetch} />
            )}
            {view === 'history' && (
              <StudentRecordHistoryPanel
                student={student}
                changes={changeItems}
                sources={[
                  ...(details?.formSources ?? []),
                  ...(details?.registrationSources ?? []),
                ].filter(
                  (source, index, sources) =>
                    sources.findIndex(
                      (item) =>
                        item.submissionId === source.submissionId &&
                        item.definition?.id === source.definition?.id
                    ) === index
                )}
                canReadChanges={canViewChanges}
                isLoading={changes.isLoading || (changes.isFetching && !changes.currentData)}
                isError={changes.isError}
                isFetching={changes.isFetching}
                dateFilter={historyDate}
                onDateFilterChange={(next) => {
                  setHistoryDate(next);
                  setHistoryPage(0);
                }}
                onRetry={() => changes.refetch()}
                page={historyPage}
                pageSize={25}
                totalCount={changes.currentData?.totalCount ?? 0}
                onPageChange={setHistoryPage}
                linkedRequestId={params.get('reviewRequest') ?? undefined}
                canReviewCustomDetails={Boolean(
                  details &&
                  !details.customDetailsMasked &&
                  !detailsQuery.isError &&
                  !detailsQuery.isFetching
                )}
                onCloseLinkedRequest={() =>
                  router.replace(
                    recordsQueryUrl(pathname, params.toString(), { reviewRequest: undefined }),
                    {
                      scroll: false,
                    }
                  )
                }
              />
            )}
            {Module && <Module student={student} tabs={tabs} refetch={refetch} />}
          </Stack>
        </Box>
      </ProfilePanel>
    </>
  );
}

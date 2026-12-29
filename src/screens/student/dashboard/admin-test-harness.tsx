import type { PropsWithChildren } from 'react';
import type {
  StudentDashboardSectionKey,
  StudentDashboardFilterOptions,
  StudentModuleDashboardSection,
} from 'src/redux/student/dashboard/student-module-dashboard-types';

import { toast } from 'sonner';
import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import auth from 'src/redux/auth/authSlice';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { SessionProvider } from 'next-auth/react';
import { vi, afterEach, beforeEach } from 'vitest';
import { Snackbar } from 'src/components/snackbar';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, cleanup } from '@testing-library/react';
import globalState from 'src/redux/globalState/globalSlice';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';
import { defaultSettings } from 'src/components/settings/config-settings';
import { LocalizationProvider } from 'src/components/Localization-provider/localization-provider';

import StudentDashboard from './index';
import {
  dashboardContext,
  createDashboardStore,
  dashboardPermissions,
} from './dashboard-test-fixture';

const adminNavigation = vi.hoisted(() => ({
  pathname: '/student/dashboard',
  query: '',
  listeners: new Set<() => void>(),
  replace: vi.fn(),
}));
export { adminNavigation };

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden="true" /> }));
vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    usePathname: () => adminNavigation.pathname,
    useSearchParams: () => {
      const query = useSyncExternalStore(
        (listener) => {
          adminNavigation.listeners.add(listener);
          return () => adminNavigation.listeners.delete(listener);
        },
        () => adminNavigation.query
      );
      return new URLSearchParams(query);
    },
    useRouter: () => ({ replace: adminNavigation.replace, push: adminNavigation.replace }),
  };
});

export function navigateAdmin(query: string) {
  const search = query ? `?${query.replace(/^\?/, '')}` : '';
  window.history.replaceState(null, '', `${adminNavigation.pathname}${search}`);
}

export const adminPermissions = [
  ...dashboardPermissions,
  ...[
    'Students.Onboarding.View',
    'Students.Records.Changes.View',
    'Students.Records.Changes.Add',
    'Students.Records.Birthdays.View',
    'Students.Admissions.Inquiries.View',
    'Students.Admissions.Applications.View',
    'Students.Admissions.Applications.Add',
    'Students.Attendance.LeaveAndAbsent.View',
    'ShikshaMitra.Module.Students.Onboarding',
  ].map((name) => ({ name, isGranted: true })),
];

export const adminContext = {
  ...dashboardContext,
  mode: 'admin' as const,
  displayName: 'School admin',
  links: [
    ...dashboardContext.links,
    {
      id: 'inquiries',
      label: 'Admissions inquiries',
      description: 'Follow up with prospective families.',
      href: '/student/admissions/inquiries',
      icon: 'mdi:comment-question-outline',
      permission: 'Students.Admissions.Inquiries.View',
      visibilityPermission: 'ShikshaMitra.Module.Students.Enrollment',
    },
    {
      id: 'birthdays',
      label: 'Student birthdays',
      description: 'Student birthdays in scope.',
      href: '/student/records/birthdays',
      icon: 'mdi:cake-variant-outline',
      permission: 'Students.Records.Birthdays.View',
      visibilityPermission: 'ShikshaMitra.Module.Students.Records',
    },
    {
      id: 'onboarding',
      label: 'Open Onboarding',
      description: 'Complete student setup.',
      href: '/student/onboarding',
      icon: 'mdi:clipboard-account-outline',
      permission: 'Students.Onboarding.View',
      visibilityPermission: 'ShikshaMitra.Module.Students.Onboarding',
    },
    {
      id: 'applications',
      label: 'Open Admissions',
      description: 'Review applications.',
      href: '/student/admissions/applications',
      icon: 'mdi:application-edit-outline',
      permission: 'Students.Admissions.Applications.View',
      visibilityPermission: 'ShikshaMitra.Module.Students.Enrollment',
    },
    {
      id: 'attendance',
      label: 'Open Attendance',
      description: 'Complete today’s registers.',
      href: '/student/attendance/take-attendance',
      icon: 'mdi:calendar-check-outline',
      permission: 'Students.Attendance.MarkAttendance.View',
      visibilityPermission: 'ShikshaMitra.Module.Students.Attendance',
    },
  ],
};
export const adminOptions: StudentDashboardFilterOptions = {
  boards: [
    { id: 'board-1', name: 'CBSE' },
    { id: 'board-2', name: 'State Board' },
  ],
  mediums: [
    { id: 'medium-1', name: 'English', parentId: 'board-1' },
    { id: 'medium-2', name: 'Hindi', parentId: 'board-2' },
  ],
  standards: [
    { id: 'class-5', name: 'Class 5', parentId: 'medium-1' },
    { id: 'class-6', name: 'Class 6', parentId: 'medium-2' },
  ],
  divisions: [
    { id: 'division-a', name: 'A', parentId: 'class-5' },
    { id: 'division-b', name: 'B', parentId: 'class-5' },
  ],
};

export const adminSection = (
  key: StudentDashboardSectionKey,
  year = 'year-1',
  value = 111,
  attendanceDate = '2026-10-14'
): StudentModuleDashboardSection => ({
  key,
  academicYearId: year,
  generatedAt: '2026-10-14T05:00:00Z',
  description: 'Selected year and permitted scope.',
  metrics:
    key === 'records'
      ? [
          {
            id: 'active',
            label: 'Active students',
            value,
            tone: 'neutral',
            href: '/student/records/directory?population=Active',
            permission: 'Students.Records.StudentList.View',
          },
        ]
      : key === 'admissions'
        ? [
            {
              id: 'setup',
              label: 'Unfinished onboarding',
              value: value ? 12 : 0,
              tone: 'warning',
              href: '/student/onboarding?dashboardPreset=unfinished',
              permission: 'Students.Onboarding.View',
            },
            {
              id: 'pipeline',
              label: 'Applications in pipeline',
              value: value ? 24 : 0,
              tone: 'neutral',
              href: '/student/admissions/pipeline?dashboard=pipeline',
              permission: 'Students.Admissions.Applications.View',
            },
            {
              id: 'openInquiries',
              label: 'Open inquiries',
              value: value ? 18 : 0,
              tone: 'neutral',
              href: '/student/admissions/inquiries?dashboard=open-inquiries',
              permission: 'Students.Admissions.Inquiries.View',
            },
            {
              id: 'attention',
              label: 'Setup needs attention',
              value: value ? 21 : 0,
              tone: 'warning',
              href: '/student/onboarding?dashboardPreset=attention',
              permission: 'Students.Onboarding.View',
            },
          ]
        : [],
  pipelineStages:
    key === 'admissions' && value
      ? [
          { id: 'registration', label: 'Registration', value: 16 },
          { id: 'documents', label: 'Documents', value: 5 },
          { id: 'document-review', label: ' documents ', value: 3 },
          { id: 'review', label: 'Application review', value: 0 },
          { id: 'assessment', label: 'Assessment', value: 0 },
          { id: 'offer', label: 'Offer', value: 0 },
        ]
      : [],
  admissionWorkflows:
    key === 'admissions' && value
      ? [
          {
            id: 'primary-workflow',
            name: 'Primary admissions',
            version: 1,
            stages: [
              { id: 'registration', label: 'Registration', value: 16 },
              { id: 'documents', label: 'Documents', value: 2 },
              { id: 'review', label: 'Application review', value: 0 },
              { id: 'documents-later', label: ' documents ', value: 3 },
            ],
          },
          {
            id: 'secondary-workflow',
            name: 'Secondary admissions',
            version: 1,
            stages: [
              { id: 'assessment', label: 'Assessment', value: 0 },
              { id: 'document-review', label: ' documents ', value: 3 },
              { id: 'offer', label: 'Offer', value: 0 },
            ],
          },
        ]
      : [],
  classStrength:
    key === 'records' && value
      ? [
          {
            standardId: 'class-5',
            label: 'Class 5',
            students: value,
            href: '/student/records/directory?class=class-5',
            divisions: [
              {
                divisionId: 'division-a',
                label: 'A',
                students: 56,
                href: '/student/records/directory?division=division-a',
              },
              {
                divisionId: 'division-b',
                label: 'B',
                students: 55,
                href: '/student/records/directory?division=division-b',
              },
            ],
          },
        ]
      : [],
  classStrengthTotalCount: key === 'records' && value ? 1 : 0,
  attentionItems:
    key === 'admissions' && value
      ? [
          {
            caseId: 'case-1',
            studentId: 'student-1',
            studentName: 'Aarav Shah',
            className: 'Class 5',
            divisionName: 'A',
            blocker: 'GR number missing',
            ownerName: 'Riya Patel',
            dueAt: '2026-10-13T05:00:00Z',
            href: '/student/onboarding/case-1',
          },
        ]
      : [],
  attentionTotalCount: key === 'admissions' && value ? 21 : 0,
  workGroups:
    key === 'admissions'
      ? [
          {
            id: 'admissionDecisions',
            label: 'Admission decisions pending',
            value: value ? 4 : 0,
            tone: 'warning',
            href: '/student/admissions/applications?dashboardPreset=decisions',
            permission: 'Students.Admissions.Applications.View',
          },
        ]
      : [],
  onboardingTasks:
    key === 'admissions'
      ? [
          {
            id: 'gr',
            label: 'GR number pending',
            value: value ? 2 : 0,
            tone: 'warning',
            href: '/student/onboarding?dashboardPreset=gr',
            permission: 'Students.Onboarding.View',
          },
        ]
      : [],
  attendanceToday:
    key === 'attendance'
      ? {
          schoolDate: attendanceDate,
          schoolToday: '2026-10-14',
          timeZone: 'Asia/Kolkata',
          availability: value ? 'available' : 'noExpected',
          provisional: false,
          expected: value ? 10 : 0,
          missing: value ? 2 : 0,
          draft: value ? 1 : 0,
          submitted: value ? 7 : 0,
          review: 0,
          href: `/student/attendance/take-attendance?date=${attendanceDate}&view=pending`,
          missingHref: `/student/attendance/take-attendance?date=${attendanceDate}&view=pending&status=missing`,
        }
      : null,
});

export const adminRequests: { path: string; query: URLSearchParams }[] = [];
const pendingResponses = new Set<() => void>();
export function deferAdminResponse() {
  let resolve: () => void = () => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  const release = () => {
    pendingResponses.delete(release);
    resolve();
  };
  pendingResponses.add(release);
  return { promise, release };
}
function createAdminStore(permissions = adminPermissions) {
  return configureStore({
    reducer: { auth, globalState, confirmPopup, [api.reducerPath]: api.reducer },
    middleware: (defaults) => defaults().concat(api.middleware),
    preloadedState: createDashboardStore(permissions).getState(),
  });
}
let store: ReturnType<typeof createAdminStore>;
export const getAdminStore = () => store;
const session = {
  accessToken: 'student-dashboard-test-token',
  profile: { sub: 'admin-1', tenantid: 'school-1' },
  user: { name: 'School admin' },
  expires: '2099-01-01T00:00:00Z',
};
const theme = createTheme(defaultSettings);

beforeEach(() => {
  adminRequests.length = 0;
  const replaceState = window.history.replaceState.bind(window.history);
  // Mirror the App Router's native history integration in jsdom.
  vi.spyOn(window.history, 'replaceState').mockImplementation((state, unused, url) => {
    replaceState(state, unused, url);
    adminNavigation.query = window.location.search.slice(1);
    adminNavigation.listeners.forEach((listener) => listener());
  });
  navigateAdmin('');
  adminNavigation.replace
    .mockReset()
    .mockImplementation((href: string) => navigateAdmin(new URL(href, 'http://localhost').search));
  clearCachedAuthSession();
  store = createAdminStore(adminPermissions);
  const record = (request: Request) => {
    const url = new URL(request.url);
    adminRequests.push({ path: url.pathname.split('/').pop() ?? '', query: url.searchParams });
  };
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(session)),
    http.get('*/api/students/dashboard/context', ({ request }) => {
      record(request);
      return HttpResponse.json(adminContext);
    }),
    http.get('*/api/students/dashboard/filters', ({ request }) => {
      record(request);
      return HttpResponse.json({ data: adminOptions });
    }),
    http.get('*/api/students/dashboard/admin/activity', ({ request }) => {
      record(request);
      const params = new URL(request.url).searchParams;
      const milestones = [
        { id: 'newInquiries', label: 'New inquiries', value: 3 },
        { id: 'applicationsSubmitted', label: 'Applications submitted', value: 2 },
        { id: 'admissionsFinalized', label: 'Admissions finalized', value: 1 },
        { id: 'setupCompleted', label: 'Student setup completed', value: 1 },
      ];
      return HttpResponse.json({
        generatedAt: '2026-12-28T12:00:00Z',
        from: params.get('from'),
        to: params.get('to'),
        groupBy: params.get('groupBy'),
        milestones,
        buckets: [{ from: params.get('from'), to: params.get('to'), values: milestones }],
        recent: [],
        workflows: [],
        conversion: { inquiries: 3, submitted: 2, finalized: 1, rate: 33.3, asOf: '2026-12-28' },
      });
    }),
    http.get('*/api/students/dashboard/admin/tasks', ({ request }) => {
      record(request);
      return HttpResponse.json({
        generatedAt: '2026-12-28T12:00:00Z',
        schoolDate: '2026-12-28',
        queues: [],
      });
    }),
    http.get('*/api/students/dashboard/admin/analytics/attendance', ({ request }) => {
      record(request);
      return HttpResponse.json({
        generatedAt: '2026-12-28T12:00:00Z',
        timeZone: 'Asia/Kolkata',
        points: [],
        classes: [],
        reportHref: '/student/attendance/reports',
      });
    }),
    http.get('*/api/students/dashboard/sections/:section', ({ params, request }) => {
      record(request);
      const query = new URL(request.url).searchParams;
      return HttpResponse.json({
        data: adminSection(
          String(params.section) as StudentDashboardSectionKey,
          query.get('academicYearId') ?? '',
          111,
          query.get('date') ?? undefined
        ),
      });
    }),
    http.get('*/api/students/dashboard/class-strength', ({ request }) => {
      record(request);
      const secondPage = new URL(request.url).searchParams.get('skipCount') === '4';
      const items = secondPage
        ? [
            {
              standardId: null,
              className: 'Unassigned class',
              boys: null,
              girls: null,
              notRecorded: null,
              otherRecorded: null,
              totalStudents: 4,
            },
          ]
        : [
            {
              standardId: 'class-5',
              className: 'Class 5',
              boys: 56,
              girls: 52,
              notRecorded: 2,
              otherRecorded: 1,
              totalStudents: 111,
            },
            {
              standardId: 'class-6',
              className: 'Class 6',
              boys: 5,
              girls: 4,
              notRecorded: 0,
              otherRecorded: 0,
              totalStudents: 9,
            },
            {
              standardId: 'class-7',
              className: 'Class 7',
              boys: 7,
              girls: 6,
              notRecorded: 0,
              otherRecorded: 0,
              totalStudents: 13,
            },
            {
              standardId: 'class-8',
              className: 'Class 8',
              boys: 14,
              girls: 11,
              notRecorded: 1,
              otherRecorded: 0,
              totalStudents: 26,
            },
          ];
      return HttpResponse.json({ totalCount: 5, items });
    }),
    http.get('*/api/students/records/birthdays', ({ request }) => {
      record(request);
      return HttpResponse.json({ totalCount: 0, items: [] });
    })
  );
});

afterEach(async () => {
  pendingResponses.forEach((release) => release());
  cleanup();
  await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));
  store.dispatch(api.util.resetApiState());
  clearCachedAuthSession();
  toast.dismiss();
  vi.mocked(window.history.replaceState).mockRestore();
});

export function mountAdmin(permissions = adminPermissions, query = '') {
  navigateAdmin(query);
  store = createAdminStore(permissions);
  const Wrapper = ({ children }: PropsWithChildren) => (
    <ThemeProvider theme={theme}>
      <SessionProvider session={session} refetchOnWindowFocus={false}>
        <LocalizationProvider>
          <Provider store={store}>
            <Snackbar />
            {children}
          </Provider>
        </LocalizationProvider>
      </SessionProvider>
    </ThemeProvider>
  );
  return render(<StudentDashboard />, { wrapper: Wrapper });
}

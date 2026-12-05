import type { ReactNode } from 'react';
import type { AlertProps } from '@mui/material';
import type { StudentRecordProfile } from 'src/redux/student/student-profile-types';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { studentType } from 'src/redux/tagTypes';
import { configureStore } from '@reduxjs/toolkit';
import { vi, afterEach, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, cleanup } from '@testing-library/react';
import auth, { setPermissions } from 'src/redux/auth/authSlice';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';
import { defaultSettings } from 'src/components/settings/config-settings';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import globalState, { academicYearResolved } from 'src/redux/globalState/globalSlice';

import Document from './document';
import { StudentProfileView } from './student-profile-view';
import { StudentProfileDataBoundary } from './student-profile-data-boundary';

import type { ProfileAcademicYearContext } from './student-profile-data-boundary';

const profileNavigation = vi.hoisted(() => ({
  query: '',
  listeners: new Set<() => void>(),
  push: vi.fn((url: string) => {
    profileNavigation.query = new URL(url, 'http://localhost').search;
    profileNavigation.listeners.forEach((listener) => listener());
  }),
}));
export { profileNavigation };
vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    useSearchParams: () =>
      new URLSearchParams(
        useSyncExternalStore(
          (listener) => {
            profileNavigation.listeners.add(listener);
            return () => profileNavigation.listeners.delete(listener);
          },
          () => profileNavigation.query
        )
      ),
    useRouter: () => ({ push: profileNavigation.push, replace: profileNavigation.push }),
    usePathname: () => '/student/profile',
  };
});
vi.mock('next/link', () => ({
  default: ({ href, children, onClick, ...props }: any) => (
    <a
      href={href}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented && !event.ctrlKey && !event.metaKey && event.button === 0) {
          event.preventDefault();
          profileNavigation.push(href);
        }
      }}
    >
      {children}
    </a>
  ),
}));
beforeEach(() => {
  profileNavigation.query = '';
  profileNavigation.push.mockClear();
  mswServer.use(
    http.get(
      '*/api/students/records/:studentId/photo',
      () => new HttpResponse(null, { status: 404 })
    ),
    http.get(profileDetailsPath, ({ params }) =>
      HttpResponse.json({
        data: {
          studentId: params.studentId,
          recordsAccess: 'Full',
          structuredSections: [],
          registrationSources: [],
          customDetailsMasked: false,
          customDetailsEditable: false,
        },
      })
    )
  );
});

vi.mock('src/components/iconify', async () => {
  const { isValidElement } = await import('react');
  return {
    Iconify: ({ icon }: { icon: unknown }) => {
      if (isValidElement(icon)) throw new TypeError('Iconify requires an icon name or data.');
      return <span aria-hidden="true" />;
    },
  };
});
vi.mock('@mui/icons-material', () => {
  const Icon = () => <svg aria-hidden="true" />;
  return Object.fromEntries(
    [
      'Close',
      'Info',
      'Error',
      'CheckCircle',
      'WarningAmber',
      'ArrowUpward',
      'ArrowDownward',
      'Clear',
      'Search',
      'RemoveRedEye',
      'ExpandLess',
      'ExpandMore',
    ].map((name) => [name, Icon])
  );
});

export const profileStudentId = 'ad400001-0000-4000-8000-000000000001';
export const studentProfile: StudentRecordProfile = {
  id: profileStudentId,
  studentId: profileStudentId,
  firstName: 'Aanya',
  middleName: null,
  lastName: 'Patel',
  grNo: 123,
  grNumber: 'GR-2026-00123',
  rollNo: 7,
  standardId: 'ad400002-0000-4000-8000-000000000001',
  standardName: 'Grade 5',
  divisionId: 'ad400003-0000-4000-8000-000000000001',
  divisionName: 'A',
  academicMediumId: 'ad400004-0000-4000-8000-000000000001',
  academicMediumName: 'English',
  status: 6,
  dateOfBirth: '2016-04-01T00:00:00+00:00',
  gender: 1,
};
export const profilePath = '*/api/students/records/:studentId/profile';
export const profileDetailsPath = '*/api/students/records/:studentId/details';
export const profileDocumentsPath =
  '*/api/app/student-document/required-documents-status/:studentId';
export const profileEvidencePath = '*/api/student/records/students/:studentId/admission-evidence';
const sections = [
  {
    value: 'dashboard',
    label: 'Dashboard',
    icon: <span />,
    component: () => <div>Student overview</div>,
  },
  { value: 'documents', label: 'Documents', icon: <span />, component: Document },
];
const createProfileTestStore = () =>
  configureStore({
    reducer: { auth, globalState, confirmPopup, [api.reducerPath]: api.reducer },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
const stores: ReturnType<typeof createProfileTestStore>[] = [];
export function renderProfileComponent(
  children: ReactNode,
  permissions: string[],
  academicYearReady = true
) {
  clearCachedAuthSession();
  mswServer.use(http.get('*/api/auth/session', () => HttpResponse.json(null)));
  const store = createProfileTestStore();
  stores.push(store);
  if (academicYearReady) store.dispatch(academicYearResolved());
  store.dispatch(
    setPermissions(
      permissions.map((name) => ({
        name,
        isGranted: true,
      }))
    )
  );
  const view = render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <LocalizationProvider dateAdapter={AdapterDayjs}>{children}</LocalizationProvider>
      </ThemeProvider>
    </Provider>
  );
  return { ...view, dispatch: store.dispatch, getState: store.getState };
}

export function renderStudentProfile(
  studentId = profileStudentId,
  permissions = ['Students.Records.StudentList.View', 'Students.Admissions.Documents.View'],
  academicYearContext?: ProfileAcademicYearContext,
  profileSections: Parameters<typeof StudentProfileView>[0]['sections'] = sections,
  academicYearReady = true
) {
  const view = renderProfileComponent(
    <StudentProfileDataBoundary studentId={studentId} academicYearContext={academicYearContext}>
      {(student, refetch) => (
        <StudentProfileView
          student={student}
          refetch={refetch}
          sections={profileSections}
          academicYearContext={academicYearContext}
        />
      )}
    </StudentProfileDataBoundary>,
    permissions,
    academicYearReady
  );
  return {
    ...view,
    invalidateProfile: () => {
      view.dispatch(
        api.util.invalidateTags([{ type: studentType.student, id: `RECORDS-PROFILE-${studentId}` }])
      );
    },
  };
}
export function renderProfileToastAction(
  notice: { alertProps?: AlertProps | ((id: string | number) => AlertProps) } | undefined
) {
  const props =
    typeof notice?.alertProps === 'function'
      ? notice.alertProps('profile-test')
      : notice?.alertProps;
  return render(
    <ThemeProvider theme={createTheme(defaultSettings)}>{props?.action}</ThemeProvider>
  );
}
afterEach(() => {
  cleanup();
  stores.splice(0).forEach((store) => store.dispatch(api.util.resetApiState()));
  clearCachedAuthSession();
});

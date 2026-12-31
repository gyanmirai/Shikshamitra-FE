import type { ReactNode } from 'react';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { SessionProvider } from 'next-auth/react';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import AttendanceReportScreen from './index';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const route = vi.hoisted(() => ({ search: '', push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(route.search),
  usePathname: () => '/student/attendance/reports',
  useRouter: () => ({ push: route.push, replace: route.push }),
}));
vi.mock('src/components/iconify/iconify', () => ({ Iconify: () => null }));
// Happy DOM cannot reliably cancel the native animations used by the report picker.
vi.mock('framer-motion', () => ({
  motion: { div: ({ children }: { children: ReactNode }) => <div>{children}</div> },
  AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

const linkedYearId = '11111111-1111-4111-8111-111111111111';
const headerYearId = '22222222-2222-4222-8222-222222222222';
const theme = createTheme(defaultSettings);
const linkedYearBoard = {
  id: 'board',
  name: 'Board',
  academicYearId: linkedYearId,
  educationMediums: [
    {
      id: 'medium',
      name: 'English',
      educationMediumStages: [
        {
          id: 'stage',
          standards: [
            {
              id: 'class',
              name: 'Class 6',
              divisions: [{ id: 'division', name: 'A' }],
            },
          ],
        },
      ],
    },
  ],
};
const session = {
  accessToken: 'attendance-report-test-token',
  expires: '2027-01-01T00:00:00.000Z',
  profile: { sub: 'teacher', tenantid: 'school' },
};
const reports: unknown[] = [];

function renderReport(currentYearId = headerYearId) {
  const store = configureStore({
    reducer: {
      auth: () => ({
        permissions: [{ name: 'Students.Attendance.Reports.Add', isGranted: true }],
        sessionContext: { tenantId: 'school' },
        user: { sub: 'teacher' },
      }),
      globalState: () => ({
        currentYear: { id: currentYearId, name: 'Header year' },
        currentBoard: { id: 'header-board', name: 'Header board' },
        currentMedium: { id: 'header-medium', name: 'Header medium' },
      }),
      [api.reducerPath]: api.reducer,
    },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  return render(
    <Provider store={store}>
      <SessionProvider session={session} refetchOnWindowFocus={false}>
        <ThemeProvider theme={theme}>
          <LocalizationProvider dateAdapter={AdapterDayjs}>
            <AttendanceReportScreen />
          </LocalizationProvider>
        </ThemeProvider>
      </SessionProvider>
    </Provider>
  );
}

beforeEach(() => {
  reports.length = 0;
  route.push.mockClear();
  route.search = `year=${linkedYearId}&board=board&medium=medium&class=class&division=division&from=2026-11-23&to=2026-11-29`;
  clearCachedAuthSession();
  mswServer.use(
    http.get('*/api/auth/session', () => HttpResponse.json(session)),
    http.get('*/api/app/academic-year/:id', ({ params }) =>
      HttpResponse.json({
        id: params.id,
        name: '2026–2027',
      })
    ),
    http.get('*/api/app/user-scope/user-scope-hierarchy', () =>
      HttpResponse.json({
        userId: 'teacher',
        isAdmin: false,
        accessibleHierarchy: [{ academicYearId: linkedYearId, hasFullBoardAccess: true }],
      })
    ),
    http.get('*/api/app/education-board', () =>
      HttpResponse.json({
        items: [linkedYearBoard],
      })
    ),
    http.get('*/api/app/education-board/hierarchy', ({ request }) =>
      HttpResponse.json({
        items:
          new URL(request.url).searchParams.get('academicYearId') === linkedYearId
            ? [linkedYearBoard]
            : [],
      })
    ),
    http.post('*/api/students/attendance/reports/preview', async ({ request }) => {
      reports.push(await request.json());
      return HttpResponse.json({ rows: [], columns: [], totalCount: 0 });
    })
  );
});

afterEach(clearCachedAuthSession);

async function openPreview() {
  const preview = await screen.findByRole('button', { name: 'Preview' });
  await waitFor(() => expect(preview).toBeEnabled());
  expect(reports).toEqual([]);
  fireEvent.click(preview);
}

it('uses the digest year, placement, and full week in the report request', async () => {
  renderReport();
  await openPreview();
  await waitFor(() =>
    expect(reports).toEqual([
      {
        academicYearId: linkedYearId,
        reportType: 'EligibleRegister', format: 'excel',
        criteria: { boardIds: ['board'], mediumIds: ['medium'], classIds: ['class'], divisionIds: ['division'], genders: [], attendanceStatuses: [], recordingStatuses: [] },
        startDate: '2026-11-23',
        endDate: '2026-11-29',
        belowTargetOnly: false,
        skipCount: 0,
        maxResultCount: 10,
      },
    ])
  );
  expect(screen.getByRole('dialog', { name: 'Student Attendance Register' })).toBeVisible();
});

it('preserves the all-assigned-class trend population instead of defaulting to the first board and medium', async () => {
  route.search = `year=${linkedYearId}&from=2026-11-23&to=2026-11-29&assignedOnly=1&belowTarget=1`;
  renderReport();
  expect(screen.queryByRole('checkbox', { name: 'Low attendance only' })).not.toBeInTheDocument();
  await openPreview();
  await waitFor(() =>
    expect(reports).toEqual([
      {
        academicYearId: linkedYearId,
        startDate: '2026-11-23',
        endDate: '2026-11-29',
        reportType: 'EligibleRegister', format: 'excel',
        criteria: { boardIds: [], mediumIds: [], classIds: [], divisionIds: [], genders: [], attendanceStatuses: ['BelowTarget'], recordingStatuses: [] },
        belowTargetOnly: false,
        assignedClassesOnly: true,
        skipCount: 0,
        maxResultCount: 10,
      },
    ])
  );
  expect(screen.getByRole('dialog', { name: 'Student Attendance Register' })).toBeVisible();
});

it.each([headerYearId, linkedYearId])(
  'opens a digest outside the default board-list page when the header year is %s',
  async (currentYearId) => {
    route.search += '&belowTarget=1';
    mswServer.use(
      http.get('*/api/app/education-board', () =>
        HttpResponse.json({
          totalCount: 12,
          items: Array.from({ length: 10 }, (_, index) => ({
            id: `other-board-${index}`,
            name: 'Other board',
            academicYearId: headerYearId,
          })),
        })
      )
    );
    renderReport(currentYearId);
    await openPreview();
    await waitFor(() =>
      expect(reports).toContainEqual(
        expect.objectContaining({
          academicYearId: linkedYearId,
          criteria: expect.objectContaining({ boardIds: ['board'], divisionIds: ['division'], attendanceStatuses: ['BelowTarget'] }),
          belowTargetOnly: false,
        })
      )
    );
  }
);


it('keeps an unavailable linked division from opening a broader report', async () => {
  route.search = route.search.replace('division=division', 'division=unavailable');
  renderReport(linkedYearId);
  expect(
    await screen.findByText('The academic year or class scope in this link is unavailable.')
  ).toBeVisible();
  expect(screen.getByRole('button', { name: 'Preview' })).toBeDisabled();
  expect(reports).toEqual([]);
});

it('applies searchable checkbox changes immediately to the draft and the preview request', async () => {
  renderReport();
  const preview = await screen.findByRole('button', { name: 'Preview' });
  await waitFor(() => expect(preview).toBeEnabled());
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Board' }));
  const boards = screen.getByRole('listbox', { name: 'Board' });
  fireEvent.click(within(boards).getByRole('option', { name: 'All' }));
  fireEvent.keyDown(boards, { key: 'Escape' });
  expect(screen.getByRole('combobox', { name: 'Board' })).toHaveTextContent('All');
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Gender' }));
  const genders = screen.getByRole('listbox', { name: 'Gender' });
  fireEvent.click(within(genders).getByRole('option', { name: 'Male' }));
  fireEvent.click(within(genders).getByRole('option', { name: 'Female' }));
  fireEvent.keyDown(genders, { key: 'Escape' });
  expect(screen.getByRole('combobox', { name: 'Gender' })).toHaveTextContent('2 Selected');
  fireEvent.click(preview);
  await waitFor(() => expect(reports).toContainEqual(expect.objectContaining({
    academicYearId: linkedYearId,
    criteria: expect.objectContaining({ boardIds: [], genders: ['Male', 'Female'], divisionIds: ['division'] }),
  })));
});

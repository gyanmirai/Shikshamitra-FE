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
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import AttendanceReportScreen from './index';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const route = vi.hoisted(() => ({ search: '', push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(route.search),
  usePathname: () => '/student/attendance/reports',
  useRouter: () => ({ push: route.push }),
}));
vi.mock('src/components/iconify/iconify', () => ({ Iconify: () => null }));

const linkedYearId = '11111111-1111-4111-8111-111111111111';
const headerYearId = '22222222-2222-4222-8222-222222222222';
const theme = createTheme(defaultSettings);
const linkedYearBoard = {
  id: 'board', name: 'Board', academicYearId: linkedYearId,
  educationMediums: [{
    id: 'medium', name: 'English',
    educationMediumStages: [{
      id: 'stage', standards: [{
        id: 'class', name: 'Class 6', divisions: [{ id: 'division', name: 'A' }],
      }],
    }],
  }],
};
const session = {
  accessToken: 'attendance-report-test-token',
  expires: '2027-01-01T00:00:00.000Z',
  profile: { sub: 'teacher', tenantid: 'school' },
};
const reports: Record<string, string>[] = [];

function renderReport(currentYearId = headerYearId) {
  const store = configureStore({
    reducer: {
      auth: () => ({ permissions: [{ name: 'Students.Attendance.Reports.Add', isGranted: true }] }),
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
    http.get('*/api/app/academic-year/:id', ({ params }) => HttpResponse.json({
      id: params.id, name: '2026–2027',
    })),
    http.get('*/api/app/user-scope/user-scope-hierarchy', () => HttpResponse.json({
      userId: 'teacher', isAdmin: false,
      accessibleHierarchy: [{ academicYearId: linkedYearId, hasFullBoardAccess: true }],
    })),
    http.get('*/api/app/education-board', () => HttpResponse.json({
      items: [linkedYearBoard],
    })),
    http.get('*/api/app/education-board/hierarchy', ({ request }) => HttpResponse.json({
      items: new URL(request.url).searchParams.get('academicYearId') === linkedYearId ? [linkedYearBoard] : [],
    })),
    http.get('*/api/students/attendance/register', ({ request }) => {
      reports.push(Object.fromEntries(new URL(request.url).searchParams));
      return HttpResponse.json({ rows: [], totalCount: 0 });
    }),
  );
});

afterEach(clearCachedAuthSession);

it('uses the digest year, placement, and full week in the report request', async () => {
  renderReport();
  await waitFor(() => expect(reports).toEqual([{
    academicYearId: linkedYearId, boardId: 'board', educationMediumId: 'medium',
    standardId: 'class', divisionId: 'division', startDate: '2026-11-23', endDate: '2026-11-29',
    belowTargetOnly: 'false', skipCount: '0', maxResultCount: '50',
  }]));
  expect(screen.getByText('Academic year 2026–2027')).toBeVisible();
  expect(screen.getByRole('checkbox', { name: 'Below school target only' })).not.toBeChecked();
});

it('preserves the all-assigned-class trend population instead of defaulting to the first board and medium', async () => {
  route.search = `year=${linkedYearId}&from=2026-11-23&to=2026-11-29&assignedOnly=1&belowTarget=1`;
  renderReport();
  await waitFor(() => expect(reports).toEqual([{
    academicYearId: linkedYearId, startDate: '2026-11-23', endDate: '2026-11-29',
    belowTargetOnly: 'true', assignedClassesOnly: 'true', skipCount: '0', maxResultCount: '50',
  }]));
  expect(screen.getByText('My assigned classes')).toBeVisible();
  expect(screen.getByRole('checkbox', { name: 'Below school target only' })).toBeChecked();
});

it.each([headerYearId, linkedYearId])(
  'opens a digest outside the default board-list page when the header year is %s',
  async (currentYearId) => {
    route.search += '&belowTarget=1';
    mswServer.use(
      http.get('*/api/app/education-board', () => HttpResponse.json({
        totalCount: 12,
        items: Array.from({ length: 10 }, (_, index) => ({
          id: `other-board-${index}`, name: 'Other board', academicYearId: headerYearId,
        })),
      }))
    );
    renderReport(currentYearId);
    await waitFor(() => expect(reports).toContainEqual(expect.objectContaining({
      academicYearId: linkedYearId, boardId: 'board', divisionId: 'division', belowTargetOnly: 'true',
    })));
  }
);

it.each([true, false])('toggles the below-target filter from %s and resets pagination', async (isFiltered) => {
  const scope = route.search;
  route.search = `${scope}&page=2${isFiltered ? '&belowTarget=1' : ''}`;
  renderReport();
  await waitFor(() => expect(reports).toEqual([
    expect.objectContaining({ belowTargetOnly: String(isFiltered), skipCount: '100' }),
  ]));
  const filter = screen.getByRole('checkbox', { name: 'Below school target only' });
  expect(filter).toHaveProperty('checked', isFiltered);
  fireEvent.click(filter);
  expect(route.push).toHaveBeenCalledWith(
    `/student/attendance/reports?${scope}${isFiltered ? '' : '&belowTarget=1'}`
  );
});

it('keeps an unavailable linked division from opening a broader report', async () => {
  route.search = route.search.replace('division=division', 'division=unavailable');
  renderReport(linkedYearId);
  expect(await screen.findByText('The class or division in this link is unavailable.')).toBeVisible();
  expect(reports).toEqual([]);
});

it('plans an AI report in the academic scope opened from the digest', async () => {
  const plans: unknown[] = [];
  mswServer.use(
    http.post('*/api/app/academic-report/ai/plan', async ({ request }) => {
      plans.push(await request.json());
      return HttpResponse.json({ status: 'NeedsClarification', clarificationQuestions: [] });
    }),
  );
  renderReport();
  await waitFor(() => expect(reports).toHaveLength(1));
  fireEvent.click(screen.getByRole('button', { name: 'Generate with AI' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'What report would you like?' }), {
    target: { value: 'Review weekly attendance by division' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Create report plan' }));
  await waitFor(() => expect(plans).toEqual([
    expect.objectContaining({
      academicYearId: linkedYearId, educationBoardId: 'board', educationMediumId: 'medium',
      module: 'Student Attendance',
    }),
  ]));
  expect(screen.getByText('Using: 2026–2027 / Board / English')).toBeVisible();
});

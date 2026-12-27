import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { it, vi, expect, beforeEach } from 'vitest';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import { render, screen, fireEvent } from '@testing-library/react';
import PoliciesPage from 'src/app/(auth-route)/hr/(Policies)/policies/page';
import PoliciesGroupLayout from 'src/app/(auth-route)/hr/(Policies)/layout';
import { hrLeavePolicyPermissions } from 'src/constants/hr-policy-permissions';

const query = vi.hoisted(() => vi.fn());
vi.mock('src/redux/hr/hr-setup-review-api', () => ({
  useGetHrSetupReviewQuery: query,
  useRecordHrSetupReviewMutation: () => [vi.fn(), { isLoading: false }],
}));
vi.mock('src/sections/error', () => ({ View403: () => <p>Access denied</p> }));
vi.mock('src/components/loading-screen', () => ({ SplashScreen: () => null }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const schoolReviewName = 'Review School Policies Check defaults and optionally record your review.';
const navigation = hrPermissions.policies;
const allGrants = [
  navigation.root,
  navigation.calendars,
  navigation.attendance,
  navigation.payroll,
  navigation.assignments,
  hrPermissions.policyActions.view,
  hrLeavePolicyPermissions.view,
];

function mount(
  grants = allGrants,
  academicYearId: string | null = 'school-year',
  academicYearReady = true
) {
  const store = configureStore({
    reducer: {
      auth: () => ({
        loading: false,
        permissionsInitialized: true,
        permissions: grants.map((name) => ({ name, isGranted: true })),
      }),
      globalState: () => ({
        academicYearReady,
        currentYear: academicYearId ? { id: academicYearId } : undefined,
      }),
    },
  });
  return render(
    <Provider store={store}>
      <PoliciesGroupLayout>
        <PoliciesPage />
      </PoliciesGroupLayout>
    </Provider>
  );
}

beforeEach(() => {
  query.mockReset();
  query.mockReturnValue({ isError: true, refetch: vi.fn() });
});

it('opens through the route group with calendar-first settings and links that survive review failure', () => {
  mount();
  expect(screen.getByRole('heading', { name: 'Policies & Rules' })).toBeVisible();
  const linkDestinations = () =>
    screen.getAllByRole('link').map((link) => link.getAttribute('href'));
  expect(linkDestinations()).toEqual([
    hrPaths.policies.calendars,
    hrPaths.policies.attendance,
    hrPaths.policies.payroll,
    hrPaths.policies.leavePolicies,
    hrPaths.policies.assignments,
  ]);
  expect(query).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: schoolReviewName }));
  expect(screen.getAllByText('Unavailable')).toHaveLength(4);
  fireEvent.click(screen.getByRole('button', { name: 'Work Calendars' }));
  expect(screen.getByText('Unable to load this review.')).toBeVisible();
  expect(linkDestinations()).toHaveLength(5);
  expect(screen.getByRole('heading', { name: 'Staff & Group Exceptions' })).toBeVisible();
});

it('allows a leave-only reader to open Leave and its own review', () => {
  mount([navigation.root, hrLeavePolicyPermissions.view]);
  expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
    hrPaths.policies.leavePolicies,
  ]);
  expect(screen.getByText(/Payroll rules count leave days/)).toBeVisible();
  expect(screen.queryByRole('button', { name: /^Staff Policy Check\b/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: schoolReviewName }));
  expect(query).toHaveBeenCalledExactlyOnceWith(
    { academicYearId: 'school-year', section: 'leave', newSample: undefined },
    { refetchOnMountOrArgChange: true }
  );
});

it('keeps assignments independently reachable without requiring any review evidence', () => {
  mount([navigation.root, navigation.assignments, hrPermissions.policyActions.view]);
  expect(
    screen.getByRole('link', {
      name: 'Staff & Group Exceptions Assign different policies to staff or groups for a set period.',
    })
  ).toHaveAttribute('href', hrPaths.policies.assignments);
  expect(
    screen.queryByRole('button', { name: /^Review School Policies\b/ })
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Staff Policy Check\b/ })).not.toBeInTheDocument();
  expect(query).not.toHaveBeenCalled();
});

it('keeps destinations visible without prompting while the academic year resolves', () => {
  mount(allGrants, null, false);
  expect(
    screen.getByRole('link', {
      name: 'Work Calendars Set working days, weekly days off, and holidays.',
    })
  ).toBeVisible();
  expect(screen.getByLabelText('Loading academic year')).toBeVisible();
  expect(screen.queryByText(/Select an academic year/)).not.toBeInTheDocument();
  expect(query).not.toHaveBeenCalled();
});

it('leaves authorized destinations available without a selected academic year', () => {
  mount(allGrants, null);
  expect(
    screen.getByRole('link', {
      name: 'Work Calendars Set working days, weekly days off, and holidays.',
    })
  ).toBeVisible();
  expect(screen.getByText(/Select an academic year/)).toBeVisible();
  expect(
    screen.queryByRole('button', { name: /^Review School Policies\b/ })
  ).not.toBeInTheDocument();
  expect(query).not.toHaveBeenCalled();
});

it('shows an access empty state for destination grants without the owning read action', () => {
  mount([navigation.root, navigation.calendars, navigation.leavePolicies, navigation.assignments]);
  expect(screen.getByText(/No policy settings are available/)).toBeVisible();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  expect(query).not.toHaveBeenCalled();
});

it('denies the direct overview page without the Policies and Rules group grant', () => {
  mount([navigation.calendars, hrPermissions.policyActions.view]);
  expect(screen.getByText('Access denied')).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Policies & Rules' })).not.toBeInTheDocument();
  expect(query).not.toHaveBeenCalled();
});

import { vi, it, expect } from 'vitest';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { render, screen, fireEvent } from '@testing-library/react';

import HrProfile from './index';

const location = vi.hoisted(() => ({ params: 'year=school', push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(location.params),
  useRouter: () => ({ push: location.push }),
}));
vi.mock('next/dynamic', () => ({ default: () => () => <span>Profile details</span> }));
vi.mock('react-redux', async (original) => ({
  ...(await original<typeof import('react-redux')>()),
  useSelector: (select: any) => select({ auth: { employee: { id: 'staff' } } }),
}));
vi.mock('src/components/custom-breadcrumbs', () => ({ CustomBreadcrumbs: () => null }));
vi.mock('../employee/employee-dashboard', () => ({ default: () => null }));
vi.mock('../employee/work-schedule', () => ({ default: () => null }));
vi.mock('../employee/use-employee-photo', async () => ({
  useEmployeePhoto: () => ({}),
  EmployeePhotoContext: (await import('react')).createContext({}),
}));

it('navigates personal profile sections and restores the selected tab from the URL', () => {
  const view = () => <ThemeProvider theme={createTheme({ cssVariables: true })}><HrProfile /></ThemeProvider>;
  const ui = render(view());
  fireEvent.click(screen.getByRole('tab', { name: 'Information' }));
  expect(location.push).toHaveBeenCalledWith('?year=school&tab=personalInformation');
  location.params = 'year=school&tab=personalInformation';
  ui.rerender(view());
  expect(screen.getByRole('tab', { name: 'Information' })).toHaveAttribute('aria-selected', 'true');
  location.params = 'year=school';
  ui.rerender(view());
  expect(screen.getByRole('tab', { name: 'Dashboard' })).toHaveAttribute('aria-selected', 'true');
});

import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import { render, screen } from '@testing-library/react';
import { it, vi, expect } from 'vitest';
import { hrPermissions } from 'src/constants/hr-menus';

import HrTable from './hr-table';
import { HrExportProvider } from './hr-export-access';
import { PayrollReviewSheetButtons } from '../payroll/run-payroll/payroll-review-sheet-buttons';

const auth = vi.hoisted(() => ({
  permissionsInitialized: true,
  permissions: [] as { name: string; isGranted: boolean }[],
}));

vi.mock('react-redux', () => ({
  useSelector: (select: (state: { auth: typeof auth }) => unknown) => select({ auth }),
}));
vi.mock('../hooks/use-hr-table-export', () => ({ useHrTableExport: () => vi.fn() }));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ showExport }: ICustomizableTableProps) => (
    <div>Staff list {showExport && <button type="button">Export</button>}</div>
  ),
}));

it('keeps rows visible and requires an initialized export grant for tables and payroll sheets', () => {
  const controls = (showExport = true) => (
    <HrExportProvider>
      <HrTable {...({ showExport } as ICustomizableTableProps)} />
      <PayrollReviewSheetButtons selection={{}} />
    </HrExportProvider>
  );
  auth.permissions = [{ name: hrPermissions.reportActions.view, isGranted: true }];
  const { rerender } = render(controls());
  expect(screen.getByText('Staff list')).toBeTruthy();
  expect(screen.queryAllByRole('button')).toHaveLength(0);
  auth.permissions = [{ name: hrPermissions.reportActions.export, isGranted: true }];
  rerender(controls());
  expect(screen.getAllByRole('button')).toHaveLength(3);
  rerender(controls(false));
  expect(screen.queryByText('Export')).toBeNull();
  auth.permissionsInitialized = false;
  rerender(controls());
  expect(screen.queryAllByRole('button')).toHaveLength(0);
});

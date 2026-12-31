import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AttendanceCorrection } from 'src/redux/student/attendance-management/types';

import { vi, it, expect } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import AttendanceCorrectionsDialog from './attendance-corrections-dialog';

const mocks = vi.hoisted(() => ({ decide: vi.fn(), query: vi.fn(), success: vi.fn() }));
vi.mock('src/redux/student/attendance-management/api', () => ({
  useGetAttendanceCorrectionsQuery: (input: unknown) => mocks.query(input),
  useDecideAttendanceCorrectionMutation: () => [mocks.decide, { isLoading: false }],
}));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { success: mocks.success } }));
vi.mock('src/components/customDialog', () => ({
  default: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div role="dialog" aria-label={title}>
      {children}
    </div>
  ),
  DialogScrollContent: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/adaptive-three-dots-actions', () => ({
  default: ({ actions }: { actions: { id: string; label: string; onClick: () => void }[] }) => (
    <>
      {actions.map((action) => (
        <button type="button" key={action.id} onClick={action.onClick}>
          {action.label}
        </button>
      ))}
    </>
  ),
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ data, columns }: { data: AttendanceCorrection[]; columns: IColumn[] }) => (
    <>
      {data.map((item) => (
        <div key={item.id}>
          {columns.map((column) => (
            <div key={column.id}>
              {column.render?.(null, item as never) ??
                item[column.id as keyof AttendanceCorrection]}
            </div>
          ))}
        </div>
      ))}
    </>
  ),
}));

it('shows independent review only for eligible corrections and sends the decision with a reason and revision', async () => {
  const scope = { academicYearId: 'year', divisionId: 'division' };
  const pending = {
    id: 'correction',
    studentId: 'student',
    studentName: 'Student A',
    date: '2026-12-24',
    reason: 'Correct absence',
    status: 'Pending',
    revision: 'revision',
    beforeStatus: 2,
    requestedStatus: 1,
    canReview: true,
  };
  mocks.query.mockReturnValue({
    currentData: {
      items: [pending, { ...pending, id: 'own', studentName: 'Student B', canReview: false }],
      totalCount: 2,
    },
  });
  mocks.decide.mockReturnValue({ unwrap: async () => undefined });
  render(<AttendanceCorrectionsDialog scope={scope} onClose={vi.fn()} />);
  expect(mocks.query).toHaveBeenCalledWith({
    ...scope,
    status: 'Pending',
    skipCount: 0,
    maxResultCount: 10,
  });
  expect(screen.getAllByRole('button', { name: 'Approve correction' })).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Approve correction' }));
  expect(screen.getByRole('button', { name: 'Approve correction' })).toBeDisabled();
  fireEvent.change(screen.getByRole('textbox', { name: 'Review reason' }), {
    target: { value: 'Verified attendance' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Approve correction' }));
  await waitFor(() =>
    expect(mocks.decide).toHaveBeenCalledWith({
      id: 'correction',
      action: 'approve',
      reason: 'Verified attendance',
      revision: 'revision',
    })
  );
  await waitFor(() => expect(mocks.success).toHaveBeenCalled());
});

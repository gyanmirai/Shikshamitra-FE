import { it, vi, expect } from 'vitest';
import { render, screen, fireEvent, renderHook } from '@testing-library/react';
import { AnnouncementStatus } from 'src/enums/communication_announcement_status_type';

import { useAnnouncementTable } from './useAnnouncementTable';

vi.mock('src/components/adaptive-three-dots-actions', () => ({
  default: ({ actions }: { actions: { id: string; label: string }[] }) => (
    <>
      {actions.map(({ id, label }) => (
        <button key={id} type="button">
          {label}
        </button>
      ))}
    </>
  ),
}));

const handlers = {
  onEdit: vi.fn(),
  onPublish: vi.fn(),
  onRemove: vi.fn(),
  onDelete: vi.fn(),
};

const draft = {
  id: 'announcement-draft',
  title: 'Staff meeting',
  status: AnnouncementStatus.Draft,
  canEdit: true,
  canManage: true,
};

it.each(['startDate', 'endDate'])('renders unset %s values as an em dash', (columnId) => {
  const { result } = renderHook(() =>
    useAnnouncementTable({ ...handlers, canEdit: true, canPublish: true, canDelete: true })
  );
  const column = result.current.getColumns().find(({ id }) => id === columnId);
  render(
    <>
      {column?.render?.('-', draft)}
      {column?.render?.(null, draft)}
      {column?.render?.('', draft)}
      {column?.render?.('2026-12-24T04:30:00Z', draft)}
    </>
  );

  expect(screen.getAllByText('—')).toHaveLength(3);
  expect(screen.getByText('24/12/2026 10:00 am')).toBeInTheDocument();
});

it('omits mutation actions for a view-only role', () => {
  const { result } = renderHook(() =>
    useAnnouncementTable({ ...handlers, canEdit: false, canPublish: false, canDelete: false })
  );
  expect(result.current.getColumns().some((column) => column.id === 'action')).toBe(false);
});

it('allows edit and publish when granted, while Delete requires its own grant', () => {
  const { result } = renderHook(() =>
    useAnnouncementTable({ ...handlers, canEdit: true, canPublish: true, canDelete: false })
  );
  const action = result.current.getColumns().find((column) => column.id === 'action');
  render(<>{action?.render?.(undefined, draft)}</>);
  expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Publish now' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
});

it('shows a shared announcement without mutation actions when its target extends outside the user scope', () => {
  const { result } = renderHook(() =>
    useAnnouncementTable({ ...handlers, canEdit: true, canPublish: true, canDelete: true })
  );
  const action = result.current.getColumns().find((column) => column.id === 'action');
  const { container } = render(<>{action?.render?.(undefined, { ...draft, canManage: false })}</>);
  expect(container).toBeEmptyDOMElement();
});

it('shows the delivery columns for Delivered and conditionally for Completed', () => {
  const { result, rerender } = renderHook(
    ({ status, pending }) =>
      useAnnouncementTable({
        ...handlers,
        canEdit: false,
        canPublish: false,
        canDelete: false,
        status,
        showCompletedSending: pending,
      }),
    { initialProps: { status: 'Delivered', pending: false } }
  );
  const ids = () => result.current.getColumns().map((column) => column.id);
  expect(ids()).toEqual(expect.arrayContaining(['sendingCount', 'sentCount', 'failedCount']));
  rerender({ status: 'Completed', pending: false });
  expect(ids()).not.toContain('sendingCount');
  expect(ids()).toEqual(expect.arrayContaining(['sentCount', 'failedCount']));
  rerender({ status: 'Completed', pending: true });
  expect(ids()).toContain('sendingCount');
  rerender({ status: 'Draft', pending: true });
  expect(ids()).not.toEqual(expect.arrayContaining(['sentCount', 'failedCount']));
});

it('opens the selected count and prevents an empty count action', () => {
  const onViewDelivery = vi.fn();
  const { result } = renderHook(() =>
    useAnnouncementTable({
      ...handlers,
      canEdit: false,
      canPublish: false,
      canDelete: false,
      status: 'Delivered',
      onViewDelivery,
    })
  );
  const sent = result.current.getColumns().find((column) => column.id === 'sentCount');
  const failed = result.current.getColumns().find((column) => column.id === 'failedCount');
  render(
    <>
      {sent?.render?.(2, draft)}
      {failed?.render?.(0, draft)}
    </>
  );
  fireEvent.click(screen.getByRole('button', { name: 'View 2 sent deliveries for Staff meeting' }));
  expect(onViewDelivery).toHaveBeenCalledWith(draft, 'Sent');
  expect(
    screen.getByRole('button', { name: 'View 0 failed deliveries for Staff meeting' })
  ).toBeDisabled();
});

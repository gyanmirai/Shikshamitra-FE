import { render, renderHook, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { AnnouncementStatus } from 'src/enums/communication_announcement_status_type';

import { useAnnouncementTable } from './useAnnouncementTable';

vi.mock('src/components/adaptive-three-dots-actions', () => ({
  default: ({ actions }: { actions: { id: string; label: string }[] }) => (
    <>{actions.map(({ id, label }) => <button key={id}>{label}</button>)}</>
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

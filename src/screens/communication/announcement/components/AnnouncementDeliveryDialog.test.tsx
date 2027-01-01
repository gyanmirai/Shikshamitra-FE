import type { ReactNode } from 'react';
import type { IColumn, IData } from 'src/components/customizabaleTable/types';
import type { ISchoolWiseAnnouncement } from '../type';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import AnnouncementDeliveryDialog from './AnnouncementDeliveryDialog';

const mocks = vi.hoisted(() => ({
  retry: vi.fn(),
  unwrap: vi.fn(),
  refetch: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock('src/redux/communication/announcement/schoolWiseAnnouncement', () => ({
  useGetAnnouncementDeliveriesQuery: ({ search }: { search?: string }) => ({
    currentData: {
      totalCount: search ? 0 : 2,
      retryableCount: 1,
      items: search ? [] : [
        { id: 'failed', recipientName: 'Recipient A', studentName: 'Example Student', channel: 'Email', canRetry: true },
        { id: 'uncertain', recipientName: 'Recipient B', channel: 'Email', canRetry: false },
      ],
    },
    isFetching: false,
    refetch: mocks.refetch,
  }),
  useRetryAnnouncementDeliveriesMutation: () => [mocks.retry, { isLoading: false }],
}));

vi.mock('src/components/customDialog', () => ({
  default: ({ title, children }: { title: string; children: ReactNode }) => (
    <div role="dialog" aria-label={title}>{children}</div>
  ),
}));

vi.mock('src/components/confirm-dialog', () => ({
  ConfirmDialog: ({ open, action }: { open: boolean; action: ReactNode }) =>
    open ? <div role="dialog" aria-label="Confirm retry">{action}</div> : null,
}));

vi.mock('src/components/customizabaleTable', () => ({
  default: ({
    data,
    columns,
    toolbarFilters,
    onServerSearch,
  }: {
    data: IData[];
    columns: IColumn[];
    toolbarFilters?: ReactNode;
    onServerSearch: (value: string) => void;
  }) => (
    <>
      <input aria-label="Search audience" onChange={(event) => onServerSearch(event.target.value)} />
      {toolbarFilters}
      <div>
        {data.map((row) => (
          <div key={row.id}>
            {columns.map((column) => (
              <span key={column.id}>
                {column.render?.(row[column.id], row) ?? row[column.id]}
              </span>
            ))}
          </div>
        ))}
      </div>
    </>
  ),
}));

vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: mocks.success, error: mocks.error, info: vi.fn() },
}));

const selection = {
  status: 'Failed' as const,
  announcement: { id: 'announcement', title: 'Notice', canManage: true, failedCount: 2 } as ISchoolWiseAnnouncement,
};
const props = { selection, academicYearId: 'year', canPublish: true, onClose: vi.fn() };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.unwrap.mockResolvedValue(1);
  mocks.retry.mockReturnValue({ unwrap: mocks.unwrap });
});

it('retries an eligible individual delivery and disables uncertain delivery retries', async () => {
  render(<AnnouncementDeliveryDialog {...props} />);
  expect(screen.getByText('Example Student')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Retry delivery to Recipient B via Email' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Retry delivery to Recipient A via Email' }));
  await waitFor(() => expect(mocks.retry).toHaveBeenCalledWith({
    id: 'announcement', academicYearId: 'year', attemptId: 'failed',
  }));
});

it('confirms retry all and does not limit the request to a selected delivery', async () => {
  render(<AnnouncementDeliveryDialog {...props} />);
  fireEvent.change(screen.getByRole('textbox', { name: 'Search audience' }), {
    target: { value: 'No matching recipient' },
  });
  expect(screen.queryByRole('button', { name: 'Retry delivery to Recipient A via Email' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Retry all' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Retry all' }));
  expect(mocks.retry).not.toHaveBeenCalled();
  const confirmation = screen.getByRole('dialog', { name: 'Confirm retry' });
  fireEvent.click(confirmation.querySelector('button')!);
  await waitFor(() => expect(mocks.retry).toHaveBeenCalledWith({
    id: 'announcement', academicYearId: 'year', attemptId: undefined,
  }));
});

it('hides retry actions without send permission and in other delivery statuses', () => {
  const { rerender } = render(<AnnouncementDeliveryDialog {...props} canPublish={false} />);
  expect(screen.queryByRole('button', { name: /retry/i })).not.toBeInTheDocument();
  rerender(<AnnouncementDeliveryDialog {...props} selection={{ ...selection, status: 'Sent' }} />);
  expect(screen.queryByRole('button', { name: /retry/i })).not.toBeInTheDocument();
});

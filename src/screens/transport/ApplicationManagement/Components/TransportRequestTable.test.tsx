import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import { screen, render, fireEvent } from '@testing-library/react';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { TransportStatus } from 'src/enums/trasnport-status';
import { useGetTransportApplicationsQuery } from 'src/redux/transport/vehicle-management/member-manage-api';

import TransportRequestTable from './TransportRequestTable';

const replace = vi.fn();
let url = '';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(url),
}));
vi.mock('src/redux/transport/vehicle-management/member-manage-api', () => ({
  useGetTransportApplicationsQuery: vi.fn(),
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({
    filters,
    onClearCriteria,
    exportLabel = 'Export',
    exportScope,
  }: ICustomizableTableProps) => (
    <>
      <button type="button" data-export-scope={exportScope}>
        {exportLabel}
      </button>
      {filters?.map((filter) => (
        <span key={filter.column}>{filter.displayValue}</span>
      ))}
      <button type="button" onClick={onClearCriteria}>
        Clear filters
      </button>
    </>
  ),
}));

function renderRequests() {
  return render(
    <TransportRequestTable
      academicYearId="year-1"
      onView={vi.fn()}
      onReview={vi.fn()}
      onCancel={vi.fn()}
      onChangeStop={vi.fn()}
    />
  );
}

describe('Transport request dashboard links', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useGetTransportApplicationsQuery).mockReturnValue({
      currentData: { data: [], totalCount: 0 },
      refetch: vi.fn(),
    } as ReturnType<typeof useGetTransportApplicationsQuery>);
  });

  it('selects Pending (zero enum value) directly from the URL and clears it from the URL', () => {
    url = 'status=Pending';
    renderRequests();
    expect(useGetTransportApplicationsQuery).toHaveBeenCalledWith(
      expect.objectContaining({ status: TransportStatus.Pending, pageNumber: 1 }),
      { skip: false }
    );
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export' })).toHaveAttribute(
      'data-export-scope',
      'loaded'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(replace).toHaveBeenCalledWith('/transport/application-management', { scroll: false });
  });

  it('ignores unknown status values in links', () => {
    url = 'status=unknown';
    renderRequests();
    expect(useGetTransportApplicationsQuery).toHaveBeenCalledWith(
      expect.objectContaining({ status: undefined }),
      { skip: false }
    );
  });
});

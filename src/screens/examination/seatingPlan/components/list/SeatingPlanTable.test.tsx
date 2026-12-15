import type { ReactNode } from 'react';

import { vi, it, expect, describe } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import SeatingPlanTable from './SeatingPlanTable';

vi.mock('src/hooks/use-responsive', () => ({
  useResponsive: () => false,
}));

vi.mock('src/components/customizabaleTable', () => ({
  default: ({
    noDataText,
    emptyAction,
    errorContent,
  }: {
    noDataText: ReactNode;
    emptyAction?: ReactNode;
    errorContent?: ReactNode;
  }) =>
    errorContent ?? (
      <div>
        {noDataText}
        {emptyAction}
      </div>
    ),
}));

vi.mock('src/components/iconify', () => ({
  Iconify: () => <span aria-hidden="true" />,
}));

describe('SeatingPlanTable empty state', () => {
  it('matches the examination table empty-state hierarchy', () => {
    render(
      <SeatingPlanTable
        rows={[]}
        canAdd
        isFiltered={false}
        onRetry={vi.fn()}
        onClearFilter={vi.fn()}
        onRowClick={vi.fn()}
        onPrimaryAction={vi.fn()}
      />
    );

    expect(screen.getByText('No exams are ready for seating')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open examination schedule' })).toBeInTheDocument();
  });

  it('offers retry when loading seating plans fails', () => {
    const retry = vi.fn();
    render(
      <SeatingPlanTable
        rows={[]}
        canAdd
        isFiltered={false}
        isError
        onRetry={retry}
        onClearFilter={vi.fn()}
        onRowClick={vi.fn()}
        onPrimaryAction={vi.fn()}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Could not load seating plans.');
    expect(screen.queryByText('No exams are ready for seating')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledOnce();
  });
});

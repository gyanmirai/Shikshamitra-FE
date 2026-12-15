import type { ReactElement } from 'react';

import { Children, isValidElement } from 'react';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';

import ViewFeeDetails from './ViewFeeDetails';

const mocks = vi.hoisted(() => ({
  query: {} as any,
  refetch: vi.fn(),
  queryOptions: {} as any,
}));

vi.mock('react-redux', () => ({
  useSelector: () => ({ currentYear: { id: 'year-1' } }),
}));
vi.mock('src/redux/feeCollection/feeCollection', () => ({
  useGetStudentFeeDetailsQuery: vi.fn(),
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: (options: any) => {
    mocks.queryOptions = options;
    return { ...mocks.query, refetch: mocks.refetch };
  },
}));
vi.mock('src/components/scrollbar', () => ({ Scrollbar: ({ children }: any) => children }));
vi.mock('src/components/custom-tooltip/info-tooltip-icon', () => ({ InfoTooltipIcon: () => null }));
vi.mock('src/components/custom-tabs', () => ({
  CustomTabs: ({
    children,
    onChange,
    value,
  }: {
    children: ReactElement[];
    onChange: (event: React.MouseEvent, value: string) => void;
    value: string;
  }) => (
    <div role="tablist">
      {Children.map(children, (child) => {
        if (!isValidElement<{ value: string; label: string; id: string }>(child)) return null;
        return (
          <button
            type="button"
            role="tab"
            id={child.props.id}
            aria-selected={value === child.props.value}
            onClick={(event) => onChange(event, child.props.value)}
          >
            {child.props.label}
          </button>
        );
      })}
    </div>
  ),
}));
vi.mock('./ViewDetailsComponent/StudentFeesSummaryView', () => ({
  StudentFeesSummaryView: () => <div>Student Information</div>,
}));
vi.mock('./ViewDetailsComponent/FeeTermsViewDetails', () => ({
  FeeTermsTable: ({ section }: { section: string }) => (
    <div>{section === 'feeHeads' ? 'Fee heads table' : 'Charges table'}</div>
  ),
}));
vi.mock('./ViewDetailsComponent/PaymentHistory', () => ({
  default: () => <div>Payment History</div>,
}));
vi.mock('./ViewDetailsComponent/FeeOverviewDetails', () => ({
  default: () => <div>Fee Overview</div>,
}));
vi.mock('./ViewDetailsComponent/concessionDetails', () => ({
  default: () => <div>Applied concessions</div>,
}));

const student = { studentId: 'student-1' } as any;
const dialog = {} as any;

describe('fee details request state', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.query = {};
  });

  it('shows a recoverable error without fabricated student or monetary details', () => {
    mocks.query = { isError: true, isFetching: false };

    render(<ViewFeeDetails student={student} collectFeesDialog={dialog} viewDialog={dialog} />);

    expect(
      screen.getByText('Fee details could not be loaded. Please try again.')
    ).toBeInTheDocument();
    expect(screen.queryByText('Student Information')).not.toBeInTheDocument();
    expect(screen.queryByText('Fee Overview')).not.toBeInTheDocument();
    expect(mocks.queryOptions.popupConfig.error).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mocks.refetch).toHaveBeenCalledOnce();
  });

  it('renders financial details after the request succeeds', () => {
    mocks.query = {
      currentData: { student: { name: 'Avni Raj Baku' }, feeOverview: { totalFee: 106000 } },
    };

    render(<ViewFeeDetails student={student} collectFeesDialog={dialog} viewDialog={dialog} />);

    expect(screen.getByText('Student Information')).toBeInTheDocument();
    expect(screen.getByText('Fee Overview')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  });

  it('does not show another student or year while the current details are loading', () => {
    mocks.query = {
      data: { student: { name: 'Previous student' }, feeOverview: { totalFee: 1000 } },
      isFetching: true,
    };

    render(<ViewFeeDetails student={student} collectFeesDialog={dialog} viewDialog={dialog} />);

    expect(screen.getByRole('status', { name: 'Loading fee details' })).toBeInTheDocument();
    expect(screen.queryByText('Student Information')).not.toBeInTheDocument();
  });

  it('keeps the profile and fee overview together above history and shows applied credits in Adjustments', () => {
    const details = {
      student: { name: 'Avni Raj Baku' },
      feeOverview: { adjustmentCreditAmount: 250 },
      feeHeads: [],
      concessions: [{ amount: 400 }],
      charges: [{ name: 'Late fee' }],
    };
    mocks.query = { currentData: details };

    const { rerender } = render(
      <ViewFeeDetails student={student} collectFeesDialog={dialog} viewDialog={dialog} />
    );

    const paymentHistory = screen.getByText('Payment History');
    const overview = screen.getByText('Fee Overview');
    const summary = screen.getByRole('region', { name: 'Student and fee summary' });
    const tablist = screen.getByRole('tablist');
    expect(within(summary).getByText('Student Information')).toBeVisible();
    expect(within(summary).getByText('Fee Overview')).toBe(overview);
    expect(summary.compareDocumentPosition(paymentHistory)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(paymentHistory.compareDocumentPosition(tablist)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Fee Breakdown',
      'Concessions',
      'Additional Charges',
      'Adjustments',
    ]);

    fireEvent.click(screen.getByRole('tab', { name: 'Adjustments' }));
    expect(screen.getByRole('tabpanel', { name: 'Adjustments' })).toHaveTextContent('₹ 250');
    expect(paymentHistory).toBeVisible();
    expect(overview).toBeVisible();

    mocks.query.currentData = { ...details, feeOverview: {}, concessions: [], charges: [] };
    rerender(<ViewFeeDetails student={student} collectFeesDialog={dialog} viewDialog={dialog} />);

    expect(screen.getAllByRole('tab')).toHaveLength(1);
    expect(screen.getByRole('tab', { name: 'Fee Breakdown' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByRole('tabpanel', { name: 'Fee Breakdown' })).toBeVisible();
  });
});

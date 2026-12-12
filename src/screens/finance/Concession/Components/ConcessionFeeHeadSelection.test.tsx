import { it, vi, expect, describe } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';

import ConcessionRequestWorkspace from './ConcessionRequestWorkspace';
import { concessionInstallmentLabel } from './concessionInstallmentLabel';
import { context, preview } from '../../../../../e2e/fixtures/concession-request-ui/data';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

describe('fee-head installment selection', () => {
  function Workspace({ loading = false, empty = false, unavailable = false, noSelection = false }) {
    return (
      <ConcessionRequestWorkspace
        policyFields={<span>Policy fields</span>}
        feeHeads={
          empty
            ? []
            : [
                { feeHeadId: 'tuition', feeHeadName: 'School tuition', amount: 5000 },
                { feeHeadId: 'school', feeHeadName: 'General school fees', amount: 1000 },
              ]
        }
        installments={context.eligibleDueFees}
        policyFixed
        selectedIds={noSelection || empty ? [] : ['tuition']}
        onToggle={vi.fn()}
        preview={unavailable ? null : preview}
        loading={loading}
        documents={<span>Upload supporting evidence</span>}
        feeSelectionMessage={empty ? <span>No eligible fees</span> : undefined}
      />
    );
  }

  it('inspects a fee without changing selected fees or the server request totals', () => {
    render(<Workspace />);
    const selectedFee = screen.getByRole('button', { name: 'School tuition' });
    expect(selectedFee).toHaveAccessibleDescription('Included');
    expect(selectedFee).toHaveAttribute('aria-expanded', 'true');
    const summary = screen.getByRole('complementary', {
      name: 'Concession impact and supporting documents',
    });
    expect(within(summary).getByText(/4,600/)).toBeVisible();
    const inspect = screen.getByRole('button', { name: 'General school fees' });
    fireEvent.click(inspect);
    expect(inspect).toHaveAttribute('aria-expanded', 'true');
    const details = within(inspect.closest('li')!).getByRole('region', {
      name: 'General school fees',
    });
    expect(inspect.closest('li')).toContainElement(details);
    expect(details.id).toBe(inspect.getAttribute('aria-controls'));
    expect(inspect).not.toHaveAccessibleDescription('Included');
    expect(selectedFee).toHaveAccessibleDescription('Included');
    expect(within(summary).getByText(/4,600/)).toBeVisible();
    expect(within(details).queryByRole('button', { name: 'Include fee' })).not.toBeInTheDocument();
  });

  it('collapses the inline breakdown without changing fee selection', () => {
    render(<Workspace />);
    const breakdown = screen.getByRole('button', { name: 'School tuition' });
    fireEvent.click(breakdown);
    expect(breakdown).toHaveAttribute('aria-expanded', 'false');
    expect(breakdown).toHaveAccessibleDescription('Included');
    fireEvent.click(breakdown);
    expect(screen.getByRole('region', { name: 'School tuition' })).toBeVisible();
    expect(breakdown).toHaveAccessibleDescription('Included');
  });

  it('starts unselected fees collapsed and opens their breakdown only when inspected', () => {
    render(<Workspace noSelection />);
    const fees = within(screen.getByRole('list', { name: 'Eligible fee heads' }));
    fees.getAllByRole('button').forEach((button) => {
      expect(button).toHaveAttribute('aria-expanded', 'false');
    });
    const fee = fees.getByRole('button', { name: 'General school fees' });
    fireEvent.click(fee);
    expect(fees.getByRole('region', { name: 'General school fees' })).toBeVisible();
    expect(fee).not.toHaveAccessibleDescription('Included');
    expect(fees.queryByRole('button', { name: 'Include fee' })).not.toBeInTheDocument();
  });

  it('shows included fees and supporting evidence alongside the read-only breakdown', () => {
    render(<Workspace />);
    expect(screen.queryByRole('button', { name: 'Remove fee' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'School tuition' })).toHaveAccessibleDescription(
      'Included'
    );
    expect(screen.getByText('1 included fee')).toBeVisible();
    expect(screen.queryByText('Required', { exact: true })).not.toBeInTheDocument();
    expect(screen.getByText('Upload supporting evidence')).toBeVisible();
  });

  it('keeps the panel present while calculating and does not invent preview totals', () => {
    render(<Workspace loading unavailable />);
    expect(screen.getByRole('heading', { name: 'Fee Summary' })).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Calculating fee impact…');
    expect(screen.queryByText(/4,600/)).not.toBeInTheDocument();
  });

  it('shows the empty fee state with the request summary still available', () => {
    render(<Workspace empty unavailable />);
    expect(screen.getByText('No eligible fees')).toBeVisible();
    expect(screen.queryByRole('list', { name: 'Eligible fee heads' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Fee Summary' })).toBeVisible();
    expect(screen.queryByText('Select a fee to see its impact here.')).not.toBeInTheDocument();
  });
  it.each([
    ['Jun 2026', 2026, 'Jun 2026'],
    ['Jun', 2026, 'Jun 2026'],
    ['Half-Yearly 1', 2026, 'Half-Yearly 1 2026'],
    ['Jun 2026 2026', 2026, 'Jun 2026'],
  ])('formats %s with a single year', (label, year, expected) => {
    expect(concessionInstallmentLabel(label, Number(year))).toBe(expected);
  });
});

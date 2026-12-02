import { useState } from 'react';
import { it, vi, expect, describe } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';

import ConcessionRequestWorkspace from './ConcessionRequestWorkspace';
import { concessionInstallmentLabel } from './concessionInstallmentLabel';
import { context, preview } from '../../../../../e2e/fixtures/concession-request-ui/data';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

describe('fee-head installment selection', () => {
  function Workspace({ loading = false, empty = false, unavailable = false, noSelection = false }) {
    const [selectedIds, setSelectedIds] = useState(noSelection ? [] : ['tuition']);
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
        selectedIds={selectedIds}
        onToggle={(id) =>
          setSelectedIds((ids) =>
            ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]
          )
        }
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
    expect(within(details).getByRole('button', { name: 'Include fee' })).toBeVisible();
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
    fireEvent.click(fees.getByRole('button', { name: 'Include fee' }));
    expect(fee).toHaveAccessibleDescription('Included');
  });

  it('updates selection independently and names the document blocking submission', () => {
    render(<Workspace />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove fee' }));
    expect(screen.getByRole('button', { name: 'School tuition' })).not.toHaveAccessibleDescription(
      'Included'
    );
    expect(screen.getByText('0 selected fees')).toBeVisible();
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

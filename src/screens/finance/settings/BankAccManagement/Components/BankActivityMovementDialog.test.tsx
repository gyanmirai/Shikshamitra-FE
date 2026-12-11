import type { BankActivityDetail } from 'src/redux/finance/BankAccountManage/bankAccountActivityApi';

import { it, vi, expect } from 'vitest';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';
import { renderWithProviders } from 'src/test/test-utils';

import BankActivityMovementDialog from './BankActivityMovementDialog';

const fixtures = vi.hoisted(() => ({ detail: undefined as BankActivityDetail | undefined }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/redux/finance/BankAccountManage/bankAccountActivityApi', () => ({
  useGetBankAccountActivityDetailQuery: () => ({ currentData: fixtures.detail }),
}));
vi.mock('src/redux/finance/cashManagementApi', () => ({
  useDownloadCashSupportingDocumentMutation: () => [vi.fn(), { isLoading: false }],
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ tableTitle }: { tableTitle: string }) => <div>{tableTitle}</div>,
}));

const movement: BankActivityDetail = {
  key: 'movement',
  source: 'income',
  sourceId: 'source',
  reference: 'MOV-1',
  counterparty: 'Payer',
  categoryName: 'Income',
  paymentMethod: 1,
  occurredAt: '2026-12-04T06:51:00Z',
  incoming: 6900,
  outgoing: 0,
  pendingAmount: 0,
  recognitionStatus: 0,
  bankConfirmationStatus: 1,
  canOpenSource: true,
  allocations: [{ category: 'Income', amount: 6900 }],
  credits: [{ date: '2026-12-04T06:51:00Z', reference: 'CREDIT-1', amount: 6900 }],
  canDownloadEvidence: false,
};

it.each([
  { source: 'cash-deposit', section: 'Receipts in This Deposit', excluded: 'Category Allocations' },
  { source: 'income', section: 'Category Allocations', excluded: 'Receipts in This Deposit' },
] as const)(
  'toggles every movement section independently for $source',
  async ({ source, section, excluded }) => {
    const detail: BankActivityDetail = {
      ...movement,
      source,
      depositReceipts:
        source === 'cash-deposit'
          ? [{ reference: 'REC-1', payer: 'Payer', amount: 6900 }]
          : undefined,
    };
    fixtures.detail = detail;
    renderWithProviders(
      <BankActivityMovementDialog
        row={detail}
        bankAccountId="bank"
        academicYearId="year"
        onClose={vi.fn()}
      />
    );
    const dialog = within(screen.getByRole('dialog', { name: 'Movement Details' }));
    const sections = ['Movement Evidence', section, 'Bank Credit Events'];
    expect(dialog.queryByRole('heading', { name: excluded })).not.toBeInTheDocument();

    for (const title of sections) {
      const toggle = dialog.getByRole('button', { name: `Collapse ${title}` });
      const panel = document.getElementById(toggle.getAttribute('aria-controls')!);
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(panel).toBeVisible();

      fireEvent.click(toggle);
      expect(dialog.getByRole('button', { name: `Expand ${title}` })).toBe(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await waitFor(() => expect(panel).not.toBeVisible());
      for (const other of sections.filter((name) => name !== title)) {
        expect(dialog.getByRole('button', { name: `Collapse ${other}` })).toHaveAttribute(
          'aria-expanded',
          'true'
        );
      }

      fireEvent.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(panel).toBeVisible();
    }
  }
);

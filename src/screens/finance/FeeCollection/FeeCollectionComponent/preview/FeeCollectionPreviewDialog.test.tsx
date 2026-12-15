import dayjs from 'dayjs';
import { it, vi, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings';

import FeeCollectionPreviewDialog from './FeeCollectionPreviewDialog';

vi.mock('src/components/customDialog', () => ({
  default: ({ open, children }: any) => (open ? <div role="dialog">{children}</div> : null),
  DialogScrollContent: ({ children }: any) => children,
}));
vi.mock('src/components/scrollbar', () => ({ Scrollbar: ({ children }: any) => children }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

it('shows bank transfer evidence and records a provisional receipt from the same review', () => {
  const onConfirm = vi.fn();
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <FeeCollectionPreviewDialog
        {...({
          open: true,
          onClose: vi.fn(),
          onConfirm,
          student: null,
          chargesData: [],
          feeHeadMap: { tuition: 'Tuition' },
          bankAccounts: [{ id: 'school-bank-id', name: 'SBI • 9384' }],
          formValues: {
            selectedItems: [{ feeHeadId: 'tuition', period: '2026-10', dueAmount: 250 }],
            charges: [],
            remarks: '',
            payment: {
              paymentMethod: 'Bank Transfer (NEFT/RTGS/IMPS)',
              amount: '250',
              details: {
                transactionId: 'N2026BANKQA001',
                transferDate: dayjs('2026-10-20'),
                accountHolderName: 'Bank Transfer QA Holder',
                bankAccount: 'school-bank-id',
              },
            },
          },
        } as any)}
      />
    </ThemeProvider>
  );
  expect(screen.getByText('Reference Details')).toBeVisible();
  expect(screen.getByText('Bank Transfer (NEFT/RTGS/IMPS)')).toBeVisible();
  expect(screen.getByText('N2026BANKQA001')).toBeVisible();
  expect(screen.getByText('20/10/2026')).toBeVisible();
  expect(screen.getByText('Bank Transfer QA Holder')).toBeVisible();
  expect(screen.getByText('SBI • 9384')).toBeVisible();
  expect(screen.queryByText('school-bank-id')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  expect(screen.queryByText(/Finance will verify this payment/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Record & issue provisional receipt' }));
  expect(onConfirm).toHaveBeenCalledOnce();
});

it.each(['Cash', 'UPI'])('shows the selected installment and charge separately for %s', (paymentMethod) => {
  const onConfirm = vi.fn();
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <FeeCollectionPreviewDialog
        {...({
          open: true,
          onClose: vi.fn(),
          onConfirm,
          student: { name: 'Example Student', grNumber: 'GR-000001' },
          chargesData: [{ chargeId: 'annual-day', chargeName: 'Annual Day Participation', amount: 500, sourceType: 'Charge' }],
          feeHeadMap: { tuition: 'Tuition' },
          formValues: {
            selectedItems: [{ dueFeeId: 'april-september', feeHeadId: 'tuition', period: '2026-09', installmentLabel: 'Apr 2026 – Sep 2026', dueAmount: 4000 }],
            charges: ['annual-day'],
            payment: { paymentMethod, amount: '4500', details: {} },
          },
        } as any)}
      />
    </ThemeProvider>
  );
  expect(screen.getByText('GR No. GR-000001')).toBeVisible();
  expect(screen.getByRole('row', { name: /Tuition.*Apr 2026 – Sep 2026.*4,000.*4,000/ })).toBeVisible();
  expect(screen.getByRole('row', { name: /Annual Day Participation.*Additional charge.*500.*500/ })).toBeVisible();
});

it('blocks confirmation when the reviewed amount exceeds the selected allocations', () => {
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <FeeCollectionPreviewDialog
        {...({
          open: true,
          onClose: vi.fn(),
          onConfirm: vi.fn(),
          student: null,
          chargesData: [],
          feeHeadMap: { tuition: 'Tuition' },
          formValues: {
            selectedItems: [{ feeHeadId: 'tuition', period: '2026-09', dueAmount: 4000 }],
            charges: [],
            payment: { paymentMethod: 'Cash', amount: '4500', details: {} },
          },
        } as any)}
      />
    </ThemeProvider>
  );
  expect(screen.getByText(/500 unallocated/)).toBeVisible();
  expect(screen.getByRole('button', { name: /Collect.*4,500/ })).toBeDisabled();
});

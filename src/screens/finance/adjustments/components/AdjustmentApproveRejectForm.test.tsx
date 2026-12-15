import type { ReactNode } from 'react';

import { it, vi, expect } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { render, screen, within } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import confirmPopup from 'src/redux/confirmPopup/confirmPopupSlice';
import { defaultSettings } from 'src/components/settings/config-settings';

import { AdjustmentStatusEnum } from '../enums/adjustment.enum';
import { mapAdjustmentApplicationItem } from '../utils/mapAdjustmentApplication';
import AdjustmentApproveRejectForm from './AdjustmentApproveRejectForm';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/scrollbar', () => ({
  Scrollbar: ({ children }: { children: ReactNode }) => children,
}));

it('shows student identifiers from the adjustment worklist alongside the required reason', () => {
  const adjustment = mapAdjustmentApplicationItem({
    id: 'request',
    studentId: 'student',
    studentName: 'Sample Student',
    grNumber: '10260',
    rollNo: '07',
    standardName: 'Class 8',
    divisionName: 'A',
    adjustmentType: 0,
    adjustmentTypeName: 'Fee adjustment',
    requestedAmount: 500,
    appliedAmount: 0,
    remainingAmount: 500,
    status: AdjustmentStatusEnum.Pending,
    statusName: 'Pending',
    createdAt: '2026-12-02T00:00:00Z',
  });
  const store = configureStore({ reducer: { confirmPopup } });

  render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <AdjustmentApproveRejectForm mode="Reject" adjustment={adjustment} onClose={vi.fn()} />
      </ThemeProvider>
    </Provider>
  );

  const dialog = within(screen.getByRole('dialog', { name: 'Reject Adjustment Request' }));
  expect(dialog.getByText('Student Details')).toBeVisible();
  expect(dialog.getByText('Sample Student')).toBeVisible();
  expect(dialog.getByText('10260')).toBeVisible();
  expect(dialog.getByText('07')).toBeVisible();
  expect(dialog.getByText('Class 8 / A')).toBeVisible();
  expect(dialog.getByRole('textbox', { name: /reason/i })).toBeRequired();
});

import { describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { fireEvent, render, screen, within } from '@testing-library/react';

import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';

import {
  FinanceInsights,
  FinanceInsightsHeaderSlot,
  FinanceInsightsProvider,
} from './FinanceInsights';

vi.mock('src/components/iconify', () => ({
  Iconify: () => <span aria-hidden="true" />,
}));

describe('Finance Insights', () => {
  it('opens from the header and replaces the old values when a new scope needs filters', () => {
    const workspace = (guidance?: string) => (
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <FinanceInsightsProvider>
          <header>
            <FinanceInsightsHeaderSlot />
          </header>
          <main>
            <FinanceInsights
              inHeader
              title="Collection Insights"
              description="Amounts for the current page."
              showDescriptionInBody={false}
              counts={[['Matching students', 42]]}
              amounts={[['Fees collected', 1000]]}
              guidance={guidance}
            />
          </main>
        </FinanceInsightsProvider>
      </ThemeProvider>
    );
    const { rerender } = render(workspace());
    fireEvent.click(
      within(screen.getByRole('banner')).getByRole('button', { name: 'View full insights' })
    );
    const dialog = screen.getByRole('dialog', { name: 'Collection Insights' });
    expect(within(dialog).getByText('42')).toBeVisible();
    expect(within(dialog).getByText(/₹\s*1,000/)).toBeVisible();
    expect(within(dialog).queryByText('Amounts for the current page.')).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'About Collection Insights' })).toBeVisible();

    rerender(workspace('Select a board and medium.'));
    expect(within(dialog).getByText('Select a board and medium.')).toBeVisible();
    expect(within(dialog).queryByText('Matching students')).not.toBeInTheDocument();
    expect(within(dialog).queryByText('Fees collected')).not.toBeInTheDocument();
  });
});

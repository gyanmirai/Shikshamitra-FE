import { it, vi, expect, describe } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createTheme, ThemeProvider } from '@mui/material/styles';

import { DashboardCard } from './dashboard-card';

vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));
const theme = createTheme();

describe('shared dashboard card compatibility', () => {
  it('retains the existing default value heading and navigation', () => {
    render(
      <ThemeProvider theme={theme}>
        <DashboardCard
          title="Existing metric"
          value={42}
          icon="solar:calendar-outline"
          href="/existing"
          description="Existing description"
        />
      </ThemeProvider>
    );
    expect(screen.getByRole('heading', { name: '42', level: 6 })).toBeVisible();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/existing');
    expect(screen.getByText('Existing description')).toBeVisible();
  });

  it('orders the compact label before its value and accepts value typography props', () => {
    render(
      <ThemeProvider theme={theme}>
        <DashboardCard
          density="compact"
          title="Leave balance"
          value={20}
          icon="solar:calendar-outline"
          valueTypographyProps={{ component: 'p', 'aria-label': 'Available leave days' }}
        />
      </ThemeProvider>
    );
    const label = screen.getByText('Leave balance');
    const value = screen.getByLabelText('Available leave days');
    expect(value.tagName).toBe('P');
    expect(value).toHaveTextContent('20');
    expect(label.compareDocumentPosition(value)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('keeps linked card help independently focusable', () => {
    render(
      <ThemeProvider theme={theme}>
        <DashboardCard
          density="overview"
          title="Outstanding fees"
          value={20}
          icon="mdi:receipt-text-outline"
          href="/finance/fee-collection"
          titleInfo="Current unpaid fees"
        />
      </ThemeProvider>
    );
    const help = screen.getByRole('button', { name: 'Outstanding fees information' });
    expect(help).toBeVisible();
    expect(screen.getByRole('link')).not.toContainElement(help);
  });

  it('hides detail icons on request while preserving the card link and primary icon', () => {
    const { container } = render(
      <ThemeProvider theme={theme}>
        <DashboardCard
          density="overview"
          title="Outstanding fees"
          value={20}
          icon="mdi:receipt-text-outline"
          href="/finance/fee-collection"
          titleInfo="Current unpaid fees"
          showDetailIcons={false}
        />
      </ThemeProvider>
    );
    expect(screen.getByRole('link')).toHaveAttribute('href', '/finance/fee-collection');
    expect(
      screen.queryByRole('button', { name: 'Outstanding fees information' })
    ).not.toBeInTheDocument();
    expect(container.querySelector('[data-icon="mdi:arrow-right"]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-icon="mdi:receipt-text-outline"]')).toBeInTheDocument();
  });
});

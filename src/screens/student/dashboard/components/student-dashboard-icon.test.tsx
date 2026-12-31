import { it, vi, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { FormSectionCard } from 'src/components/form-section-card';

import { StudentDashboardIcon, studentDashboardIconSx } from './student-dashboard-icon';

vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span data-testid={icon} />,
}));

it('renders transparent semantic icons for metrics and section headers without affecting other section cards', () => {
  const theme = createTheme({ palette: { background: { neutral: '#eeeeee' } } });
  render(
    <ThemeProvider theme={theme}>
      <StudentDashboardIcon icon="mdi:message-question-outline" />
      <FormSectionCard
        title="Needs attention"
        icon="mdi:alert-circle-outline"
        iconSx={studentDashboardIconSx('mdi:alert-circle-outline')}
      />
      <FormSectionCard title="Existing section" icon="mdi:clipboard-text-outline" />
    </ThemeProvider>
  );

  const metric = screen.getByTestId('mdi:message-question-outline').parentElement!;
  const dashboardHeader = screen.getByTestId('mdi:alert-circle-outline').parentElement!;
  const existingHeader = screen.getByTestId('mdi:clipboard-text-outline').parentElement!;
  expect(metric).toHaveStyle({ backgroundColor: 'transparent', color: theme.palette.info.dark });
  expect(dashboardHeader).toHaveStyle({
    backgroundColor: 'transparent',
    color: theme.palette.warning.dark,
  });
  expect(existingHeader).toHaveStyle({ backgroundColor: theme.palette.background.neutral });
});

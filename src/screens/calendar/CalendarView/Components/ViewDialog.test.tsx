import { it, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import CalendarViewDialog from './ViewDialog';

const theme = createTheme(defaultSettings);
it('distinguishes unrestricted events from missing group data and refreshes details', () => {
  const dialog = (title: string, audienceCount?: number) => (
    <ThemeProvider theme={theme}>
      <CalendarViewDialog open onClose={() => {}} data={{ title, audienceCount }} />
    </ThemeProvider>
  );
  const { rerender } = render(dialog('Assembly', 0));
  expect(screen.getByText('No group restriction')).toBeVisible();
  rerender(dialog('Sports day', 1));
  expect(screen.getByText('1 group')).toBeVisible();
  expect(screen.queryByText('Assembly')).not.toBeInTheDocument();
  expect(screen.queryByText('No group restriction')).not.toBeInTheDocument();
  rerender(dialog('Conference', 2));
  expect(screen.getByText('2 groups')).toBeVisible();
  rerender(dialog('Meeting'));
  expect(screen.getByText('Unavailable')).toBeVisible();
});

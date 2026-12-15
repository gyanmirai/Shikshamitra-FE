import { it, vi, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';

import { PrintInstructionsEditor } from './print-instructions-editor';

it('loads legacy bullets and exposes only supported authoring controls', async () => {
  const onChange = vi.fn();
  const user = userEvent.setup();
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <PrintInstructionsEditor instructions={'Use blue ink.\nBring records.'} onChange={onChange} />
    </ThemeProvider>
  );

  const input = await screen.findByRole('textbox', { name: 'Instruction text' });
  expect(input.querySelectorAll('li')).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'Underline' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Ordered list' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Image' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Strike' })).not.toBeInTheDocument();
  await user.click(input);
  await user.keyboard('Add details.');
  expect(onChange.mock.lastCall?.[0]).toContain('Add details.');
});

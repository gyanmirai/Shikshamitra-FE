import { vi, it, expect } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { PFForm } from './pf-rule-form';

vi.mock('react-redux', async (original) => ({
  ...(await original<typeof import('react-redux')>()),
  useDispatch: () => vi.fn(),
  useSelector: (select: any) => select({ globalState: {} }),
}));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: () => [vi.fn(), { isLoading: false }],
}));

it('allows editing a standard PF code without stripping its hyphen', () => {
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <PFForm editData={{ id: 'rule', code: 'STD-PF' }} handleClose={vi.fn()} />
    </ThemeProvider>
  );
  const input = screen.getByLabelText(/Code/);
  fireEvent.change(input, { target: { value: 'std-pf' } });
  expect(input).toHaveValue('STD-PF');
});

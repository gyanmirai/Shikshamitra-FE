import { useState } from 'react';
import { it, vi, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { createTheme } from 'src/theme/create-theme';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { defaultSettings } from 'src/components/settings/config-settings';

import CustomSelect from './index';

function Fixture({ submit = vi.fn() }) {
  const [value, setValue] = useState<string[] | number[]>([]);
  return (
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <CustomSelect
          label="Fields"
          multiple
          allowSelectAll
          value={value}
          onChange={setValue}
          options={[
            { value: 1, label: 'Name' },
            { value: 2, label: 'Notes' },
          ]}
        />
        <output aria-label="Selected values">{JSON.stringify(value)}</output>
        <button type="submit">Submit</button>
      </form>
    </ThemeProvider>
  );
}

it('keeps selected values when Tab dismisses the focused bulk action', async () => {
  const user = userEvent.setup();
  const submit = vi.fn();
  render(<Fixture submit={submit} />);
  await user.tab();
  await user.keyboard('{Enter}{ArrowDown}{Enter}');
  expect(screen.getByLabelText('Selected values')).toHaveTextContent('[1,2]');
  await user.keyboard('{Home}');
  expect(screen.getByRole('option', { name: 'Deselect All' })).toHaveFocus();
  await user.tab();
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Selected values')).toHaveTextContent('[1,2]');
  expect(submit).not.toHaveBeenCalled();
});

it('continues selecting an ordinary focused option on forward Tab', async () => {
  const user = userEvent.setup();
  const submit = vi.fn();
  render(<Fixture submit={submit} />);
  await user.tab();
  await user.keyboard('{Enter}{ArrowDown}{ArrowDown}');
  expect(screen.getByRole('option', { name: 'Name' })).toHaveFocus();
  await user.tab();
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Selected values')).toHaveTextContent('[1]');
  expect(submit).not.toHaveBeenCalled();
});

import { useState } from 'react';
import Select from '@mui/material/Select';
import { it, vi, expect, describe } from 'vitest';
import MenuItem from '@mui/material/MenuItem';
import userEvent from '@testing-library/user-event';
import { Menu, Paper, TextField, ListItemText, ListSubheader } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import { render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { defaultSettings } from 'src/components/settings/config-settings';

import { createTheme } from './create-theme';

const theme = createTheme(defaultSettings);
const options = [
  { label: 'Aspen', value: 'aspen' },
  { label: 'Maple', value: 'maple' },
  { label: 'Red Oak', value: 'oak' },
];

function DropdownFixture({ multiple = false, searchable = false, raw = false }) {
  const [value, setValue] = useState<string | string[]>(multiple ? [] : '');
  const [submitted, setSubmitted] = useState(false);
  return (
    <ThemeProvider theme={theme}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
        }}
      >
        <button type="button">Previous field</button>
        {raw ? (
          <Select
            value={value}
            onChange={(event) => setValue(event.target.value)}
            inputProps={{ 'aria-label': 'Tree' }}
          >
            {options.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </Select>
        ) : (
          <CustomSelect
            label="Tree"
            options={options}
            value={value}
            multiple={multiple}
            onChange={(next) => setValue(Array.isArray(next) ? next.map(String) : String(next))}
            isSearch={searchable}
            disabledValues={['aspen']}
          />
        )}
        <button type="button">Next field</button>
        <output aria-label="Selected tree">
          {Array.isArray(value) ? value.join(', ') : value || 'No selection'}
        </output>
        <output aria-label="Submitted">{submitted ? 'yes' : 'no'}</output>
      </form>
    </ThemeProvider>
  );
}

describe('themed select keyboard selection', () => {
  it('keeps a selected multi-select option when leaving with Tab', async () => {
    const user = userEvent.setup();
    render(<DropdownFixture multiple />);
    await user.click(screen.getByRole('combobox', { name: 'Tree' }));
    await user.keyboard(' ');
    await user.keyboard('{Tab}');
    expect(screen.getByLabelText('Selected tree')).toHaveTextContent('maple');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next field' })).toHaveFocus());
  });

  it.each([
    ['Spacebar', ' '],
    ['Enter', '{Enter}'],
    ['Tab', '{Tab}'],
  ])('selects the focused enabled option with %s', async (_label, key) => {
    const user = userEvent.setup();
    render(<DropdownFixture />);
    await user.click(screen.getByRole('combobox', { name: 'Tree' }));
    expect(screen.getByRole('option', { name: 'Maple' })).toHaveFocus();
    await user.keyboard(key);
    expect(screen.getByLabelText('Selected tree')).toHaveTextContent('maple');
    expect(screen.getByLabelText('Submitted')).toHaveTextContent('no');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    if (key === '{Tab}')
      await waitFor(() => expect(screen.getByRole('button', { name: 'Next field' })).toHaveFocus());
  });

  it('selects and leaves a raw MUI Select with Tab', async () => {
    const user = userEvent.setup();
    render(<DropdownFixture raw />);
    await user.click(screen.getByRole('combobox', { name: 'Tree' }));
    expect(screen.getByRole('textbox', { name: 'Search Tree' })).toHaveFocus();
    await user.type(screen.getByRole('textbox', { name: 'Search Tree' }), 'Maple');
    await user.keyboard('{ArrowDown}{Tab}');
    expect(screen.getByLabelText('Selected tree')).toHaveTextContent('maple');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next field' })).toHaveFocus());
  });

  it('selects the focused multi-select option and closes with Tab', async () => {
    const user = userEvent.setup();
    render(<DropdownFixture multiple />);
    await user.click(screen.getByRole('combobox', { name: 'Tree' }));
    await user.keyboard('{Tab}');
    expect(screen.getByLabelText('Selected tree')).toHaveTextContent('maple');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next field' })).toHaveFocus());
  });

  it('leaves backward without committing with Shift+Tab', async () => {
    const user = userEvent.setup();
    render(<DropdownFixture />);
    await user.click(screen.getByRole('combobox', { name: 'Tree' }));
    await user.keyboard('{Shift>}{Tab}{/Shift}');
    expect(screen.getByLabelText('Selected tree')).toHaveTextContent('No selection');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Previous field' })).toHaveFocus()
    );
  });

  it('moves from search text into filtered options with arrows before selecting', async () => {
    const user = userEvent.setup();
    render(<DropdownFixture searchable />);
    await user.click(screen.getByRole('combobox', { name: 'Tree' }));
    const search = screen.getByRole('textbox', { name: 'Search Tree' });
    await user.type(search, 'Red O');
    expect(search).toHaveValue('Red O');
    await user.keyboard('{ArrowDown}{Tab}');
    expect(screen.getByLabelText('Selected tree')).toHaveTextContent('oak');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next field' })).toHaveFocus());
  });

  it('filters select-enabled text fields with custom menu slots and preserves their selected labels', async () => {
    const user = userEvent.setup();
    const change = vi.fn();
    render(
      <ThemeProvider theme={theme}>
        <TextField
          select
          label="Tree"
          defaultValue="aspen"
          onChange={change}
          slotProps={{ select: { MenuProps: { slots: { paper: Paper } } } }}
        >
          <MenuItem value="aspen">Aspen</MenuItem>
          <MenuItem value="maple" disabled>Maple</MenuItem>
          <MenuItem value="oak"><ListItemText primary="Red Oak" /></MenuItem>
        </TextField>
      </ThemeProvider>
    );

    const trigger = screen.getByRole('combobox', { name: 'Tree' });
    await user.click(trigger);
    await user.type(screen.getByRole('textbox', { name: 'Search Tree' }), 'RED O');
    expect(screen.getByRole('option', { name: 'Aspen' })).toBeVisible();
    expect(screen.queryByRole('option', { name: 'Maple' })).not.toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
    await user.click(screen.getByRole('option', { name: 'Red Oak' }));
    expect(trigger).toHaveTextContent('Red Oak');
    expect(change).toHaveBeenCalledOnce();
    await user.click(trigger);
    expect(screen.getByRole('textbox', { name: 'Search Tree' })).toHaveValue('');
    expect(screen.getByRole('option', { name: 'Maple' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('searches grouped multiple values without dropping earlier selections', async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider theme={theme}>
        <Select multiple defaultValue={[1]} inputProps={{ 'aria-label': 'Trees' }}>
          <ListSubheader>Deciduous</ListSubheader>
          <MenuItem value={1}>Aspen</MenuItem>
          <MenuItem value={2}>Maple</MenuItem>
          <ListSubheader>Evergreen</ListSubheader>
          <MenuItem value={3}>Pine</MenuItem>
        </Select>
      </ThemeProvider>
    );

    const trigger = screen.getByRole('combobox', { name: 'Trees' });
    await user.click(trigger);
    await user.type(screen.getByRole('textbox', { name: 'Search Trees' }), 'Evergreen');
    expect(screen.getByRole('option', { name: 'Aspen' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('option', { name: 'Maple' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('option', { name: 'Pine' }));
    expect(trigger).toHaveTextContent('Aspen, Pine');
  });

  it('shows a non-selectable empty result and leaves ordinary action menus intact', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<DropdownFixture raw />);
    await user.click(screen.getByRole('combobox', { name: 'Tree' }));
    await user.type(screen.getByRole('textbox', { name: 'Search Tree' }), 'unknown');
    expect(screen.getByRole('option', { name: 'No results found' })).toHaveAttribute('aria-disabled', 'true');
    rerender(
      <ThemeProvider theme={theme}>
        <Menu open anchorEl={document.body}>
          <MenuItem>Edit</MenuItem>
        </Menu>
      </ThemeProvider>
    );
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toBeVisible();
    expect(screen.queryByRole('textbox', { name: 'Search options' })).not.toBeInTheDocument();
  });
});

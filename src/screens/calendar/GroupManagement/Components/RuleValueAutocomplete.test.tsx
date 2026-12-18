import { useState } from 'react';
import { it, vi, expect } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import { RuleValueAutocomplete } from './RuleValueAutocomplete';

const { getValues } = vi.hoisted(() => ({ getValues: vi.fn() }));

vi.mock('src/redux/calendar/GroupManagement/groupManagementApi', () => ({
  useLazyGetGroupRuleValuesQuery: () => [getValues],
}));

it('loads rule values a page at a time and keeps the selected value visible', async () => {
  getValues.mockImplementation(({ search, skipCount }) => ({
    unwrap: async () => ({
      totalCount: search ? 1 : 21,
      items: search
        ? [{ value: 'Finance', label: 'Finance' }]
        : [
            {
              value: skipCount ? 'Science' : 'Academic',
              label: skipCount ? 'Science' : 'Academic',
            },
          ],
    }),
  }));

  function DepartmentRule() {
    const [value, setValue] = useState('Current department');
    return (
      <RuleValueAutocomplete
        field={{
          fieldValue: 4,
          name: 'Department',
          type: 'String',
          operators: [],
          options: null,
        }}
        value={value}
        onChange={setValue}
        academicYearId="current-year"
        memberType={1}
        operator={0}
      />
    );
  }

  render(<DepartmentRule />);
  const input = screen.getByRole('combobox', { name: 'Value' });
  expect(input).toHaveValue('Current department');
  fireEvent.focus(input);
  await screen.findByRole('option', { name: 'Academic' }, { timeout: 5000 });
  fireEvent.scroll(screen.getByRole('listbox'));
  await screen.findByRole('option', { name: 'Science' }, { timeout: 5000 });
  expect(getValues).toHaveBeenCalledWith(
    expect.objectContaining({ academicYearId: 'current-year', memberType: 1, skipCount: 20 }),
    true
  );

  fireEvent.change(input, { target: { value: 'Fin' } });
  fireEvent.click(await screen.findByRole('option', { name: 'Finance' }, { timeout: 5000 }));
  await waitFor(() => expect(input).toHaveValue('Finance'));
  expect(getValues).toHaveBeenCalledWith(
    expect.objectContaining({ search: 'Fin', skipCount: 0, maxResultCount: 20 }),
    true
  );
}, 120_000);

it.each(['350.50', '0'])('chooses %s as a numeric threshold', async (value) => {
  const onChange = vi.fn();
  render(
    <RuleValueAutocomplete
      field={{
        fieldValue: 9,
        name: 'Pending Fees',
        type: 'Number',
        operators: [],
        options: null,
      }}
      value=""
      onChange={onChange}
      academicYearId="current-year"
      memberType={0}
      operator={5}
    />
  );

  const input = screen.getByRole('combobox', { name: 'Value' });
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value } });
  fireEvent.click(await screen.findByRole('option', { name: `Use ${value}` }, { timeout: 5000 }));
  expect(onChange).toHaveBeenCalledWith(value);
});

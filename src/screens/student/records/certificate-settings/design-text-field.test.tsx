import { useState } from 'react';
import { it, vi, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';

import DesignTextField from './design-text-field';

vi.mock('src/components/custom-select', () => ({ default: () => null }));

it('keeps a friendly suggestion visible while typing and inserts its canonical token', async () => {
  function Subject() {
    const [value, setValue] = useState('');
    return (
      <DesignTextField
        label="Certificate message"
        value={value}
        placeholders={['StudentName', 'GRNo']}
        disabled={false}
        onChange={setValue}
      />
    );
  }

  render(<Subject />);
  const field = screen.getByRole('textbox', { name: 'Certificate message' });
  const user = userEvent.setup();
  await user.type(field, 'Awarded to @');
  expect(screen.getAllByRole('option')).toHaveLength(2);
  await user.keyboard('stu');
  expect(screen.getByRole('option', { name: 'Student name' })).toBeInTheDocument();
  expect(screen.getAllByRole('option')).toHaveLength(1);
  await user.keyboard('{Enter}');
  expect(field).toHaveValue('Awarded to {{StudentName}}');
});

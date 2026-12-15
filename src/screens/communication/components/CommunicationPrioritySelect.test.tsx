import { it, vi, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';

import CommunicationPrioritySelect from './CommunicationPrioritySelect';

it('preserves an archived selection for an existing record and offers active replacements', async () => {
  const assign = vi.fn();
  const active = { id: 'active', name: 'Current', isDefault: true } as const;
  render(
    <CommunicationPrioritySelect
      options={[active]}
      value={{ id: 'archived', name: 'Historical' }}
      onChange={assign}
      onBlur={() => undefined}
      loading={false}
    />
  );

  const input = screen.getByRole('combobox', { name: 'Priority' });
  expect(input).toHaveValue('Historical');
  const user = userEvent.setup();
  await user.click(input);
  const archived = screen.getByRole('option', { name: 'Historical' });
  expect(archived).toHaveAttribute('aria-disabled', 'true');
  await user.click(screen.getByRole('option', { name: 'Current' }));
  expect(assign).toHaveBeenCalledWith(active);
});

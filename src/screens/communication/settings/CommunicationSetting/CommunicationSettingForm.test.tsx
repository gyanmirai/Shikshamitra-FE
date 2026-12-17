import { it, vi, expect } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { CommunicationSettingForm } from './CommunicationSettingForm';

vi.mock('src/hooks/use-unsaved-navigation', () => ({
  useUnsavedNavigation: () => ({
    requestNavigation: (navigate: () => void) => navigate(),
    confirmation: null,
  }),
}));

it.each([
  ['Add', undefined],
  [
    'Edit',
    { id: 'type-id', name: 'Old Event Type', isActive: false, isDefault: false, canDelete: true },
  ],
] as const)('%s submits only the type details', async (action, row) => {
  const onSave = vi.fn().mockResolvedValue(undefined);
  const store = configureStore({ reducer: { confirmPopup: () => ({ isChanges: false }) } });
  render(
    <Provider store={store}>
      <CommunicationSettingForm title="Event Type" row={row} onSave={onSave} onClose={vi.fn()} />
    </Provider>
  );

  expect(screen.getByText('Details')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: `${action} Event Type information` })).toBeVisible();
  expect(screen.queryAllByRole('switch')).toHaveLength(0);
  fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
    target: { value: 'event type 1' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() =>
    expect(onSave).toHaveBeenCalledWith({ name: 'Event Type 1', description: null })
  );
});

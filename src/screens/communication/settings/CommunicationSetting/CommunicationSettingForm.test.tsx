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

it('submits a priority with the selected color and no rank', async () => {
  const onSave = vi.fn().mockResolvedValue(undefined);
  const store = configureStore({ reducer: { confirmPopup: () => ({ isChanges: false }) } });
  render(
    <Provider store={store}>
      <CommunicationSettingForm
        title="Priority"
        isPriority
        onSave={onSave}
        onClose={vi.fn()}
        onChangeActive={vi.fn()}
      />
    </Provider>
  );

  expect(screen.queryByLabelText(/rank/i)).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'urgent' } });
  fireEvent.click(screen.getByRole('button', { name: /^Red \(/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await waitFor(() =>
    expect(onSave).toHaveBeenCalledWith(
      { name: 'Urgent', description: null, badgeColor: 'red' },
      true
    )
  );
});

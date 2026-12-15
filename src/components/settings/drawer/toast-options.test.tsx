import { Provider } from 'react-redux';
import { it, vi, expect, describe } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, render, screen, within, fireEvent } from '@testing-library/react';

import { ToastOptions } from './toast-options';
import { defaultToastPreferences } from '../../toast/toast-preferences';
import { useToastPreferences } from '../../toast/toast-preferences-provider';

vi.mock('../../toast/toast-preferences-provider', () => ({
  useToastPreferences: vi.fn(),
}));

function renderOptions() {
  const update = vi.fn();
  vi.mocked(useToastPreferences).mockReturnValue({
    preferences: {
      ...defaultToastPreferences,
      buttonMode: 'none',
      error: { presentation: 'dialog', dialogButtonMode: 'ok-only' },
    },
    available: true,
    loading: false,
    loadFailed: false,
    saving: false,
    saveFailed: false,
    update,
    retryLoad: vi.fn(),
    retrySave: vi.fn(),
  });

  render(
    <Provider store={configureStore({ reducer: () => ({ confirmPopup: { isChanges: false } }) })}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <ToastOptions />
      </ThemeProvider>
    </Provider>
  );
  return update;
}

describe('Response display settings', () => {
  it('uses separate position and display settings for each severity and format', () => {
    const update = renderOptions();
    const typeTabs = screen.getByRole('tablist', { name: 'Response type' });
    expect(within(typeTabs).getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Success', 'Error', 'Warning', 'Info',
    ]);

    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Position' }));
    expect(screen.getAllByRole('option')).toHaveLength(7);
    fireEvent.click(screen.getByRole('option', { name: 'Top right' }));
    expect(update).toHaveBeenCalledWith({ success: { toastPosition: 'top-end' } });

    fireEvent.click(screen.getByRole('tab', { name: 'Error' }));
    const error = screen.getByRole('tabpanel', { name: 'Error' });
    expect(within(error).queryByRole('combobox', { name: 'Display time' })).not.toBeInTheDocument();
    expect(within(error).getByRole('combobox', { name: 'Position' })).toHaveTextContent('Middle center');
    fireEvent.mouseDown(within(error).getByRole('combobox', { name: 'Buttons' }));
    expect(screen.queryByRole('option', { name: 'No action buttons' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: 'Cancel only' }));
    expect(update).toHaveBeenCalledWith({ error: { dialogButtonMode: 'cancel-only' } });
  });

  it('previews a dialog with the selected severity icon and action without saving', () => {
    const update = renderOptions();
    fireEvent.click(screen.getByRole('tab', { name: 'Error' }));
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));

    const dialog = screen.getByRole('dialog', { name: 'Error' });
    expect(within(dialog).getByTestId('ErrorIcon')).toBeInTheDocument();
    expect(within(dialog).getByText('Student record could not be saved.')).toBeVisible();
    expect(within(dialog).queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }));
    expect(dialog).not.toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
  });

  it('keeps the preview compact while idle and restarts the toast timer on replay', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
    try {
      renderOptions();
      const preview = screen.getByRole('region', { name: 'Sample response' });
      const play = within(preview).getByRole('button', { name: 'Preview' });
      expect(within(preview).queryByRole('status')).not.toBeInTheDocument();

      fireEvent.click(play);
      act(() => vi.advanceTimersByTime(3000));
      fireEvent.click(play);
      act(() => vi.advanceTimersByTime(4999));
      expect(within(preview).getByRole('status')).toBeVisible();
      act(() => vi.advanceTimersByTime(1));
      expect(within(preview).queryByRole('status')).not.toBeInTheDocument();

      fireEvent.click(play);
      const dismiss = within(preview).getByRole('button', { name: 'Dismiss notification' });
      act(() => dismiss.focus());
      fireEvent.click(dismiss);
      expect(play).toHaveFocus();
    } finally {
      vi.useRealTimers();
    }
  });
});

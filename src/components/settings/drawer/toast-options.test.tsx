import { it, vi, expect, describe } from 'vitest';
import Typography from '@mui/material/Typography';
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

const update = vi.fn();

function renderOptions(theme = createTheme(defaultSettings)) {
  vi.mocked(useToastPreferences).mockReturnValue({
    preferences: { ...defaultToastPreferences, buttonMode: 'none' },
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
    <ThemeProvider theme={theme}>
      <ToastOptions />
    </ThemeProvider>
  );
}

describe('Toast options', () => {
  it('uses the shared caption typography for placement labels', () => {
    const theme = createTheme({ ...defaultSettings, fontFamily: 'Inter' });
    renderOptions(theme);
    render(
      <ThemeProvider theme={theme}>
        <Typography variant="caption">Shared caption</Typography>
      </ThemeProvider>
    );

    const label = getComputedStyle(screen.getByText('Middle center'));
    const caption = getComputedStyle(screen.getByText('Shared caption'));
    expect(label.fontFamily).toBe(caption.fontFamily);
    expect(label.fontSize).toBe(caption.fontSize);
  });

  it('exposes seven radio positions and saves Middle center', () => {
    renderOptions();

    const positions = screen.getByRole('radiogroup', { name: 'Position' });
    expect(within(positions).getAllByRole('radio')).toHaveLength(7);
    expect(within(positions).getByRole('radio', { name: 'Bottom right' })).toBeChecked();
    fireEvent.click(within(positions).getByRole('radio', { name: 'Middle center' }));

    expect(update).toHaveBeenCalledWith({ position: 'middle-center' });
  });

  it('keeps the preview area in place and restarts the timer on replay', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
    try {
      renderOptions();
      const preview = screen.getByRole('region', { name: 'Toast preview' });
      const play = within(preview).getByRole('button', { name: 'Preview toast' });

      fireEvent.click(play);
      act(() => vi.advanceTimersByTime(3000));
      fireEvent.click(play);
      act(() => vi.advanceTimersByTime(4999));
      expect(within(preview).getByRole('status')).toBeVisible();
      act(() => vi.advanceTimersByTime(1));

      expect(within(preview).queryByRole('status')).not.toBeInTheDocument();
      expect(preview).toBeVisible();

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

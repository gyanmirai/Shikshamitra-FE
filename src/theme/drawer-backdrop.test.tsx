import { it, expect } from 'vitest';
import Drawer from '@mui/material/Drawer';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

const theme = createTheme(defaultSettings);

it.each([false, true])('blurs only visible drawer backdrops (invisible: %s)', (invisible) => {
  render(
    <ThemeProvider theme={theme}>
      <Drawer open anchor="right" slotProps={{ backdrop: { invisible } }}>
        Drawer content
      </Drawer>
    </ThemeProvider>
  );

  const paper = screen.getByRole('dialog');
  const backdrop = paper.closest('.MuiDrawer-modal')!.querySelector('.MuiBackdrop-root')!;
  expect(window.getComputedStyle(backdrop).backdropFilter || 'none').toBe(
    invisible ? 'none' : 'blur(4px)'
  );
  expect(window.getComputedStyle(paper).backdropFilter).not.toBe('blur(4px)');
  expect(window.getComputedStyle(paper).filter || 'none').toBe('none');
});

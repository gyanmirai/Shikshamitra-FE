import { vi, it, expect, describe } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { AdmissionPipelineRowActions } from './admission-pipeline-row-actions';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

const row = {
  id: 'app-1',
  applicationNumber: 'APP-1',
  applicantName: 'Test student',
  stageType: 1,
};
const theme = createTheme(defaultSettings);
const applicationUrl = (id: string) => `/app/${id}`;

describe('Pipeline Registration printing', () => {
  it('offers print directly alongside History and the stage shortcut without navigating the row', () => {
    const print = vi.fn();
    const open = vi.fn();
    const openHistory = vi.fn();
    const rowClick = vi.fn();
    render(
      <div role="presentation" onClick={rowClick}>
        <AdmissionPipelineRowActions
          row={row as never}
          applicationUrl={applicationUrl}
          onOpen={open}
          onOpenHistory={openHistory}
          onPrint={print}
        />
      </div>,
      { wrapper: ({ children }) => <ThemeProvider theme={theme}>{children}</ThemeProvider> }
    );
    expect(screen.getByRole('link', { name: 'Complete form APP-1' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Application History for APP-1' })).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'More actions for APP-1' })
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Print form for APP-1' }));
    expect(print).toHaveBeenCalledExactlyOnceWith('app-1');
    expect(open).not.toHaveBeenCalled();
    expect(openHistory).not.toHaveBeenCalled();
    expect(rowClick).not.toHaveBeenCalled();
  });

  it('does not expose print actions when the owning screen has not granted access', () => {
    render(<AdmissionPipelineRowActions row={row as never} applicationUrl={applicationUrl} />);
    expect(screen.queryByRole('button', { name: 'Print form for APP-1' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /complete form/i })).toHaveAttribute(
      'href',
      '/app/app-1'
    );
  });
});

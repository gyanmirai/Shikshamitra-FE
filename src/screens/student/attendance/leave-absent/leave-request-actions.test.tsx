import { it, vi, expect, describe } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { LeaveRequestActions } from './leave-request-actions';

describe('Leave request row actions', () => {
  it('disables direct editing without a medium while retaining both decisions', () => {
    const onApprove = vi.fn();
    const onReject = vi.fn();
    const onEdit = vi.fn();
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <LeaveRequestActions
          studentName="Riya Katariya"
          onView={vi.fn()}
          onApprove={onApprove}
          onReject={onReject}
          onEdit={onEdit}
          editDisabled
        />
      </ThemeProvider>
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Approve leave request for Riya Katariya' })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reject leave request for Riya Katariya' }));
    expect(onApprove).toHaveBeenCalledOnce();
    expect(onReject).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'More actions for Riya Katariya' }));
    const edit = screen.getByRole('menuitem', {
      name: 'Edit leave request for Riya Katariya',
    });
    expect(edit).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(edit);
    expect(onEdit).not.toHaveBeenCalled();
  });
  it('shows View and both decisions directly, with Edit in the overflow menu', () => {
    const onView = vi.fn();
    const onApprove = vi.fn();
    const onReject = vi.fn();
    const onEdit = vi.fn();
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <LeaveRequestActions
          studentName="Riya Katariya"
          onView={onView}
          onApprove={onApprove}
          onReject={onReject}
          onEdit={onEdit}
        />
      </ThemeProvider>
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Approve leave request for Riya Katariya' })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reject leave request for Riya Katariya' }));
    expect(onApprove).toHaveBeenCalledOnce();
    expect(onReject).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'View leave details for Riya Katariya' }));
    expect(onView).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'More actions for Riya Katariya' }));
    fireEvent.click(
      screen.getByRole('menuitem', {
        name: 'Edit leave request for Riya Katariya',
      })
    );
    expect(onEdit).toHaveBeenCalledOnce();
  });

  it('shows View as the only action when the request cannot be changed', () => {
    const onView = vi.fn();
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <LeaveRequestActions studentName="Riya Katariya" onView={onView} />
      </ThemeProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'View leave details for Riya Katariya' }));
    expect(onView).toHaveBeenCalledOnce();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});

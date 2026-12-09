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
    const edit = screen.getByRole('button', {
      name: 'Edit leave request for Riya Katariya',
    });
    expect(edit).toBeDisabled();
    fireEvent.click(edit);
    expect(onEdit).not.toHaveBeenCalled();
  });
  it('shows Approve, Reject, and Edit directly without an overflow menu', () => {
    const onApprove = vi.fn();
    const onReject = vi.fn();
    const onEdit = vi.fn();
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <LeaveRequestActions
          studentName="Riya Katariya"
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
    expect(screen.queryByRole('button', { name: /View leave request/ })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'More actions for Riya Katariya' })
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Edit leave request for Riya Katariya',
      })
    );
    expect(onEdit).toHaveBeenCalledOnce();
  });
});

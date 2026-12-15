import { it, vi, expect } from 'vitest';
import { TextField } from '@mui/material';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, within, fireEvent } from '@testing-library/react';

import { AcademicArchiveDialog } from './AcademicArchiveDialog';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

it('shows a neutral archive action and places the consequence in the title help', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  const onConfirm = vi.fn();
  const consequences = 'The subject is unavailable for future timetable setup.';
  renderWithProviders(
    <AcademicArchiveDialog
      open
      title="Archive Subject"
      titleInfo={consequences}
      content={
        <>
          Archive <strong>Gujarati (GUJ01)</strong>?
        </>
      }
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
  const dialog = within(screen.getByRole('dialog', { name: 'Archive Subject' }));
  const archive = dialog.getByRole('button', { name: 'Archive' });
  expect(dialog.getByText('Gujarati (GUJ01)')).toBeVisible();
  expect(dialog.getByTestId('WarningAmberIcon')).toBeVisible();
  expect(archive).toHaveClass('MuiButton-containedInherit');
  expect(dialog.queryByText(consequences)).not.toBeInTheDocument();

  await user.hover(dialog.getByRole('button', { name: 'Archive Subject information' }));
  expect(await screen.findByRole('tooltip')).toHaveTextContent(consequences);
  fireEvent.click(archive);
  fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
  expect(onConfirm).toHaveBeenCalledOnce();
  expect(onClose).toHaveBeenCalledOnce();
});

it('disables the reason and actions while the archive request is pending', () => {
  const onClose = vi.fn();
  const onConfirm = vi.fn();
  renderWithProviders(
    <AcademicArchiveDialog
      open
      loading
      title="Archive Subject"
      content={<TextField label="Reason for archiving" />}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );

  expect(screen.getByRole('textbox', { name: 'Reason for archiving' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Archive' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  expect(onClose).not.toHaveBeenCalled();
  expect(onConfirm).not.toHaveBeenCalled();
});

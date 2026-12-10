import { it, vi, expect, describe } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders as render } from 'src/test/test-utils';
import { screen, waitFor, fireEvent } from '@testing-library/react';

import { ApplicationEndJourneyDialog } from './application-end-journey-dialog';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

describe('ApplicationEndJourneyDialog', () => {
  it('shows the withdrawal explanation through the existing info icon', async () => {
    render(
      <ApplicationEndJourneyDialog
        open
        applicantName="Rohan"
        loading={false}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    expect(screen.queryByText(/Withdrawn/)).not.toBeInTheDocument();
    fireEvent.mouseOver(screen.getByRole('button', { name: 'End Admission Journey information' }));
    const help = await screen.findByRole('tooltip');
    expect(help).toHaveTextContent('Rohan');
    expect(help).toHaveTextContent('Withdrawn');
    expect(help).toHaveTextContent('history');
  });

  it('requires a nonblank reason and enforces the server length limit', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async () => true);
    render(
      <ApplicationEndJourneyDialog
        open
        applicantName="Rohan"
        loading={false}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />
    );
    await user.click(screen.getByRole('button', { name: 'End Journey' }));
    expect(await screen.findByText('A reason is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Reason' }), {
      target: { value: 'x'.repeat(513) },
    });
    await user.click(screen.getByRole('button', { name: 'End Journey' }));
    expect(await screen.findByText('Use 512 characters or fewer')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  }, 15000);

  it('retains the reason on failure and closes only after successful retry', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSubmit = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    render(
      <ApplicationEndJourneyDialog
        open
        applicantName="Rohan"
        loading={false}
        onClose={onClose}
        onSubmit={onSubmit}
      />
    );
    await user.type(
      screen.getByRole('textbox', { name: 'Reason' }),
      '  Parent chose another school  '
    );
    await user.click(screen.getByRole('button', { name: 'End Journey' }));
    expect(
      await screen.findByText('The journey could not be ended', { exact: false })
    ).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Reason' })).toHaveValue(
      '  Parent chose another school  '
    );
    expect(onSubmit).toHaveBeenCalledWith('Parent chose another school');
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'End Journey' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it('locks the reason and every dismissal action while the request is pending', () => {
    render(
      <ApplicationEndJourneyDialog
        open
        applicantName="Rohan"
        loading
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(screen.getByRole('textbox', { name: 'Reason' })).toBeDisabled();
    ['End Journey', 'Cancel', 'close'].forEach((name) =>
      expect(screen.getByRole('button', { name })).toBeDisabled()
    );
  });
});

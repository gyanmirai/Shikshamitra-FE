import { it, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';

import { FormBusyRegion } from './index';

it('can hide the visible label while preserving its accessible status', () => {
  render(
    <FormBusyRegion busy label="Loading Follow-Up" showLabel={false}>
      <div>Content</div>
    </FormBusyRegion>
  );
  const status = screen.getByRole('status', { name: 'Loading Follow-Up' });
  expect(status).toBeVisible();
  expect(status).not.toHaveTextContent('Loading Follow-Up');
});

it('keeps entered values and blocks changes until the form is unlocked', async () => {
  const user = userEvent.setup();
  const form = (busy: boolean) => (
    <FormBusyRegion busy={busy} label="Saving request…">
      <label htmlFor="reason">
        Reason
        <input id="reason" defaultValue="Existing reason" />
      </label>
      <a href="#another-task">Another task</a>
    </FormBusyRegion>
  );
  const { rerender } = render(form(true));
  const input = screen.getByRole('textbox', { name: 'Reason' });
  expect(input).toBeDisabled();
  expect(screen.getByRole('status', { name: 'Saving request…' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Another task' }).closest('[inert]')).not.toBeNull();
  await user.type(input, ' accidental change');
  expect(input).toHaveValue('Existing reason');

  rerender(form(false));
  expect(input).toBeEnabled();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Another task' }).closest('[inert]')).toBeNull();
  await user.type(input, ' kept');
  expect(input).toHaveValue('Existing reason kept');
});

it('preserves control-level feedback without an overlay while locking custom controls', () => {
  render(
    <FormBusyRegion busy showOverlay={false} label="Finalizing admission…">
      <button type="button">Finalizing admission…</button>
      <a href="#another-task">Another task</a>
    </FormBusyRegion>
  );
  expect(screen.getByRole('button')).toBeVisible();
  expect(screen.getByRole('button')).toBeDisabled();
  expect(screen.getByRole('link').closest('[inert]')).not.toBeNull();
  expect(screen.getByRole('status', { name: 'Finalizing admission…' })).toHaveStyle({
    width: '1px',
    height: '1px',
  });
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
});

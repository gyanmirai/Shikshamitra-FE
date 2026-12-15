import { it, vi, expect } from 'vitest';
import { screen, within, fireEvent } from '@testing-library/react';
import { renderWithProviders as render } from 'src/test/test-utils';

import { FinanceVersionImpactDialog } from './FinanceVersionImpactDialog';

it('closes the review independently of the parent editor’s unsaved changes', () => {
  const onCancel = vi.fn();
  const onSave = vi.fn();
  render(
    <FinanceVersionImpactDialog
      name="Monthly"
      usages={[]}
      canUpdateExisting={false}
      onCancel={onCancel}
      onSave={onSave}
    />,
    { preloadedState: { confirmPopup: { isChanges: true } } }
  );

  const dialog = screen.getByRole('dialog', { name: 'Create a New Version?' });
  expect(dialog).toHaveAccessibleDescription(
    /^Save these changes to a new version of Monthly\s*\.$/
  );
  fireEvent.click(within(dialog).getByRole('button', { name: /^close$/i }));
  expect(onCancel).toHaveBeenCalledOnce();
  expect(onSave).not.toHaveBeenCalled();
});

it('keeps both save actions and the close controls disabled while saving', () => {
  const onCancel = vi.fn();
  render(
    <FinanceVersionImpactDialog
      name="Monthly"
      usages={['Fee structures']}
      canUpdateExisting
      saving
      onCancel={onCancel}
      onSave={vi.fn()}
    />
  );

  const dialog = screen.getByRole('dialog', { name: 'Create a New Version?' });
  const buttons = within(dialog);
  expect(buttons.getByRole('button', { name: /^close$/i })).toBeDisabled();
  expect(buttons.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  expect(buttons.getByRole('button', { name: 'Create version for future use' })).toBeDisabled();
  expect(
    buttons.getByRole('button', { name: 'Create version and update existing uses' })
  ).toBeDisabled();
  fireEvent.keyDown(dialog, { key: 'Escape' });
  expect(onCancel).not.toHaveBeenCalled();
});

it('shows affected uses and sends a distinct choice for each action', () => {
  const onCancel = vi.fn();
  const onSave = vi.fn();
  render(
    <FinanceVersionImpactDialog
      name="Monthly"
      usages={['2 draft fee heads', '1 published fee structure']}
      canUpdateExisting
      onCancel={onCancel}
      onSave={onSave}
    />
  );

  expect(screen.getByText('2 draft fee heads')).toBeVisible();
  expect(screen.queryByText(/Future use keeps current version references/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onCancel).toHaveBeenCalledOnce();
  expect(onSave).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Create version for future use' }));
  fireEvent.click(screen.getByRole('button', { name: 'Create version and update existing uses' }));
  expect(onSave.mock.calls).toEqual([[false], [true]]);
});

it('offers retry and blocks saving when usage could not be loaded', () => {
  const onRetry = vi.fn();
  render(
    <FinanceVersionImpactDialog
      name="Monthly"
      usages={[]}
      canUpdateExisting={false}
      error
      onRetry={onRetry}
      onCancel={vi.fn()}
      onSave={vi.fn()}
    />
  );

  expect(screen.getByRole('button', { name: 'Create version for future use' })).toBeDisabled();
  expect(
    screen.getByRole('button', { name: 'Create version and update existing uses' })
  ).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(onRetry).toHaveBeenCalledOnce();
});

it('asks for a reason when the existing uses include published setup', () => {
  const onSave = vi.fn();
  render(
    <FinanceVersionImpactDialog
      name="One-time Payment"
      usages={['1 eligible published fee structure']}
      canUpdateExisting
      requireReason
      onCancel={vi.fn()}
      onSave={onSave}
    />
  );

  const apply = screen.getByRole('button', { name: 'Create version and update existing uses' });
  expect(apply).toBeEnabled();
  fireEvent.click(apply);
  expect(onSave).not.toHaveBeenCalled();
  expect(screen.getByText('Enter a reason to update published uses.')).toBeVisible();
  fireEvent.change(screen.getByRole('textbox', { name: /reason for updating published uses/i }), {
    target: { value: '  Correct the published schedule.  ' },
  });
  fireEvent.click(apply);
  expect(onSave).toHaveBeenCalledWith(true, 'Correct the published schedule.');
});

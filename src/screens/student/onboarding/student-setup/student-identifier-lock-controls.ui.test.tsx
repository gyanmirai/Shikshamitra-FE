import type { ReactElement } from 'react';

import { it, vi, expect, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import StudentIdentifierLockControls from './student-identifier-lock-controls';

const mocks = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span data-icon="action" /> }));
vi.mock('src/redux/student/onboarding/student-onboarding-api', () => ({
  useSetStudentOnboardingIdentifierLockMutation: () => [mocks.save, { isLoading: false }],
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
    success: vi.fn(),
  },
}));
beforeEach(() => {
  mocks.save.mockReset();
  mocks.save.mockReturnValue({ unwrap: () => Promise.resolve() });
});
const renderControls = (element: ReactElement) =>
  render(<ThemeProvider theme={createTheme(defaultSettings)}>{element}</ThemeProvider>);

it.each([
  { isLocked: false, action: 'Lock', details: /next available number/i },
  { isLocked: true, action: 'Unlock', details: /numbering rules/i },
])('puts $action details behind a named help button', async ({ isLocked, action, details }) => {
  renderControls(
    <StudentIdentifierLockControls
      academicYearId="year"
      divisionId="5-a"
      identifierType="gr"
      isLocked={isLocked}
      canLock
      canUnlock
    />
  );
  fireEvent.click(screen.getByRole('button', { name: action }));
  const dialog = within(screen.getByRole('dialog', { name: `${action} GR Numbers` }));
  expect(dialog.queryByText(details)).not.toBeInTheDocument();
  expect(dialog.getByText('Applies to the entire division.')).toBeVisible();
  fireEvent.click(dialog.getByRole('button', { name: `${action} GR Numbers information` }));
  expect(await screen.findByRole('tooltip')).toHaveTextContent(details);
  if (isLocked) {
    const reason = dialog.getByRole('textbox', { name: /Unlock reason/i });
    expect(reason.tagName).toBe('TEXTAREA');
    expect(reason).toBeRequired();
  } else {
    expect(dialog.queryByRole('textbox')).not.toBeInTheDocument();
  }
});

it('preserves an unsaved unlock reason until staff explicitly discards it', async () => {
  renderControls(
    <StudentIdentifierLockControls
      academicYearId="year"
      divisionId="5-a"
      identifierType="gr"
      isLocked
      canLock
      canUnlock
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Unlock' }));
  fireEvent.change(screen.getByLabelText(/Unlock reason/), {
    target: { value: 'Correct historical assignment' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByRole('button', { name: 'Keep editing' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
  expect(screen.getByLabelText(/Unlock reason/)).toHaveValue('Correct historical assignment');
  expect(mocks.save).not.toHaveBeenCalled();
});
it('blocks duplicate lock submissions before the mutation loading state rerenders', async () => {
  let resolveSave!: () => void;
  mocks.save.mockReturnValue({
    unwrap: () =>
      new Promise<void>((resolve) => {
        resolveSave = resolve;
      }),
  });
  renderControls(
    <StudentIdentifierLockControls
      academicYearId="year"
      divisionId="5-a"
      identifierType="roll"
      isLocked={false}
      canLock
      canUnlock={false}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Lock' }));
  const confirm = within(screen.getByRole('dialog')).getByRole('button', { name: 'Lock' });
  fireEvent.click(confirm);
  await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce());
  fireEvent.click(confirm);
  await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce());
  resolveSave();
});
it('locks only the selected identifier for students in the selected Division', async () => {
  renderControls(
    <StudentIdentifierLockControls
      academicYearId="year"
      divisionId="5-a"
      identifierType="gr"
      isLocked={false}
      canLock
      canUnlock={false}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Lock' }));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lock' }));
  await waitFor(() =>
    expect(mocks.save).toHaveBeenCalledWith({
      academicYearId: 'year',
      divisionId: '5-a',
      identifierType: 'gr',
      isLocked: true,
      reason: undefined,
    })
  );
});
it('requires an unlock reason and respects the unlock permission', async () => {
  renderControls(
    <StudentIdentifierLockControls
      academicYearId="year"
      divisionId="5-a"
      identifierType="roll"
      isLocked
      canLock
      canUnlock
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Unlock' }));
  const confirm = within(screen.getByRole('dialog')).getByRole('button', { name: 'Unlock' });
  fireEvent.click(confirm);
  const validation = await screen.findByText('Unlock reason is required.');
  expect(validation.querySelector('svg, [data-icon]')).toBeNull();
  expect(mocks.save).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/Unlock reason/), {
    target: { value: 'Correct assigned Roll numbers' },
  });
  fireEvent.click(confirm);
  await waitFor(() =>
    expect(mocks.save).toHaveBeenCalledWith(
      expect.objectContaining({
        identifierType: 'roll',
        isLocked: false,
        reason: 'Correct assigned Roll numbers',
      })
    )
  );
});
it('disables Lock until the selected Division lock state is known', () => {
  renderControls(
    <StudentIdentifierLockControls
      academicYearId="year"
      divisionId="5-a"
      identifierType="gr"
      canLock
      canUnlock={false}
    />
  );
  expect(screen.getByRole('button', { name: 'Lock' })).toBeDisabled();
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
});
it.each(['gr', 'roll'] as const)(
  'disables %s Unlock without the server admin capability',
  (identifierType) => {
    renderControls(
      <StudentIdentifierLockControls
        academicYearId="year"
        divisionId="5-a"
        identifierType={identifierType}
        isLocked
        canLock
        canUnlock={false}
      />
    );
    expect(screen.getByRole('button', { name: 'Unlock' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Lock' })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  }
);

it.each(['gr', 'roll'] as const)(
  'shows a single red-outline %s action for the current Division lock state',
  (identifierType) => {
    const controls = (isLocked: boolean) => (
      <StudentIdentifierLockControls
        academicYearId="year"
        divisionId="5-a"
        identifierType={identifierType}
        isLocked={isLocked}
        canLock
        canUnlock
      />
    );
    const { rerender } = renderControls(controls(false));
    expect(screen.getByRole('button', { name: 'Lock' })).toHaveClass(
      'MuiButton-sizeSmall',
      'MuiButton-outlinedError'
    );
    expect(screen.queryByRole('button', { name: 'Unlock' })).not.toBeInTheDocument();
    rerender(<ThemeProvider theme={createTheme(defaultSettings)}>{controls(true)}</ThemeProvider>);
    expect(screen.queryByRole('button', { name: 'Lock' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unlock' })).toBeEnabled();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  }
);

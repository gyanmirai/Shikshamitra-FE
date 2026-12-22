import { useState } from 'react';
import { it, vi, expect, beforeEach } from 'vitest';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';

import { InviteDialog } from './invite-dialog';
import { copyToClipboard, showInviteEmailDeliveryToast } from './invite-delivery';

const state = vi.hoisted(() => ({ create: vi.fn(), error: vi.fn() }));
vi.mock('src/redux/session-cache', () => ({
  getAuthSessionCacheRevision: () => 1,
  isAuthSessionOwnerCurrent: () => true,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { error: state.error } }));
vi.mock('./invite-delivery', () => ({
  buildPublicLink: vi.fn(),
  copyToClipboard: vi.fn(),
  showInviteEmailDeliveryToast: vi.fn(),
}));
vi.mock('src/redux/hr/employeeOnboardingApi', () => ({
  useCreateEmployeeApplicationInviteMutation: () => [state.create],
}));
vi.mock('src/redux/academicOrganizationOptions/academicOrganizationOptionsApi', () => ({
  useGetAcademicOrganizationOptionsQuery: () => ({}),
}));
vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: (selector: (root: unknown) => unknown) =>
    selector({ globalState: {}, confirmPopup: { isChanges: false } }),
}));

function Host() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        New invite
      </button>
      <InviteDialog owner="school:operator" open={open} onClose={() => setOpen(false)} />
    </>
  );
}

const email = () => screen.getByRole('textbox', { name: /Email/ });
const button = (name: string) => screen.getByRole('button', { name });
const fillEmail = () => fireEvent.change(email(), { target: { value: 'invite@example.invalid' } });

let view: ReturnType<typeof render>;
beforeEach(() => {
  vi.clearAllMocks();
  view = render(<Host />);
});

it('keeps the draft on request and clears it only after confirmed discard', async () => {
  fillEmail();
  fireEvent.click(screen.getByRole('radio', { name: 'School-wide' }));
  fireEvent.click(button('Cancel'));
  fireEvent.click(button('Keep editing'));
  await waitFor(() => expect(email()).toHaveValue('invite@example.invalid'));
  expect(screen.getByRole('radio', { name: 'School-wide' })).toBeChecked();
  fireEvent.click(button('close'));
  fireEvent.click(button('Discard changes'));
  fireEvent.click(button('New invite'));
  expect(email()).toHaveValue('');
  expect(screen.getByRole('radio', { name: 'Decide later' })).toBeChecked();
  expect(button('Create link')).toBeDisabled();
  fireEvent.click(button('Cancel'));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(state.create).not.toHaveBeenCalled();
});

it('locks the draft during submission and preserves a failed invite for a single retry', async () => {
  const pending = Promise.withResolvers<never>();
  state.create.mockReturnValueOnce({ unwrap: () => pending.promise }).mockReturnValueOnce({
    unwrap: async () => ({ publicPath: '/synthetic', emailDeliverySucceeded: true }),
  });
  fillEmail();
  const create = button('Create link');
  fireEvent.click(create);
  fireEvent.click(create);
  expect(state.create).toHaveBeenCalledTimes(1);
  expect(email()).toBeDisabled();
  expect(button('Cancel')).toBeDisabled();
  expect(button('close')).toBeDisabled();
  await act(async () => pending.reject(new Error('Failed')));
  expect(state.error).toHaveBeenCalledOnce();
  expect(email()).toHaveValue('invite@example.invalid');
  fireEvent.click(button('Create link'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(state.create).toHaveBeenCalledTimes(2);
  fireEvent.click(button('New invite'));
  expect(email()).toHaveValue('');
});

it('ignores a new invitation arriving after the form closes', async () => {
  const pending = Promise.withResolvers<{ publicPath: string; emailDeliverySucceeded: boolean }>();
  state.create.mockReturnValueOnce({ unwrap: () => pending.promise });
  fillEmail();
  fireEvent.click(button('Create link'));
  expect(state.create).toHaveBeenCalledOnce();
  view.unmount();
  await act(async () =>
    pending.resolve({ publicPath: '/synthetic', emailDeliverySucceeded: true })
  );
  expect(copyToClipboard).not.toHaveBeenCalled();
  expect(showInviteEmailDeliveryToast).not.toHaveBeenCalled();
});

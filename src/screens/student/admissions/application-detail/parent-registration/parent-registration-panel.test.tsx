import { useState } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import { ParentRegistrationPanel } from './parent-registration-panel';

const state = vi.hoisted(() => ({
  send: vi.fn(),
  reactivate: vi.fn(),
  copyLink: vi.fn(),
  corrections: vi.fn(),
  apply: vi.fn(),
  revoke: vi.fn(),
  changeEmail: vi.fn(),
  retryDelivery: vi.fn(),
  loadHistory: vi.fn(),
  history: [] as any[] | undefined,
  historyLoading: false,
  historyFetching: false,
  historyError: false,
  historyOptions: { skip: true },
  contextRead: vi.fn(),
  toastError: vi.fn(),
  push: vi.fn(),
  context: {
    applicationId: 'app',
    concurrencyStamp: 'initial',
    recipients: [
      {
        relationship: 'mother',
        relationshipLabel: 'Mother',
        fullName: 'Saved Mother',
        email: 'saved@example.test',
        isMainContact: true,
        canSend: true,
      },
    ],
    request: null,
    canSend: true,
    canRequestCorrections: true,
    canRequestDocumentCorrections: true,
    canRevoke: false,
    canTakeover: false,
    canApply: false,
    canRetryDelivery: false,
    blockedReason: null,
    availableFields: [
      { code: 'NAME', label: 'Student name', allowedRecipientRelationships: ['mother'] },
    ],
    availableDocuments: [],
  } as any,
  failed: false,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));
vi.mock('src/components/three-dots-actions', () => ({
  default: function MockThreeDotsActions({ actions, moreLabel }: any) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          {moreLabel}
        </button>
        {open && actions({ popover: { onClose: () => setOpen(false) } })}
      </>
    );
  },
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { error: state.toastError, success: vi.fn() },
}));
vi.mock('src/components/custom-select', () => ({
  default: ({ label, options, value, onChange, multiple, disabled, helperText }: any) => (
    <label htmlFor={label}>
      {label}
      <select
        id={label}
        aria-label={label}
        multiple={multiple}
        value={value}
        disabled={disabled}
        onChange={(event) =>
          onChange(
            multiple
              ? Array.from(event.target.selectedOptions).map((option) => option.value)
              : event.target.value
          )
        }
      >
        {options.map((option: any) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {helperText && <span>{helperText}</span>}
    </label>
  ),
}));
vi.mock('src/components/customDialog', () => ({
  default: ({ open, title, children, formProps }: any) =>
    open ? (
      <form role="dialog" aria-label={title} noValidate onSubmit={formProps?.onSubmit}>
        {title}
        {children}
      </form>
    ) : null,
  DialogScrollContent: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('src/routes/hooks', () => ({
  useRouter: () => ({ push: state.push }),
}));
vi.mock('src/redux/student/admissions/admission-parent-registration-api', () => ({
  useGetParentRegistrationQuery: (...args: unknown[]) => {
    state.contextRead(...args);
    return {
      currentData: state.context,
      isError: state.failed,
      refetch: vi.fn(),
    };
  },
  useSendParentRegistrationMutation: () => [state.send, {}],
  useReactivateParentRegistrationMutation: () => [state.reactivate, {}],
  useCopyParentRegistrationLinkMutation: () => [state.copyLink, {}],
  useChangeParentRegistrationEmailMutation: () => [state.changeEmail, {}],
  useRevokeParentRegistrationMutation: () => [state.revoke, {}],
  useTakeoverParentRegistrationMutation: () => [vi.fn(), {}],
  useRequestParentRegistrationCorrectionsMutation: () => [state.corrections, {}],
  useApplyParentRegistrationMutation: () => [state.apply, {}],
  useRetryParentRegistrationDeliveryMutation: () => [state.retryDelivery, {}],
  useGetParentRegistrationEmailHistoryQuery: (_applicationId: string, options: any) => {
    state.historyOptions = options;
    return {
      currentData: state.historyError ? undefined : state.history,
      isLoading: state.historyLoading,
      isFetching: state.historyFetching,
      isError: state.historyError,
      refetch: state.loadHistory,
    };
  },
}));
const savedContact = { ...state.context.recipients[0] };

beforeEach(() => {
  vi.clearAllMocks();
  state.failed = false;
  state.history = [];
  state.historyLoading = false;
  state.historyFetching = false;
  state.historyError = false;
  state.historyOptions = { skip: true };
  state.context = {
    ...state.context,
    concurrencyStamp: 'initial',
    recipients: [{ ...savedContact }],
    request: null,
    canSend: true,
    canCopyLink: false,
    canCreateLink: false,
    canReactivate: false,
    canApply: false,
    canRevoke: false,
    canTakeover: false,
    canRetryDelivery: false,
    emailDeliveryBlockedReason: null,
  };
});
afterEach(() => vi.unstubAllGlobals());

function installInvitation(deliveryStatus = 'Sent') {
  const contact = { ...savedContact, canChangeEmail: true };
  state.context = {
    ...state.context,
    recipients: [contact],
    blockedReason: null,
    request: {
      id: 'request',
      purpose: 'initial',
      status: 'Invited',
      recipient: contact,
      expiresAt: '2026-11-11T12:00:00Z',
      deliveryStatus,
      deliveryError: null,
    },
  };
}

it('copies the active registration link without sending another email', async () => {
  installInvitation();
  state.context.canCopyLink = true;
  state.copyLink.mockReturnValue({ unwrap: async () => ({ copied: true }) });
  render(
    <ParentRegistrationPanel
      placement="header"
      applicationId="app"
      canView
      canManage
      currentValues={{}}
    />
  );
  expect(screen.getByText('Email sent')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await waitFor(() =>
    expect(state.copyLink).toHaveBeenCalledExactlyOnceWith({
      applicationId: 'app',
      input: {
        requestId: 'request',
        concurrencyStamp: 'initial',
        idempotencyKey: expect.any(String),
      },
    })
  );
  expect(state.send).not.toHaveBeenCalled();
});

it('shows the sent label while keeping Copy link disabled for a legacy invitation', () => {
  installInvitation();
  render(
    <ParentRegistrationPanel
      placement="header"
      applicationId="app"
      canView
      canManage
      currentValues={{}}
    />
  );

  expect(screen.getByText('Email sent')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Copy link' })).toBeDisabled();
  expect(state.copyLink).not.toHaveBeenCalled();
});

it.each(['NotSent', 'Pending', 'Sending', 'Failed', 'Unknown'])(
  'keeps the sent label hidden for %s',
  (status) => {
    installInvitation(status);
    render(
      <ParentRegistrationPanel
        placement="header"
        applicationId="app"
        canView
        canManage
        currentValues={{}}
      />
    );
    expect(screen.queryByText('Email sent')).toBeNull();
  }
);

it('creates a copy-only link with a saved recipient even when email delivery is unavailable', async () => {
  state.context.canCreateLink = true;
  state.context.emailDeliveryBlockedReason = 'Email is unavailable.';
  state.copyLink.mockReturnValue({ unwrap: async () => ({ copied: true }) });
  render(
    <ParentRegistrationPanel
      placement="header"
      applicationId="app"
      canView
      canManage
      currentValues={{}}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.queryByText(/parent completes the form/i)).not.toBeInTheDocument();
  expect(dialog.queryByText(/enter a whole number of days/i)).not.toBeInTheDocument();
  expect(dialog.queryByText(/estimated expiry/i)).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: /Link valid for/ }), {
    target: { value: '45' },
  });
  fireEvent.submit(screen.getByRole('dialog'));
  await waitFor(() =>
    expect(state.copyLink).toHaveBeenCalledExactlyOnceWith({
      applicationId: 'app',
      input: {
        recipientRelationship: 'mother',
        validityDays: 45,
        concurrencyStamp: 'initial',
        idempotencyKey: expect.any(String),
      },
    })
  );
  expect(state.send).not.toHaveBeenCalled();
});

it('sends the selected duration without the link validity helper text', async () => {
  state.send.mockReturnValue({ unwrap: async () => state.context });
  render(<ParentRegistrationPanel applicationId="app" canView canManage currentValues={{}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Send email' }));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.queryByText(/parent completes the form/i)).not.toBeInTheDocument();
  expect(dialog.queryByText(/enter a whole number of days/i)).not.toBeInTheDocument();
  expect(dialog.queryByText(/estimated expiry/i)).not.toBeInTheDocument();
  const contact = within(dialog.getByRole('region', { name: 'Parent Contact' }));
  const validity = contact.getByRole('textbox', { name: 'Link valid for (days)' });
  expect(validity).toHaveValue('7');
  expect(dialog.getByText('days')).toBeVisible();

  fireEvent.change(validity, { target: { value: '1' } });
  fireEvent.click(dialog.getByRole('button', { name: 'Send link' }));
  await waitFor(() =>
    expect(state.send).toHaveBeenCalledExactlyOnceWith({
      applicationId: 'app',
      input: {
        recipientRelationship: 'mother',
        validityDays: 1,
        concurrencyStamp: 'initial',
        idempotencyKey: expect.any(String),
      },
    })
  );
});

it.each(['', '0', '-1', '1.5', '3000000', '9007199254740992'])(
  'rejects invalid Registration link validity %j',
  async (value) => {
    render(<ParentRegistrationPanel applicationId="app" canView canManage currentValues={{}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Send email' }));
    const validity = screen.getByRole('textbox', { name: /Link valid for/ });
    fireEvent.change(validity, { target: { value } });
    fireEvent.submit(screen.getByRole('dialog'));
    expect(
      await screen.findByText(
        'Enter a positive whole number of days within the supported date range.'
      )
    ).toBeVisible();
    expect(validity).toHaveFocus();
    expect(state.send).not.toHaveBeenCalled();
  }
);

it('keeps the Reactivate dialog focused on validity and retains the command key after an uncertain response', async () => {
  installInvitation();
  state.context.request.status = 'Expired';
  state.context.canReactivate = true;
  state.context.emailDeliveryBlockedReason = 'Email is unavailable.';
  state.reactivate
    .mockReturnValueOnce({
      unwrap: async () => {
        throw Object.assign(new Error('Network unavailable'), { status: 'FETCH_ERROR' });
      },
    })
    .mockReturnValueOnce({ unwrap: async () => state.context });
  render(<ParentRegistrationPanel applicationId="app" canView canManage currentValues={{}} />);

  fireEvent.click(screen.getByRole('button', { name: 'Reactivate link' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).queryByText('Link expired')).not.toBeInTheDocument();
  expect(
    within(dialog).queryByText(/same link.*saved answers.*share the link separately/i)
  ).not.toBeInTheDocument();
  expect(within(dialog).queryByText(/estimated expiry/i)).not.toBeInTheDocument();
  expect(within(dialog).getByText('days')).toBeVisible();
  const validity = within(dialog).getByRole('textbox', { name: /Link valid for/ });
  fireEvent.change(validity, { target: { value: '12' } });
  const submit = within(dialog).getByRole('button', { name: 'Reactivate link' });
  fireEvent.click(submit);
  await waitFor(() => expect(state.toastError).toHaveBeenCalled());
  expect(validity).toHaveValue('12');
  fireEvent.click(submit);
  await waitFor(() => expect(state.reactivate).toHaveBeenCalledTimes(2));
  expect(state.reactivate.mock.calls[0][0]).toEqual({
    applicationId: 'app',
    input: {
      requestId: 'request',
      validityDays: 12,
      concurrencyStamp: 'initial',
      idempotencyKey: expect.any(String),
    },
  });
  expect(state.reactivate.mock.calls[1][0]).toEqual(state.reactivate.mock.calls[0][0]);
  expect(state.send).not.toHaveBeenCalled();
  expect(state.copyLink).not.toHaveBeenCalled();
});

it('keeps Print, Refresh and one link menu in the header and groups existing actions inside it', () => {
  installInvitation();
  state.context.request.status = 'Expired';
  state.context.canReactivate = true;
  state.context.canCopyLink = true;
  state.context.canSend = true;
  state.context.canRevoke = true;
  state.context.canTakeover = true;
  state.context.canApply = true;
  state.context.recipients[0].canChangeEmail = true;
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <ParentRegistrationPanel
        applicationId="app"
        canView
        canManage
        placement="header"
        currentValues={{}}
        formActions={{
          print: <button type="button">Print</button>,
          refresh: <button type="button">Refresh</button>,
        }}
      />
    </ThemeProvider>
  );

  const toolbar = screen.getByRole('group', { name: 'Registration form actions' });
  expect(
    within(toolbar)
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label') ?? button.textContent)
  ).toEqual(['Print', 'Refresh', 'Registration link actions']);
  fireEvent.click(within(toolbar).getByRole('button', { name: 'Registration link actions' }));
  [
    'Reactivate link',
    'Copy link',
    'Send email',
    'Update email',
    'Email history',
    'Review parent corrections',
    'Revoke link',
    'Take over',
  ].forEach((name) => {
    expect(screen.getByRole('menuitem', { name })).toBeVisible();
  });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Reactivate link' }));
  expect(
    within(screen.getByRole('dialog')).getByRole('textbox', { name: /link valid for/i })
  ).toBeVisible();
});

it('requires clean Registration edits and current link eligibility to reactivate', async () => {
  installInvitation();
  state.context.request.status = 'Expired';
  const panel = (dirty = false) => (
    <ParentRegistrationPanel
      applicationId="app"
      canView
      canManage
      dirty={dirty}
      currentValues={{}}
    />
  );
  const { rerender } = render(panel());
  expect(screen.queryByRole('button', { name: 'Reactivate link' })).not.toBeInTheDocument();
  state.context = { ...state.context, canReactivate: true };
  rerender(panel(true));
  expect(screen.getByRole('button', { name: 'Reactivate link' })).toBeDisabled();
  rerender(panel());
  fireEvent.click(screen.getByRole('button', { name: 'Reactivate link' }));
  state.context = { ...state.context, canReactivate: false };
  rerender(panel());
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByRole('button', { name: 'Reactivate link' })).toBeDisabled();
  await act(async () => fireEvent.submit(dialog));
  expect(state.reactivate).not.toHaveBeenCalled();
});

it('groups the invited contact once and keeps provider acceptance in optional help', () => {
  installInvitation();
  render(<ParentRegistrationPanel applicationId="app" canView canManage currentValues={{}} />);
  expect(screen.getByRole('button', { name: 'Send email' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Email history' })).toBeVisible();
  expect(screen.queryByText('Parent Registration')).not.toBeInTheDocument();
  expect(screen.queryByText('saved@example.test')).not.toBeInTheDocument();
});

it('uses one existing context reader and one toolbar when placed in the applicant header', () => {
  installInvitation();
  const inline = render(
    <ParentRegistrationPanel applicationId="app" canView canManage currentValues={{}} />
  );
  const reads = state.contextRead.mock.calls.length;
  expect(reads).toBeGreaterThan(0);
  inline.unmount();
  state.contextRead.mockClear();
  render(
    <ParentRegistrationPanel
      placement="header"
      applicationId="app"
      canView
      canManage
      currentValues={{}}
    />
  );
  expect(state.contextRead).toHaveBeenCalledTimes(reads);
  expect(screen.getAllByRole('button', { name: 'Send email' })).toHaveLength(1);
  expect(screen.getAllByRole('button', { name: 'Email history' })).toHaveLength(1);
  expect(state.historyOptions.skip).toBe(true);
});

it.each(['view', 'manage', 'disabled', 'dirty'] as const)(
  'keeps the header toolbar within its existing %s boundary',
  (blocker) => {
    installInvitation();
    state.context.canCopyLink = true;
    render(
      <ParentRegistrationPanel
        placement="header"
        applicationId="app"
        canView={blocker !== 'view'}
        canManage={blocker !== 'manage'}
        disabled={blocker === 'disabled'}
        dirty={blocker === 'dirty'}
        currentValues={{}}
      />
    );
    if (blocker === 'view' || blocker === 'manage') {
      expect(screen.queryByRole('button', { name: 'Send email' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Copy link' })).not.toBeInTheDocument();
    } else {
      expect(screen.getByRole('button', { name: 'Send email' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Copy link' })).toBeDisabled();
      fireEvent.click(screen.getByRole('button', { name: 'Send email' }));
    }
    expect(screen.queryByText(/save your current form edits/i)).not.toBeInTheDocument();
    if (blocker === 'view')
      expect(screen.queryByRole('button', { name: 'Email history' })).not.toBeInTheDocument();
    else expect(screen.getByRole('button', { name: 'Email history' })).toBeVisible();
    expect(state.send).not.toHaveBeenCalled();
    expect(state.copyLink).not.toHaveBeenCalled();
    expect(state.changeEmail).not.toHaveBeenCalled();
  }
);

it.each(['inline', 'header'] as const)(
  'shows a send action without a registration card and opens recorded email history in a drawer (%s)',
  async (placement) => {
    installInvitation();
    state.history = [
      {
        registrationId: 'request',
        purpose: 'initial',
        linkStatus: 'Invited',
        recipientName: 'Saved Mother',
        recipientRelationship: 'mother',
        recipientRelationshipLabel: 'Mother',
        recipientEmail: 'saved@example.test',
        expiresAt: '2026-11-11T12:00:00Z',
        attempts: [
          {
            status: 'Sent',
            attemptNumber: 1,
            attemptedAt: '2026-11-04T12:00:00Z',
            destination: 'saved@example.test',
            safeMessage: null,
          },
        ],
      },
    ];
    render(
      <ParentRegistrationPanel
        placement={placement}
        applicationId="app"
        canView
        canManage
        currentValues={{}}
      />
    );

    expect(screen.queryByText('Parent Registration')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send email' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Email history' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Email history' }));
    const history = await screen.findByRole('dialog', { name: 'Email History' });
    expect(history).toBeVisible();
    expect(screen.getByText(/Link expires/)).toHaveTextContent('11/11/2026');
    expect(screen.getByText(/04\/11\/2026/)).toBeVisible();
    expect(screen.getByText('saved@example.test')).toBeVisible();
    expect(
      screen.getByText('Accepted by the email sender. Inbox delivery is not confirmed.')
    ).toBeVisible();
    expect(state.historyOptions.skip).toBe(false);
    expect(within(history).queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
    fireEvent.click(within(history).getByRole('button', { name: 'Close email history' }));
    await waitFor(() => expect(history).not.toBeVisible());
  }
);

it('shows an accurate empty state when history has no recorded link attempts', () => {
  installInvitation('Pending');
  render(<ParentRegistrationPanel applicationId="app" canView canManage currentValues={{}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Email history' }));
  expect(screen.getByText('No email history yet')).toBeVisible();
});

it('shows loading instead of empty history while reopening fetch has no current data', () => {
  installInvitation();
  state.history = undefined;
  state.historyFetching = true;
  const view = () => (
    <ParentRegistrationPanel
      placement="header"
      applicationId="app"
      canView
      canManage
      currentValues={{}}
    />
  );
  const { rerender } = render(view());
  fireEvent.click(screen.getByRole('button', { name: 'Email history' }));
  expect(screen.getByLabelText('Loading email history')).toBeVisible();
  expect(screen.queryByText('No email history yet')).not.toBeInTheDocument();

  state.historyFetching = false;
  state.history = [];
  rerender(view());
  expect(screen.queryByLabelText('Loading email history')).not.toBeInTheDocument();
  expect(screen.getByText('No email history yet')).toBeVisible();
});

it('keeps the history drawer recoverable when its read request fails', () => {
  installInvitation();
  state.historyError = true;
  render(<ParentRegistrationPanel applicationId="app" canView canManage currentValues={{}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Email history' }));
  expect(screen.getByText('Email history could not be loaded.')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(state.loadHistory).toHaveBeenCalledOnce();
});

it.each(['inline', 'header'] as const)(
  'keeps one update action and lets staff choose the saved adult inside the dialog (%s)',
  (placement) => {
    installInvitation();
    state.context.recipients.push({
      ...state.context.recipients[0],
      relationship: 'father',
      relationshipLabel: 'Father',
      fullName: 'Saved Father',
      email: 'father@example.test',
    });
    render(
      <ParentRegistrationPanel
        placement={placement}
        applicationId="app"
        canView
        canManage
        currentValues={{}}
      />
    );
    expect(screen.getAllByRole('button', { name: 'Update email' })).toHaveLength(1);
    expect(
      screen.queryByRole('button', { name: 'More parent registration actions' })
    ).not.toBeInTheDocument();
    expect(screen.queryByText('saved@example.test')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Update email' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Parent contact' }), {
      target: { value: 'father' },
    });
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveValue('father@example.test');
  }
);

it('keeps Print and Refresh outside link actions even when parent status is unavailable', () => {
  installInvitation();
  const panel = () => (
    <ParentRegistrationPanel
      placement="header"
      applicationId="app"
      canView
      canManage
      currentValues={{}}
      formActions={{
        print: <button type="button">Print</button>,
        refresh: <button type="button">Refresh</button>,
      }}
    />
  );
  const { rerender } = render(panel());
  const toolbar = within(screen.getByRole('group', { name: 'Registration form actions' }));
  expect(toolbar.getByRole('button', { name: 'Registration link actions' })).toBeVisible();
  const print = toolbar.getByRole('button', { name: 'Print' });
  const refresh = toolbar.getByRole('button', { name: 'Refresh' });

  state.failed = true;
  rerender(panel());
  expect(
    screen.queryByRole('button', { name: 'Registration link actions' })
  ).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Print' })).toBe(print);
  expect(screen.getByRole('button', { name: 'Refresh' })).toBe(refresh);
});

it('keeps failed delivery guidance visible and preserves the single retry action', () => {
  installInvitation('Failed');
  state.context.canRetryDelivery = true;
  state.context.request.deliveryError = 'The email sender rejected this invitation.';
  render(<ParentRegistrationPanel applicationId="app" canView canManage currentValues={{}} />);
  expect(screen.getByText('The email sender rejected this invitation.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Send email' })).toBeEnabled();
  expect(
    screen.queryByRole('button', { name: 'Resend registration link' })
  ).not.toBeInTheDocument();
});

it.each(['inline', 'header'] as const)(
  'preserves the historical invitation recipient when the saved contact has changed (%s)',
  (placement) => {
    installInvitation();
    state.context.recipients = [
      { ...state.context.recipients[0], fullName: 'Current Mother', email: 'current@example.test' },
    ];
    render(
      <ParentRegistrationPanel
        placement={placement}
        applicationId="app"
        canView
        canManage={false}
        currentValues={{}}
      />
    );
    expect(screen.getByRole('button', { name: 'Email history' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Change email' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send email' })).not.toBeInTheDocument();
  }
);

it('explains the missing parent contact without inventing a send capability', () => {
  state.context.recipients = [];
  state.context.canSend = false;
  render(<ParentRegistrationPanel applicationId="app" canView canManage currentValues={{}} />);
  expect(screen.getByText(/Save a parent contact with an email address/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Send email' })).not.toBeInTheDocument();
});

it('moves registration prerequisites from the toolbar into the link tooltip and menu', async () => {
  state.context.recipients = [];
  state.context.canSend = false;
  const stageHint = 'The Registration Form must be the current stage.';
  state.context.blockedReason = stageHint;
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <ParentRegistrationPanel
        applicationId="app"
        placement="header"
        canView
        canManage
        currentValues={{}}
        formActions={{
          print: <button type="button">Print</button>,
          refresh: <button type="button">Refresh</button>,
        }}
      />
    </ThemeProvider>
  );

  expect(screen.queryByText(stageHint)).not.toBeInTheDocument();
  expect(screen.queryByText(/Save a parent contact with an email address/)).not.toBeInTheDocument();
  const link = screen.getByRole('button', { name: 'Registration link actions' });
  fireEvent.mouseOver(link);
  const tooltip = await screen.findByRole('tooltip');
  expect(tooltip).toHaveTextContent(stageHint);
  expect(tooltip).toHaveTextContent('Save a parent contact with an email address');
  fireEvent.click(link);
  const menu = screen.getByRole('menu', { name: 'Registration link actions' });
  expect(menu).toHaveTextContent(stageHint);
  expect(within(menu).queryByRole('menuitem', { name: 'Send email' })).not.toBeInTheDocument();
});

it.each(['email', 'documents'] as const)('guards browser Back while editing parent %s', (mode) => {
  state.context.recipients = [{ ...state.context.recipients[0], canChangeEmail: true }];
  state.context.availableDocuments = [
    { stageInstanceId: 'docs', code: 'BIRTH', name: 'Birth certificate' },
  ];
  const navigation = new EventTarget() as EventTarget & { traverseTo: ReturnType<typeof vi.fn> };
  navigation.traverseTo = vi.fn().mockReturnValue({ finished: Promise.resolve() });
  vi.stubGlobal('navigation', navigation);
  render(
    <ParentRegistrationPanel
      applicationId="app"
      canView
      canManage
      currentValues={{}}
      documentStageId={mode === 'documents' ? 'docs' : undefined}
    />
  );
  fireEvent.click(
    screen.getByRole('button', {
      name: mode === 'email' ? 'Update email' : 'Request parent documents',
    })
  );
  const input = screen.getByRole('textbox', {
    name: mode === 'email' ? 'Email' : /Instructions for the parent/,
  });
  const entered = mode === 'email' ? 'unsaved@example.test' : 'Please upload a clearer copy.';
  fireEvent.change(input, { target: { value: entered } });
  const back = () => {
    const event = new Event('navigate', { cancelable: true });
    Object.assign(event, {
      navigationType: 'traverse',
      destination: { key: 'previous-entry', url: `${window.location.origin}/previous` },
    });
    act(() => {
      navigation.dispatchEvent(event);
    });
    return event;
  };
  expect(back().defaultPrevented).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
  expect(input).toHaveValue(entered);
  expect(navigation.traverseTo).not.toHaveBeenCalled();
  expect(back().defaultPrevented).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
  expect(navigation.traverseTo).toHaveBeenCalledExactlyOnceWith('previous-entry');
  expect(state.changeEmail).not.toHaveBeenCalled();
  expect(state.corrections).not.toHaveBeenCalled();
});
it('keeps email setup failure visible and blocks sending or retry without locking staff contact edits', () => {
  state.context.emailDeliveryBlockedReason = 'Enable an Email provider in Communication settings.';
  state.context.canRetryDelivery = true;
  state.context.recipients = [{ ...state.context.recipients[0], canChangeEmail: true }];
  render(<ParentRegistrationPanel applicationId="app" canView canManage currentValues={{}} />);
  expect(screen.getByText('Enable an Email provider in Communication settings.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Send email' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Update email' })).toBeEnabled();
});
it('prioritizes retry and keeps resend and access maintenance in the shared overflow menu', () => {
  state.context.canRetryDelivery = true;
  state.context.canRevoke = true;
  state.context.canTakeover = true;
  render(<ParentRegistrationPanel applicationId="app" canView canManage currentValues={{}} />);
  expect(screen.getByRole('button', { name: 'Send email' })).toBeEnabled();
  expect(
    screen.queryByRole('button', { name: 'Resend registration link' })
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('menuitem', { name: 'Revoke link' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'More parent registration actions' }));
  expect(screen.getByRole('menuitem', { name: 'Send a new link' })).toBeVisible();
  expect(screen.getByRole('menuitem', { name: 'Revoke link' })).toBeVisible();
  expect(screen.getByRole('menuitem', { name: 'Take over' })).toBeVisible();
});

it('retries delivery without editing or extending the existing link', async () => {
  installInvitation('Failed');
  state.context.canRetryDelivery = true;
  state.retryDelivery.mockReturnValue({ unwrap: async () => state.context });
  render(<ParentRegistrationPanel applicationId="app" canView canManage currentValues={{}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Send email' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).queryByRole('textbox', { name: /Link valid for/ })).not.toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Retry delivery' }));
  await waitFor(() =>
    expect(state.retryDelivery).toHaveBeenCalledExactlyOnceWith({
      applicationId: 'app',
      input: { concurrencyStamp: 'initial', idempotencyKey: expect.any(String) },
    })
  );
  expect(state.send).not.toHaveBeenCalled();
});
it.each(['inline', 'header'] as const)(
  'sends only the saved recipient and retains the command key on uncertain retry (%s)',
  async (placement) => {
    state.failed = false;
    state.send.mockReturnValue({
      unwrap: async () => {
        throw Object.assign(new Error('Network unavailable'), { status: 'FETCH_ERROR' });
      },
    });
    render(
      <ParentRegistrationPanel
        placement={placement}
        applicationId="app"
        canView
        canManage
        currentValues={{}}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Send email' }));
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveValue('saved@example.test');
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveAttribute('readonly');
    fireEvent.click(screen.getByRole('button', { name: 'Send link' }));
    await waitFor(() => expect(state.send).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(state.toastError).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Send link' }));
    await waitFor(() => expect(state.send).toHaveBeenCalledTimes(2));
    expect(state.send.mock.calls[1][0]).toEqual(state.send.mock.calls[0][0]);
    expect(state.send.mock.calls[0][0].input).toMatchObject({
      recipientRelationship: 'mother',
      concurrencyStamp: 'initial',
    });
    expect(state.send.mock.calls[0][0].input).not.toHaveProperty('email');
  }
);
it('keeps an optional status failure scoped to parent controls', () => {
  state.failed = true;
  render(<ParentRegistrationPanel applicationId="app" canView canManage currentValues={{}} />);
  expect(state.toastError).toHaveBeenCalled();
  expect(screen.queryByText(/Parent registration status is unavailable/)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Retry status' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Send email' })).not.toBeInTheDocument();
});
it('shows the saved parent email without offering answer-correction requests in Registration', () => {
  render(<ParentRegistrationPanel applicationId="app" canView canManage currentValues={{}} />);
  expect(screen.getByRole('button', { name: 'Send email' })).toBeVisible();
  expect(screen.queryByText('saved@example.test')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Request corrections' })).not.toBeInTheDocument();
  expect(screen.queryByText('Documents to replace')).not.toBeInTheDocument();
});
it('saves an authorized parent email explicitly without sending an invitation', async () => {
  state.context.recipients = [{ ...state.context.recipients[0], canChangeEmail: true }];
  state.changeEmail.mockReturnValue({ unwrap: async () => state.context });
  render(<ParentRegistrationPanel applicationId="app" canView canManage currentValues={{}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Update email' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Update Email' }));
  expect(dialog.queryByText(/saving closes the existing parent link/i)).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), {
    target: { value: 'changed@example.test' },
  });
  fireEvent.click(dialog.getByRole('button', { name: 'Update email' }));
  await waitFor(() => expect(state.changeEmail).toHaveBeenCalledOnce());
  expect(state.changeEmail.mock.calls[0][0].input).toMatchObject({
    email: 'changed@example.test',
    expectedEmail: 'saved@example.test',
    recipientRelationship: 'mother',
    concurrencyStamp: 'initial',
  });
  expect(state.send).not.toHaveBeenCalled();
});
it('ignores unchanged email in the submit control and native form submission', async () => {
  state.context.recipients = [{ ...state.context.recipients[0], canChangeEmail: true }];
  state.changeEmail.mockReturnValue({ unwrap: async () => state.context });
  render(<ParentRegistrationPanel applicationId="app" canView canManage currentValues={{}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Update email' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Update Email' }));
  const email = dialog.getByRole('textbox', { name: 'Email' });
  const submit = dialog.getByRole('button', { name: 'Update email' });
  expect(submit).toBeDisabled();
  fireEvent.change(email, { target: { value: '  SAVED@EXAMPLE.TEST  ' } });
  expect(submit).toBeDisabled();
  await act(async () => {
    fireEvent.submit(email.closest('form')!);
  });
  expect(state.changeEmail).not.toHaveBeenCalled();
  expect(state.send).not.toHaveBeenCalled();
  fireEvent.change(email, { target: { value: 'actually-new@example.test' } });
  expect(submit).toBeEnabled();
});

it.each(['inline', 'header'] as const)(
  'honors email capability and saved-form prerequisite (%s)',
  (placement) => {
    state.context.recipients = [{ ...state.context.recipients[0], canChangeEmail: false }];
    const { rerender } = render(
      <ParentRegistrationPanel
        placement={placement}
        applicationId="app"
        canView
        canManage
        currentValues={{}}
      />
    );
    expect(screen.queryByRole('button', { name: 'Update email' })).not.toBeInTheDocument();
    state.context.recipients = [{ ...state.context.recipients[0], canChangeEmail: true }];
    rerender(
      <ParentRegistrationPanel
        placement={placement}
        applicationId="app"
        canView
        canManage
        dirty
        currentValues={{}}
      />
    );
    expect(screen.getByRole('button', { name: 'Update email' })).toBeDisabled();
  }
);

it('retains changed email and locks a conflicting save without sending', async () => {
  state.context.recipients = [{ ...state.context.recipients[0], canChangeEmail: true }];
  state.changeEmail.mockReturnValue({
    unwrap: async () => {
      throw Object.assign(new Error('The application changed.'), { status: 409 });
    },
  });
  render(<ParentRegistrationPanel applicationId="app" canView canManage currentValues={{}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Update email' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Update Email' }));
  fireEvent.change(dialog.getByRole('textbox', { name: 'Email' }), {
    target: { value: 'kept@example.test' },
  });
  fireEvent.click(dialog.getByRole('button', { name: 'Update email' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('The application changed.');
  expect(dialog.getByRole('textbox', { name: 'Email' })).toHaveValue('kept@example.test');
  expect(dialog.getByRole('button', { name: 'Update email' })).toBeDisabled();
  expect(state.send).not.toHaveBeenCalled();
});
it('requests only documents from the selected document stage', async () => {
  state.context.availableDocuments = [
    { stageInstanceId: 'docs', code: 'BIRTH', name: 'Birth certificate' },
    { stageInstanceId: 'other', code: 'ADDRESS', name: 'Address proof' },
  ];
  state.corrections.mockReturnValue({ unwrap: async () => state.context });
  render(
    <ParentRegistrationPanel
      applicationId="app"
      canView
      canManage
      currentValues={{}}
      documentStageId="docs"
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Request parent documents' }));
  const submit = screen.getByRole('button', { name: 'Submit' });
  fireEvent.click(submit);
  await screen.findByText('Give a reason for these corrections.');
  expect(state.corrections).not.toHaveBeenCalled();
  expect(screen.queryByLabelText('Answers to correct')).not.toBeInTheDocument();
  expect(screen.queryByRole('option', { name: 'Address proof' })).not.toBeInTheDocument();
  const choice = screen.getByRole('listbox', { name: 'Documents to replace' }) as HTMLSelectElement;
  choice.options[0].selected = true;
  fireEvent.change(choice);
  fireEvent.change(screen.getByRole('textbox', { name: /Instructions for the parent/ }), {
    target: { value: 'Please correct the spelling.' },
  });
  fireEvent.click(submit);
  await waitFor(() => expect(state.corrections).toHaveBeenCalledOnce());
  expect(state.corrections.mock.calls[0][0].input).toMatchObject({
    recipientRelationship: 'mother',
    fieldCodes: [],
    documents: [{ stageInstanceId: 'docs', requirementCode: 'BIRTH' }],
    notes: 'Please correct the spelling.',
    concurrencyStamp: 'initial',
  });
});
it('explains blocked delivery beside the Documents-stage request action', () => {
  state.context.emailDeliveryBlockedReason = 'The configured Email provider is disabled.';
  state.context.availableDocuments = [
    { stageInstanceId: 'docs', code: 'BIRTH', name: 'Birth certificate' },
  ];
  render(
    <ParentRegistrationPanel
      applicationId="app"
      canView
      canManage
      currentValues={{}}
      documentStageId="docs"
    />
  );
  expect(screen.getByRole('status')).toHaveTextContent(
    'The configured Email provider is disabled.'
  );
  expect(screen.getByRole('button', { name: 'Request parent documents' })).toBeDisabled();
});
it('compares a proposal with current saved answers and applies only through the staff command', async () => {
  state.context = {
    ...state.context,
    canApply: true,
    request: {
      id: 'r',
      purpose: 'correction',
      status: 'ReadyForReview',
      recipient: state.context.recipients[0],
      expiresAt: '2026-11-11T12:00:00Z',
      deliveryStatus: 'Sent',
      proposedValues: [{ fieldCode: 'NAME', valueJson: '"Proposed name"' }],
      fieldCodes: ['NAME'],
      documents: [],
    },
  };
  state.apply.mockReturnValue({ unwrap: async () => state.context });
  render(
    <ParentRegistrationPanel
      applicationId="app"
      canView
      canManage
      currentValues={{ NAME: 'Current name' }}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'More parent registration actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Review parent corrections' }));
  expect(screen.getByText('Current: Current name')).toBeVisible();
  expect(screen.getByText('Proposed: Proposed name')).toBeVisible();
  fireEvent.change(screen.getByRole('textbox', { name: /Correction reason/ }), {
    target: { value: 'Verified parent correction.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Apply corrections' }));
  await waitFor(() => expect(state.apply).toHaveBeenCalledOnce());
  expect(state.apply.mock.calls[0][0].input).toMatchObject({
    concurrencyStamp: 'initial',
    reason: 'Verified parent correction.',
  });
  expect(state.send).not.toHaveBeenCalled();
});

it('refreshes staff answers only when newly saved parent progress is observed', () => {
  const onProgressChange = vi.fn();
  const { rerender } = render(
    <ParentRegistrationPanel
      applicationId="app"
      canView
      canManage
      currentValues={{}}
      onProgressChange={onProgressChange}
    />
  );
  expect(onProgressChange).not.toHaveBeenCalled();
  state.context = {
    ...state.context,
    request: {
      id: 'request',
      status: 'InProgress',
      recipient: state.context.recipients[0],
      deliveryStatus: 'Sent',
      expiresAt: '2026-11-11T12:00:00Z',
      lastSavedAt: '2026-11-04T12:00:00Z',
    },
  };
  rerender(
    <ParentRegistrationPanel
      applicationId="app"
      canView
      canManage
      currentValues={{}}
      onProgressChange={onProgressChange}
    />
  );
  expect(onProgressChange).toHaveBeenCalledOnce();
  rerender(
    <ParentRegistrationPanel
      applicationId="app"
      canView
      canManage
      currentValues={{}}
      onProgressChange={onProgressChange}
    />
  );
  expect(onProgressChange).toHaveBeenCalledOnce();
});

import type { ComponentProps } from 'react';
import type {
  StudentCredentialsRecipient,
  StudentCredentialsWorkspace,
} from 'src/redux/student/onboarding/student-onboarding-types';

import { createRef } from 'react';
import { vi, it, expect, beforeEach } from 'vitest';
import { shikshaMitraToast } from 'src/components/toast';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import { studentOnboardingTestData } from './student-onboarding-test-fixtures';
import StudentOnboardingPortalAccounts from './student-onboarding-portal-accounts';

import type { StudentOnboardingItem } from './student-onboarding-model';
import type {
  StudentCredentialSendSummary,
  StudentOnboardingPortalAccountsHandle,
} from './student-onboarding-portal-accounts';

const mocks = vi.hoisted(() => ({
  query: {
    data: undefined as StudentCredentialsWorkspace | undefined,
    currentData: undefined as StudentCredentialsWorkspace | undefined,
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  },
  permissions: [] as { name: string; isGranted: boolean }[],
  recordChanges: [] as {
    id: string;
    studentId: string;
    section: string;
    status: string;
    payloadMasked?: boolean;
    familyEmailRelationships?: string[];
  }[],
  recordChangesQuery: vi.fn(),
  send: vi.fn(),
  link: vi.fn(),
  success: vi.fn(),
  sending: false,
  legacyAccounts: vi.fn(),
  legacyHandoffs: vi.fn(),
  legacyEmails: vi.fn(),
}));

vi.mock('react-redux', () => ({
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({ auth: { permissions: mocks.permissions } }),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden /> }));
vi.mock('./student-credential-profile-email-dialog', () => ({
  default: ({
    recipient,
    onClose,
  }: {
    recipient: StudentCredentialsRecipient;
    onClose: () => void;
  }) => (
    <div role="dialog" aria-label={`Edit ${recipient.relationship} email`}>
      <button type="button" onClick={onClose}>
        Close email editor
      </button>
    </div>
  ),
}));
vi.mock('./student-app-access-dialog', () => ({
  default: ({ caseId, onClose }: { caseId: string; onClose: () => void }) => (
    <div role="dialog" aria-label={`Enable Student ${caseId}`}>
      <button type="button" onClick={onClose}>
        Close access editor
      </button>
    </div>
  ),
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
    success: mocks.success,
  },
}));
vi.mock('src/components/custom-select', () => ({
  default: ({
    label,
    value,
    options,
    onChange,
    onBlur,
    disabled,
    helperText,
  }: {
    label: string;
    value: string;
    options: { value: string; label: string }[];
    onChange: (value: string) => void;
    onBlur?: () => void;
    disabled?: boolean;
    helperText?: string;
  }) => (
    <label htmlFor={`mock-${label.replace(/\s/g, '-')}`}>
      {label}
      <select
        id={`mock-${label.replace(/\s/g, '-')}`}
        aria-label={label}
        value={value}
        disabled={disabled}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="" />
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {helperText && <span>{helperText}</span>}
    </label>
  ),
}));
vi.mock('src/redux/student/records/student-record-changes-api', () => ({
  useGetStudentRecordChangesQuery: (query: unknown) => {
    mocks.recordChangesQuery(query);
    return { currentData: { items: mocks.recordChanges } };
  },
}));
vi.mock('src/screens/student/studentProfile/student-record-review-dialog', () => ({
  StudentRecordReviewDialog: ({
    requestId,
    studentId,
  }: {
    requestId: string;
    studentId: string;
  }) => (
    <div role="dialog" aria-label="Review email correction">
      {studentId} · {requestId}
    </div>
  ),
}));
vi.mock('src/screens/student/studentProfile/guardian-profile-email-dialog', () => ({
  default: ({
    onClose,
    onSaved,
  }: {
    onClose: () => void;
    onSaved: (change: { id: string; status: string }) => void;
  }) => (
    <div role="dialog" aria-label="Correct Guardian Profile Email">
      <button
        type="button"
        onClick={() => {
          onSaved({ id: 'correction-1', status: 'Pending' });
          onClose();
        }}
      >
        Submit Correction
      </button>
    </div>
  ),
}));
vi.mock('src/redux/student/onboarding/student-onboarding-api', () => ({
  useGetStudentOnboardingCredentialsQuery: () => mocks.query,
  useSendStudentOnboardingCredentialsMutation: () => [mocks.send, { isLoading: mocks.sending }],
  useRetryStudentOnboardingParentSetupMutation: () => [vi.fn(), { isLoading: false }],
  useLinkStudentOnboardingParentMutation: () => [mocks.link, { isLoading: false }],
  useGetStudentPortalAccountsQuery: mocks.legacyAccounts,
  useGetStudentOnboardingServiceHandoffsQuery: mocks.legacyHandoffs,
  useGetStudentCredentialEmailsQuery: mocks.legacyEmails,
}));

const student: StudentOnboardingItem = {
  ...studentOnboardingTestData[0],
  id: 'case-1',
  studentId: 'student-1',
  studentName: 'Jay Patel',
  applicationNumber: 'APP-2026-8',
  studentEnrollmentId: 'enrollment-1',
  backendStatus: 3,
  concurrencyStamp: 'list-stamp',
  readinessItems: [],
};
const studentRecipient: StudentCredentialsRecipient = {
  accountType: 'student',
  relationship: 'self',
  name: 'Jay Patel',
  email: 'jay@example.test',
  canSend: true,
};
const fatherRecipient: StudentCredentialsRecipient = {
  accountType: 'guardian',
  relationship: 'father',
  name: 'Raj Patel',
  email: 'raj@example.test',
  canSend: true,
};
const motherRecipient: StudentCredentialsRecipient = {
  accountType: 'guardian',
  relationship: 'mother',
  name: 'Rina Patel',
  email: 'rina@example.test',
  canSend: true,
};
const setRecipients = (recipients: StudentCredentialsRecipient[]) => {
  mocks.query.data = {
    caseId: 'case-1',
    concurrencyStamp: 'workspace-stamp',
    guardianAccessEnabled: true,
    recipients,
  };
  mocks.query.currentData = mocks.query.data;
};

const panel = (props: Partial<ComponentProps<typeof StudentOnboardingPortalAccounts>> = {}) =>
  render(
    <ThemeProvider theme={createTheme()}>
      <StudentOnboardingPortalAccounts student={student} canManage {...props} />
    </ThemeProvider>
  );
const studentEmail = () => screen.getByRole('textbox', { name: 'Student email' });
const parentEmail = () => screen.getByRole('textbox', { name: 'Parent / guardian email' });
const sendButton = () => screen.getByRole('button', { name: 'Send selected login details' });

it('offers a case-specific Student enable action only when the server allows it', () => {
  setRecipients([
    { ...studentRecipient, canSend: false, blockedReason: 'Student access is disabled' },
  ]);
  mocks.query.currentData!.studentAccessEnabled = false;
  mocks.query.currentData!.canEnableStudentAccess = true;
  const view = panel();
  expect(screen.getByRole('button', { name: 'Enable student login' })).toBeEnabled();
  view.rerender(
    <ThemeProvider theme={createTheme()}>
      <StudentOnboardingPortalAccounts student={student} canManage={false} />
    </ThemeProvider>
  );
  expect(screen.queryByRole('button', { name: 'Enable student login' })).not.toBeInTheDocument();
});

it('keeps the Student access editor mounted during a credentials refresh', () => {
  setRecipients([{ ...studentRecipient, canSend: false }]);
  mocks.query.currentData!.studentAccessEnabled = false;
  mocks.query.currentData!.canEnableStudentAccess = true;
  const view = panel();
  fireEvent.click(screen.getByRole('button', { name: 'Enable student login' }));
  const dialog = screen.getByRole('dialog', { name: 'Enable Student case-1' });
  mocks.query.isFetching = true;
  view.rerender(
    <ThemeProvider theme={createTheme()}>
      <StudentOnboardingPortalAccounts student={student} canManage />
    </ThemeProvider>
  );
  expect(screen.getByRole('dialog', { name: 'Enable Student case-1' })).toBe(dialog);
});

it('closes the Student access editor when the case or permission changes', () => {
  setRecipients([{ ...studentRecipient, canSend: false }]);
  mocks.query.currentData!.studentAccessEnabled = false;
  mocks.query.currentData!.canEnableStudentAccess = true;
  const view = panel();
  fireEvent.click(screen.getByRole('button', { name: 'Enable student login' }));
  expect(screen.getByRole('dialog', { name: 'Enable Student case-1' })).toBeVisible();
  view.rerender(
    <ThemeProvider theme={createTheme()}>
      <StudentOnboardingPortalAccounts student={student} canManage={false} />
    </ThemeProvider>
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  view.rerender(
    <ThemeProvider theme={createTheme()}>
      <StudentOnboardingPortalAccounts student={student} canManage />
    </ThemeProvider>
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Enable student login' }));
  view.rerender(
    <ThemeProvider theme={createTheme()}>
      <StudentOnboardingPortalAccounts student={{ ...student, id: 'case-2' }} canManage />
    </ThemeProvider>
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('does not infer Student enable authority from missing capability or blocked-reason text', () => {
  setRecipients([
    {
      ...studentRecipient,
      canSend: false,
      blockedReason: 'Student app access is not enabled for this case.',
    },
  ]);
  panel();
  expect(screen.queryByRole('button', { name: 'Enable student login' })).not.toBeInTheDocument();
});
const selectStudent = () =>
  fireEvent.click(screen.getByRole('checkbox', { name: 'Send to student' }));
const selectAdult = () =>
  fireEvent.click(screen.getByRole('checkbox', { name: 'Send to parent / guardian' }));
const confirm = () =>
  fireEvent.click(screen.getByRole('checkbox', { name: /I confirm .* may access/ }));
const choosePerson = (value: string) =>
  fireEvent.change(screen.getByRole('combobox', { name: 'Person' }), { target: { value } });
const workspaceWithDelivery = (status: 'Pending' | 'Sent' | 'Failed' | 'Blocked') => ({
  ...mocks.query.data!,
  concurrencyStamp: 'after-send-stamp',
  recipients: mocks.query.data!.recipients.map((recipient) => ({
    ...recipient,
    delivery: {
      id: 'email-1',
      accountType: recipient.accountType,
      email: recipient.email ?? '',
      status,
      attemptCount: 1,
      message: status === 'Failed' ? 'Sender unavailable. Try again later.' : undefined,
    },
  })),
});
it.each([false, true])(
  'preserves the reviewed sibling parent identity through activation (identity changed: %s)',
  async (identityChanged) => {
    setRecipients([fatherRecipient]);
    const pending = {
      ...mocks.query.currentData!,
      parentSibling: {
        enabled: true,
        familyConfirmed: false,
        requiresOnboardingConfirmation: true,
        isLinked: false,
        requiresSelection: false,
        canLink: true,
        canRetrySetup: false,
        status: 'Available' as const,
        candidates: [
          {
            relationship: 'father' as const,
            email: fatherRecipient.email!,
            userId: 'parent-existing',
            setupStatus: 'Ready' as const,
          },
        ],
      },
    };
    mocks.query.currentData = pending;
    mocks.query.data = pending;
    mocks.query.refetch.mockResolvedValue({
      data: {
        ...pending,
        parentSibling: {
          ...pending.parentSibling,
          candidates: pending.parentSibling.candidates.map((candidate) => ({
            ...candidate,
            userId: identityChanged ? 'different-user' : candidate.userId,
          })),
        },
      },
    });
    mocks.link.mockReturnValue({
      unwrap: async () => ({
        ...pending,
        concurrencyStamp: 'linked-stamp',
        parentSibling: {
          ...pending.parentSibling,
          isLinked: true,
          linkedRelationship: 'father',
          status: 'Linked',
        },
      }),
    });
    const ref = createRef<StudentOnboardingPortalAccountsHandle>();
    panel({
      ref,
      student: { ...student, studentEnrollmentId: null },
      combinedActivation: true,
      compact: true,
    });
    selectAdult();
    confirm();
    let result: StudentCredentialSendSummary | undefined;
    await act(async () => {
      result = await ref.current?.sendSelected(true);
    });
    if (identityChanged) expect(mocks.link).not.toHaveBeenCalled();
    else
      expect(mocks.link).toHaveBeenCalledWith(
        expect.objectContaining({
          confirmExistingParentAccess: true,
          siblingParentSelection: expect.objectContaining({ expectedUserId: 'parent-existing' }),
        })
      );
    expect(mocks.send).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      linked: identityChanged ? 0 : 1,
      failed: identityChanged ? 1 : 0,
    });
  }
);
beforeEach(() => {
  mocks.recordChanges = [];
  vi.clearAllMocks();
  mocks.query.isLoading = false;
  mocks.query.isFetching = false;
  mocks.query.isError = false;
  mocks.sending = false;
  mocks.permissions = ['AbpIdentity.Users.Create', 'AbpIdentity.Users.Update'].map((name) => ({
    name,
    isGranted: true,
  }));
  setRecipients([structuredClone(studentRecipient), structuredClone(fatherRecipient)]);
  mocks.query.refetch.mockImplementation(async () => ({ data: mocks.query.currentData }));
  mocks.send.mockImplementation(() => ({ unwrap: async () => workspaceWithDelivery('Pending') }));
});
it('shows both own read-only saved emails without account steps or legacy queries', () => {
  panel();
  expect(studentEmail()).toHaveValue('jay@example.test');
  expect(parentEmail()).toHaveValue('raj@example.test');
  expect(studentEmail()).toHaveAttribute('readonly');
  expect(parentEmail()).toHaveAttribute('readonly');
  expect(sendButton()).toBeDisabled();
  expect(screen.queryByRole('combobox', { name: 'Account type' })).not.toBeInTheDocument();
  expect(mocks.legacyAccounts).not.toHaveBeenCalled();
  expect(mocks.legacyHandoffs).not.toHaveBeenCalled();
  expect(mocks.legacyEmails).not.toHaveBeenCalled();
});
it('keeps compact recipient selection and manual sending with an accessible email edit action', async () => {
  setRecipients([
    { ...studentRecipient, canEditEmail: true },
    { ...fatherRecipient, canEditEmail: true },
  ]);
  panel({ compact: true });
  expect(screen.getByText('jay@example.test')).toBeVisible();
  expect(screen.getByText('raj@example.test')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Update Student email' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Update Father email' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Update Father email' }));
  expect(screen.getByRole('dialog', { name: 'Edit father email' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Close email editor' }));
  expect(
    screen.queryByText('Choose who should receive their own login details.')
  ).not.toBeInTheDocument();
  selectAdult();
  expect(sendButton()).toBeDisabled();
  confirm();
  fireEvent.click(sendButton());
  await waitFor(() => expect(mocks.send).toHaveBeenCalledOnce());
  expect(mocks.send.mock.calls[0][0]).toMatchObject({
    accountType: 'guardian',
    relationship: 'father',
    expectedEmail: 'raj@example.test',
  });
});

it('uses the combined activation UI and refreshes recipient eligibility before sending after activation', async () => {
  const pendingWorkspace: StudentCredentialsWorkspace = {
    ...mocks.query.currentData!,
    recipients: mocks.query.currentData!.recipients.map((recipient) => ({
      ...recipient,
      canSend: false,
      blockedReason: 'Activate the student before sending credentials.',
    })),
  };
  mocks.query.data = pendingWorkspace;
  mocks.query.currentData = pendingWorkspace;
  const activeWorkspace: StudentCredentialsWorkspace = {
    ...pendingWorkspace,
    concurrencyStamp: 'active-stamp',
    recipients: pendingWorkspace.recipients.map((recipient) => ({
      ...recipient,
      canSend: true,
      blockedReason: null,
    })),
  };
  mocks.query.refetch.mockResolvedValueOnce({ data: activeWorkspace, isError: false });
  mocks.send.mockReturnValueOnce({
    unwrap: async () => ({
      ...activeWorkspace,
      concurrencyStamp: 'post-send-stamp',
      recipients: activeWorkspace.recipients.map((recipient) =>
        recipient.accountType === 'student'
          ? {
              ...recipient,
              delivery: {
                id: 'email-1',
                accountType: 'student',
                email: recipient.email ?? '',
                status: 'Pending',
                attemptCount: 1,
              },
            }
          : recipient
      ),
    }),
  });
  const ref = createRef<StudentOnboardingPortalAccountsHandle>();
  const selected = vi.fn();
  panel({
    ref,
    student: { ...student, studentEnrollmentId: null },
    combinedActivation: true,
    compact: true,
    onSelectionStateChange: selected,
  });

  expect(
    screen.queryByRole('button', { name: 'Send selected login details' })
  ).not.toBeInTheDocument();
  selectStudent();
  expect(
    screen.queryByText('Selected people receive login details after activation.')
  ).not.toBeInTheDocument();

  let result: StudentCredentialSendSummary | undefined;
  await act(async () => {
    result = await ref.current?.sendSelected(true);
  });

  expect(mocks.query.refetch).toHaveBeenCalled();
  expect(mocks.send).toHaveBeenCalledWith(
    expect.objectContaining({
      id: 'case-1',
      concurrencyStamp: 'active-stamp',
      accountType: 'student',
    })
  );
  expect(result).toEqual({ requested: 1, submitted: 0, queued: 1, failed: 0 });
});

it('explains the activation prerequisite once while preserving the blocked send with all consent selected', () => {
  setRecipients([
    {
      ...studentRecipient,
      canSend: false,
      blockedReason: 'The student must be actively enrolled in the school.',
    },
    {
      ...fatherRecipient,
      canSend: false,
      blockedReason: 'The student must be actively enrolled in the school.',
    },
  ]);
  panel({ compact: true, student: { ...student, studentEnrollmentId: null } });
  selectStudent();
  selectAdult();
  confirm();
  expect(
    screen.queryByText('Use Save & Activate first, then send login details.')
  ).not.toBeInTheDocument();
  expect(screen.getByLabelText('Why sending login details is disabled')).toHaveAttribute(
    'title',
    'Activate the student in Student Enrollment before sending login details.'
  );
  expect(shikshaMitraToast.warning).not.toHaveBeenCalled();
  expect(
    screen.queryByText('The student must be active before login details can be sent.')
  ).not.toBeInTheDocument();
  expect(sendButton()).toBeDisabled();
  expect(mocks.send).not.toHaveBeenCalled();
});
it('shows compact column labels and asks for parent consent only after selecting that recipient', () => {
  panel({ compact: true });
  const table = screen.getByRole('table', { name: 'Login recipients' });
  ['Recipient', 'Role', 'Email', 'Actions'].forEach((label) => {
    expect(within(table).getByRole('columnheader', { name: label })).toBeVisible();
  });
  expect(within(table).getByRole('cell', { name: 'Father' })).toBeVisible();
  expect(
    screen.queryByRole('checkbox', { name: /I confirm .* may access/ })
  ).not.toBeInTheDocument();
  selectAdult();
  expect(screen.getByRole('checkbox', { name: /I confirm .* may access/ })).not.toBeChecked();
  expect(sendButton()).toBeDisabled();
  expect(mocks.send).not.toHaveBeenCalled();
});

it('shows Off for disabled student access instead of implying its saved email is ready to send', () => {
  setRecipients([
    { ...studentRecipient, canSend: false, blockedReason: 'Student login is turned off.' },
    fatherRecipient,
  ]);
  mocks.query.currentData!.studentAccessEnabled = false;
  panel({ compact: true });
  expect(screen.getByText('Access disabled', { exact: true })).toBeVisible();
  selectStudent();
  expect(sendButton()).toBeDisabled();
  expect(screen.getByText('Student login is turned off.')).toBeVisible();
});

it('links an exact adult with Records App Access Off and blocks selection and resend for that recipient', () => {
  mocks.permissions = [
    { name: 'Students.Records.StudentList.View', isGranted: true },
    { name: 'Students.Records.AppAccess.View', isGranted: true },
  ];
  const fatherWithAccessOff = {
    ...fatherRecipient,
    appAccessOff: true,
    delivery: {
      id: 'father-delivery',
      accountType: 'guardian',
      email: fatherRecipient.email!,
      status: 'Sent',
      attemptCount: 1,
    } as const,
  };
  setRecipients([studentRecipient, fatherWithAccessOff, motherRecipient]);
  panel({ compact: true });
  const parent = within(screen.getByRole('rowgroup', { name: 'Parent / guardian login' }));
  expect(parent.getByText('Access disabled', { exact: true })).toBeVisible();
  expect(parent.getByRole('link', { name: 'Manage in Student Records' })).toHaveAttribute(
    'href',
    '/student/profile?student=student-1&view=overview#student-app-access-father'
  );
  expect(parent.getByRole('checkbox', { name: 'Send to parent / guardian' })).toBeDisabled();
  expect(parent.getByRole('button', { name: 'Resend login details' })).toBeDisabled();
  expect(screen.getByRole('checkbox', { name: 'Send to student' })).toBeEnabled();
  expect(mocks.send).not.toHaveBeenCalled();
});
it('keeps compact missing-email guidance, legal adult choices and permission restrictions', () => {
  setRecipients([
    { ...studentRecipient, email: null, canEditEmail: true },
    fatherRecipient,
    motherRecipient,
  ]);
  panel({ compact: true });
  expect(screen.getByText('No email added')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Add Student email' })).toBeEnabled();
  expect(screen.getByRole('combobox', { name: 'Person' })).toBeVisible();
  expect(screen.getByRole('checkbox', { name: 'Send to student' })).toBeDisabled();
  expect(sendButton()).toBeDisabled();
});
it.each([false, true])(
  'keeps a parent needing review out of the send batch (review access: %s)',
  async (canReview) => {
    if (canReview)
      mocks.permissions.push({ name: 'Students.Records.GuardianAccess.View', isGranted: true });
    const selected = vi.fn();
    setRecipients([
      studentRecipient,
      {
        ...fatherRecipient,
        canSend: false,
        blockedReason:
          'The saved email belongs to a conflicting, inactive or restricted account, or has no accessible verified Parent association. Ask authorized staff to review it.',
      },
    ]);
    panel({ compact: true, onSelectionStateChange: selected });
    const parent = within(screen.getByRole('rowgroup', { name: 'Parent / guardian login' }));
    expect(parent.getByText('Parent login needs review')).toBeVisible();
    expect(
      parent.getByText(
        canReview
          ? 'Check the existing login and its linked students.'
          : 'Ask a school administrator to review this parent login.'
      )
    ).toBeVisible();
    expect(parent.getByRole('checkbox', { name: 'Send to parent / guardian' })).toBeDisabled();
    expect(parent.queryByRole('button', { name: 'Confirm & link parent' })).not.toBeInTheDocument();
    expect(selected).toHaveBeenLastCalledWith({
      selectedCount: 0,
      canSend: false,
      parentSelected: false,
    });

    selectStudent();
    expect(sendButton()).toBeEnabled();
    fireEvent.click(sendButton());
    await waitFor(() => expect(mocks.send).toHaveBeenCalledOnce());
    expect(mocks.send).toHaveBeenCalledWith(expect.objectContaining({ accountType: 'student' }));
  }
);
it('links a verified parent after consent without submitting a credentials request', async () => {
  const current: StudentCredentialsWorkspace = {
    ...mocks.query.currentData!,
    recipients: [studentRecipient, { ...fatherRecipient, canSend: false }],
    parentSibling: {
      enabled: true,
      familyConfirmed: false,
      requiresOnboardingConfirmation: true,
      isLinked: false,
      requiresSelection: false,
      canLink: true,
      canRetrySetup: false,
      status: 'Available',
      candidates: [
        {
          relationship: 'father',
          email: fatherRecipient.email!,
          userId: 'existing-parent',
          setupStatus: 'Ready',
        },
      ],
    },
  };
  mocks.query.currentData = current;
  mocks.link.mockReturnValue({
    unwrap: async () => ({
      ...current,
      parentSibling: {
        ...current.parentSibling,
        isLinked: true,
        linkedRelationship: 'father',
        status: 'Linked',
      },
    }),
  });
  panel({ compact: true });
  expect(screen.getByText('Existing parent login found')).toBeVisible();
  expect(screen.getByRole('checkbox', { name: 'Send to parent / guardian' })).toBeDisabled();
  const link = screen.getByRole('button', { name: 'Confirm & link parent' });
  expect(link).toBeDisabled();
  confirm();
  fireEvent.click(link);
  expect(await screen.findByText('Account linked')).toBeVisible();
  expect(screen.getByText('The parent can sign in with their current password.')).toBeVisible();
  expect(mocks.link).toHaveBeenCalledOnce();
  expect(mocks.send).not.toHaveBeenCalled();
});
it('retains both saved parent emails in Person choices with readiness blockers', () => {
  setRecipients([
    {
      ...fatherRecipient,
      name: null,
      canSend: false,
      blockedReason: 'Activate the student first.',
    },
    { ...motherRecipient, canSend: false, blockedReason: 'Activate the student first.' },
  ]);
  panel();
  expect(screen.getByRole('option', { name: 'Father · raj@example.test' })).toBeVisible();
  expect(
    screen.getByRole('option', { name: 'Mother — Rina Patel · rina@example.test' })
  ).toBeVisible();
  selectAdult();
  confirm();
  expect(sendButton()).toBeDisabled();
  choosePerson('mother');
  expect(parentEmail()).toHaveValue('rina@example.test');
  expect(screen.getByText('Activate the student before sending login details.')).toBeVisible();
  expect(mocks.send).not.toHaveBeenCalled();
});
it('suggests the parent first even when only Guardian has email', () => {
  setRecipients([
    { ...fatherRecipient, email: null, canSend: false },
    { ...motherRecipient, relationship: 'guardian', email: 'aunt@example.test' },
  ]);
  panel();
  expect(screen.getByRole('combobox', { name: 'Person' })).toHaveValue('father');
  expect(parentEmail()).toHaveValue('');
});
it('suggests the main-contact parent but permits explicit saved Guardian access', async () => {
  setRecipients([
    { ...fatherRecipient, email: null, canSend: false },
    { ...motherRecipient, isMainContact: true },
    { ...fatherRecipient, relationship: 'guardian', name: 'Meera', email: 'aunt@example.test' },
  ]);
  panel();
  expect(screen.getByRole('combobox', { name: 'Person' })).toHaveValue('mother');
  selectAdult();
  confirm();
  expect(sendButton()).toBeEnabled();
  choosePerson('guardian');
  expect(parentEmail()).toHaveValue('aunt@example.test');
  expect(screen.getByRole('checkbox', { name: /I confirm .* may access/ })).not.toBeChecked();
  selectAdult();
  confirm();
  fireEvent.click(sendButton());
  await waitFor(() =>
    expect(mocks.send).toHaveBeenCalledWith(
      expect.objectContaining({
        relationship: 'guardian',
        expectedEmail: 'aunt@example.test',
        confirmRecipientAccess: true,
      })
    )
  );
});
it.each(['mother', 'guardian'] as const)(
  'restores linked %s before main-contact father and locks owner replacement',
  (relationship) => {
    setRecipients([
      { ...fatherRecipient, isMainContact: true },
      { ...motherRecipient, relationship, hasLinkedAccount: true },
    ]);
    panel();
    expect(screen.getByRole('combobox', { name: 'Person' })).toHaveValue(relationship);
    expect(screen.getByRole('combobox', { name: 'Person' })).toBeDisabled();
    expect(parentEmail()).toHaveValue('rina@example.test');
    expect(mocks.send).not.toHaveBeenCalled();
  }
);
it('never invents a Guardian or Other recipient absent from the server', () => {
  setRecipients([fatherRecipient, motherRecipient]);
  panel();
  expect(screen.queryByRole('option', { name: /Other|Guardian/ })).not.toBeInTheDocument();
});
it('does not silently skip a missing-email parent or borrow another email', () => {
  setRecipients([
    { ...studentRecipient, email: null, canSend: false },
    fatherRecipient,
    { ...motherRecipient, email: null, canSend: false },
  ]);
  panel();
  expect(studentEmail()).toHaveValue('');
  choosePerson('mother');
  expect(parentEmail()).toHaveValue('');
  selectAdult();
  confirm();
  expect(sendButton()).toBeDisabled();
  expect(screen.getByRole('option', { name: /Mother/ })).toBeVisible();
});
it('blocks invalid saved email and gives actionable field guidance', () => {
  setRecipients([{ ...studentRecipient, email: 'invalid-email' }]);
  panel();
  selectStudent();
  expect(studentEmail()).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByText(/The saved email is invalid/)).toBeVisible();
  expect(sendButton()).toBeDisabled();
});
it('offers missing-email editing only with recipient capability and management permission', () => {
  setRecipients([{ ...studentRecipient, email: null, canSend: false, canEditEmail: true }]);
  const view = panel();
  expect(screen.getByRole('button', { name: 'Add email' })).toBeEnabled();
  expect(screen.getByText('Add an email before sending login details.')).toBeVisible();
  expect(shikshaMitraToast.error).not.toHaveBeenCalled();
  view.rerender(
    <ThemeProvider theme={createTheme()}>
      <StudentOnboardingPortalAccounts student={student} canManage={false} />
    </ThemeProvider>
  );
  expect(screen.queryByRole('button', { name: 'Add email' })).not.toBeInTheDocument();
  expect(screen.getByText(/No email is saved for this student/)).toBeVisible();
});
it('keeps Add email available in the App Login drawer without repeating missing-email guidance', () => {
  setRecipients([{ ...studentRecipient, email: null, canSend: false, canEditEmail: true }]);
  panel({ taskDrawer: true });

  expect(screen.getByRole('button', { name: 'Add Student email' })).toBeEnabled();
  [
    'Choose who should receive their own login details.',
    'Email needed',
    'Add an email before sending login details.',
    'Each selected person receives a separate email using their own saved login.',
  ].forEach((copy) => expect(screen.queryByText(copy)).not.toBeInTheDocument());
  expect(sendButton()).toBeDisabled();
});
it('shows a compact status column and recipient-specific resend in Student Enrollment', async () => {
  setRecipients([
    { ...studentRecipient, email: null, canEditEmail: true },
    {
      ...fatherRecipient,
      canEditEmail: true,
      delivery: {
        id: 'sent-father-login',
        accountType: 'guardian',
        email: fatherRecipient.email!,
        status: 'Sent',
        attemptCount: 1,
      },
    },
  ]);
  panel({ compact: true, combinedActivation: true });
  const table = within(screen.getByRole('table', { name: 'Login recipients' }));
  expect(table.getByRole('columnheader', { name: 'Status' })).toBeVisible();
  expect(table.queryByRole('columnheader', { name: 'Role' })).not.toBeInTheDocument();
  const parent = within(table.getByRole('row', { name: 'Parent / guardian login' }));
  expect(parent.getByRole('rowheader')).toHaveTextContent('Father');
  expect(parent.getByText('Login details sent')).toBeVisible();
  expect(parent.queryByText('Access confirmed')).not.toBeInTheDocument();
  expect(table.getByRole('button', { name: 'Add Student email' })).toHaveTextContent('Add email');
  fireEvent.click(parent.getByRole('button', { name: 'Resend' }));
  const dialog = within(await screen.findByRole('dialog', { name: 'Resend Login Details?' }));
  const resend = dialog.getByRole('button', { name: 'Resend login details' });
  expect(resend).toBeDisabled();
  fireEvent.click(dialog.getByRole('checkbox', { name: /I confirm .* may access/ }));
  expect(resend).toBeEnabled();
  expect(mocks.send).not.toHaveBeenCalled();
  fireEvent.click(resend);
  await waitFor(() =>
    expect(mocks.send).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        relationship: 'father',
        expectedEmail: fatherRecipient.email,
        confirmRecipientAccess: true,
      })
    )
  );
});

it('shows separate recipient roles and explains activation only in the drawer Send tooltip', () => {
  setRecipients(
    [studentRecipient, fatherRecipient].map((recipient) => ({
      ...recipient,
      canEditEmail: true,
      canSend: false,
      blockedReason: 'The student must be actively enrolled in the school.',
    }))
  );
  panel({ taskDrawer: true, student: { ...student, studentEnrollmentId: null } });

  const table = screen.getByRole('table', { name: 'Login recipients' });
  const studentRow = within(table).getByRole('row', { name: 'Student login' });
  const parent = within(table).getByRole('row', { name: 'Parent / guardian login' });
  expect(within(table).getByRole('columnheader', { name: 'Role' })).toBeVisible();
  expect(within(studentRow).getByRole('cell', { name: 'Student' })).toBeVisible();
  expect(within(studentRow).getByRole('cell', { name: studentRecipient.email! })).toBeVisible();
  expect(within(parent).getByRole('cell', { name: 'Father' })).toBeVisible();
  expect(within(parent).getByRole('cell', { name: fatherRecipient.email! })).toBeVisible();
  expect(screen.getByLabelText('Why sending login details is disabled')).toHaveAttribute(
    'title',
    'Activate the student in Student Enrollment before sending login details.'
  );
  expect(screen.queryByText('Email saved')).not.toBeInTheDocument();
  expect(
    screen.queryByText(
      /must be active before login details|activate the student before sending login details/i
    )
  ).not.toBeInTheDocument();
  expect(shikshaMitraToast.warning).not.toHaveBeenCalled();

  selectStudent();
  selectAdult();
  expect(
    screen.queryByRole('checkbox', { name: /I confirm .* may access/ })
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Grant app access and send login details' })
  ).toBeDisabled();
  expect(mocks.send).not.toHaveBeenCalled();
  expect(shikshaMitraToast.warning).not.toHaveBeenCalled();

  const updateEmail = within(parent).getByRole('button', { name: 'Update Father email' });
  expect(updateEmail).toHaveTextContent(/^$/);
  fireEvent.click(updateEmail);
  expect(screen.getByRole('dialog', { name: 'Edit father email' })).toBeVisible();
});
it('shows the selection guidance until an eligible recipient is selected', async () => {
  panel({ taskDrawer: true });
  const trigger = screen.getByLabelText('Why sending login details is disabled');
  expect(trigger).toHaveAttribute('tabindex', '0');

  fireEvent.mouseOver(trigger);
  expect(await screen.findByRole('tooltip')).toHaveTextContent(
    'Select at least one recipient to send login details.'
  );

  selectStudent();
  expect(sendButton()).toBeEnabled();
  expect(screen.queryByLabelText('Why sending login details is disabled')).not.toBeInTheDocument();
  expect(mocks.send).not.toHaveBeenCalled();
});
it('names the missing roll number when it is the next setup task', () => {
  setRecipients([
    {
      ...studentRecipient,
      canSend: false,
      blockedReason: 'The student must be actively enrolled in the school.',
    },
  ]);
  panel({
    taskDrawer: true,
    student: {
      ...student,
      studentEnrollmentId: null,
      rollNo: null,
      readinessItems: [
        {
          key: 'roll_number',
          label: 'Roll number',
          detail: 'A roll number is required.',
          status: 'pending',
          blocking: true,
          owner: 'Onboarding',
        },
      ],
    },
  });
  expect(screen.getByLabelText('Why sending login details is disabled')).toHaveAttribute(
    'title',
    'Assign a roll number, then select Save & Activate in Student Enrollment.'
  );
});
it('authorizes the saved parent only through the explicit drawer action', async () => {
  panel({ taskDrawer: true });
  selectAdult();
  const grantAndSend = screen.getByRole('button', {
    name: 'Grant app access and send login details',
  });
  expect(grantAndSend).toBeEnabled();

  fireEvent.submit(screen.getByRole('form', { name: 'Send credentials' }));
  expect(mocks.send).not.toHaveBeenCalled();

  fireEvent.click(grantAndSend);
  await waitFor(() =>
    expect(mocks.send).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        id: student.id,
        accountType: 'guardian',
        relationship: 'father',
        expectedEmail: fatherRecipient.email,
        concurrencyStamp: 'workspace-stamp',
        confirmRecipientAccess: true,
      })
    )
  );
});
it('shows one current policy blocker without a settings-enabling action', () => {
  setRecipients([
    {
      ...studentRecipient,
      canSend: false,
      blockedReason: 'Complete enrollment activation before sending credentials.',
    },
  ]);
  panel();
  selectStudent();
  expect(screen.getAllByText('Activate the student before sending login details.')).toHaveLength(1);
  expect(sendButton()).toBeDisabled();
  expect(screen.queryByRole('button', { name: /Enable parent/ })).not.toBeInTheDocument();
});
it('keeps first loading shaped without a false empty state', () => {
  mocks.query.data = undefined;
  mocks.query.currentData = undefined;
  mocks.query.isLoading = true;
  mocks.query.isFetching = true;
  panel();
  expect(screen.getByRole('status', { name: 'Loading credentials' })).toBeVisible();
  expect(screen.queryByText(/No saved account-owner profiles/)).not.toBeInTheDocument();
});
it('hides previous-case recipients while a different case loads', () => {
  mocks.query.isFetching = true;
  panel({ student: { ...student, id: 'case-2' } });
  expect(screen.getByRole('status', { name: 'Loading credentials' })).toBeVisible();
  expect(screen.queryByDisplayValue('jay@example.test')).not.toBeInTheDocument();
});
it('toasts an initial read error without claiming empty data', () => {
  mocks.query.data = undefined;
  mocks.query.currentData = undefined;
  mocks.query.isError = true;
  panel();
  expect(shikshaMitraToast.error).toHaveBeenCalledWith(
    expect.objectContaining({ message: expect.stringMatching(/Credentials could not be loaded/) })
  );
  expect(screen.queryByText(/No saved account-owner profiles/)).not.toBeInTheDocument();
});
it('offers refresh for an empty workspace without a send action', () => {
  setRecipients([]);
  panel();
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  expect(mocks.query.refetch).toHaveBeenCalledOnce();
  expect(
    screen.queryByRole('button', { name: 'Send selected login details' })
  ).not.toBeInTheDocument();
});
it('retains readable emails during refresh and prohibits stale sends', () => {
  mocks.query.isFetching = true;
  panel();
  expect(studentEmail()).toHaveValue('jay@example.test');
  expect(screen.getByRole('form', { name: 'Send credentials' })).toHaveAttribute(
    'aria-busy',
    'true'
  );
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  selectStudent();
  expect(sendButton()).toBeDisabled();
});
it('preserves Person and saved email after a failed background refresh', () => {
  setRecipients([studentRecipient, fatherRecipient, motherRecipient]);
  const view = panel();
  choosePerson('mother');
  mocks.query.isError = true;
  view.rerender(
    <ThemeProvider theme={createTheme()}>
      <StudentOnboardingPortalAccounts student={student} canManage />
    </ThemeProvider>
  );
  expect(parentEmail()).toHaveValue('rina@example.test');
  expect(screen.getByRole('combobox', { name: 'Person' })).toHaveValue('mother');
  expect(sendButton()).toBeDisabled();
  expect(shikshaMitraToast.error).toHaveBeenCalledWith(
    expect.objectContaining({
      message: expect.stringMatching(/Credentials could not be refreshed/),
    })
  );
});
it('keeps view-only recipients visible with disabled send choices', () => {
  panel({ canManage: false });
  expect(studentEmail()).toHaveValue('jay@example.test');
  expect(sendButton()).toBeDisabled();
  expect(screen.getByRole('checkbox', { name: 'Send to student' })).toBeDisabled();
  expect(mocks.send).not.toHaveBeenCalled();
});
it('locks fields and the owning drawer throughout a duplicate submission attempt', async () => {
  let resolve!: (workspace: StudentCredentialsWorkspace) => void;
  mocks.send.mockReturnValue({
    unwrap: () =>
      new Promise<StudentCredentialsWorkspace>((finish) => {
        resolve = finish;
      }),
  });
  const busy = vi.fn();
  const view = panel({ onBusyChange: busy });
  selectStudent();
  fireEvent.click(sendButton());
  fireEvent.click(sendButton());
  await waitFor(() => expect(mocks.send).toHaveBeenCalledOnce());
  expect(studentEmail()).toBeDisabled();
  expect(parentEmail()).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Refresh' })).toBeDisabled();
  expect(screen.getByRole('form', { name: 'Send credentials' })).toHaveAttribute(
    'aria-busy',
    'true'
  );
  expect(busy).toHaveBeenLastCalledWith(true);
  resolve(workspaceWithDelivery('Pending'));
  await waitFor(() => expect(busy).toHaveBeenLastCalledWith(false));
  view.unmount();
  expect(busy).toHaveBeenLastCalledWith(false);
});
it('reports queued requests honestly without claiming mailbox delivery', async () => {
  panel();
  selectStudent();
  fireEvent.click(sendButton());
  await waitFor(() =>
    expect(shikshaMitraToast.info).toHaveBeenCalledWith({ message: 'Login email is queued.' })
  );
  expect(mocks.success).not.toHaveBeenCalled();
});
it('shows Queued and blocks duplicate sends despite an inconsistent true canSend capability', () => {
  setRecipients(workspaceWithDelivery('Pending').recipients);
  panel();
  selectStudent();
  expect(screen.getAllByText('Queued')).toHaveLength(2);
  expect(sendButton()).toBeDisabled();
});
it('uses the server completion-timing message on the matching recipient', () => {
  const pending = workspaceWithDelivery('Pending');
  pending.recipients[0].delivery.message = 'Delivery starts after onboarding completes.';
  setRecipients(pending.recipients);
  panel();
  expect(screen.getByText('Login email is queued until onboarding is complete.')).toBeVisible();
});
it('shows sender acceptance without exposing an editable password', () => {
  setRecipients(workspaceWithDelivery('Sent').recipients);
  panel();
  expect(screen.getAllByText('Login details sent')).toHaveLength(2);
  expect(screen.queryByRole('textbox', { name: /password/i })).not.toBeInTheDocument();
});
it('preserves the actual safe server Reason in one toast after a rejected send', async () => {
  mocks.send.mockReturnValue({
    unwrap: async () => {
      throw Object.assign(new Error('Request rejected'), {
        status: 400,
        data: {
          detail: 'One or more business rules were violated.',
          data: {
            Reason: 'The saved email changed. Refresh and review the recipient before sending.',
          },
        },
      });
    },
  });
  panel();
  selectAdult();
  confirm();
  fireEvent.click(sendButton());
  await waitFor(() =>
    expect(shikshaMitraToast.error).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('The email has changed.') })
    )
  );
  expect(parentEmail()).toHaveValue('raj@example.test');
  expect(mocks.success).not.toHaveBeenCalled();
  expect(screen.queryByText('One or more business rules were violated.')).not.toBeInTheDocument();
});
it('does not report success for a returned failed delivery and exposes failed-only retry', async () => {
  mocks.send.mockReturnValue({ unwrap: async () => workspaceWithDelivery('Failed') });
  panel();
  selectStudent();
  fireEvent.click(sendButton());
  expect(await screen.findByRole('button', { name: 'Retry student email' })).toBeEnabled();
  expect(mocks.success).not.toHaveBeenCalled();
  expect(screen.getAllByText('Sender unavailable. Try again later.')).not.toHaveLength(0);
});
it('retains Person after a saved-email refresh but requires renewed selection and access review', () => {
  setRecipients([studentRecipient, fatherRecipient, motherRecipient]);
  const view = panel();
  choosePerson('mother');
  selectAdult();
  confirm();
  setRecipients([
    studentRecipient,
    fatherRecipient,
    { ...motherRecipient, email: 'new-rina@example.test' },
  ]);
  view.rerender(
    <ThemeProvider theme={createTheme()}>
      <StudentOnboardingPortalAccounts student={student} canManage />
    </ThemeProvider>
  );
  expect(parentEmail()).toHaveValue('new-rina@example.test');
  expect(screen.getByRole('combobox', { name: 'Person' })).toHaveValue('mother');
  expect(screen.getByRole('checkbox', { name: /I confirm .* may access/ })).not.toBeChecked();
  expect(sendButton()).toBeDisabled();
});
it('opens the saved family email correction in Student Profile when direct editing is unavailable', () => {
  setRecipients([{ ...fatherRecipient, email: null, canSend: false }]);
  mocks.permissions.push(
    { name: 'Students.Records.StudentList.View', isGranted: true },
    { name: 'Students.Records.Changes.View', isGranted: true },
    { name: 'Students.Records.Changes.Add', isGranted: true }
  );
  panel();
  expect(screen.getByRole('link', { name: 'Correct saved email' })).toHaveAttribute(
    'href',
    expect.stringMatching(
      /^\/student\/profile\?student=[^&]+&view=details&correctEmail=father#student-family-email$/
    )
  );
  expect(mocks.send).not.toHaveBeenCalled();
});
it('keeps the focal correction available to staff with Records correction access only', () => {
  setRecipients([{ ...fatherRecipient, email: null, canSend: false }]);
  mocks.permissions.push(
    { name: 'Students.Records.Changes.View', isGranted: true },
    { name: 'Students.Records.Changes.Add', isGranted: true }
  );
  panel();
  fireEvent.click(screen.getByRole('button', { name: 'Correct saved email' }));
  fireEvent.click(screen.getByRole('button', { name: 'Submit Correction' }));
  expect(mocks.query.refetch).toHaveBeenCalledOnce();
  expect(screen.getByText(/Email correction awaits Records approval/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Review correction' }));
  expect(screen.getByRole('dialog', { name: 'Review email correction' })).toHaveTextContent(
    'student-1 · correction-1'
  );
  expect(mocks.send).not.toHaveBeenCalled();
});
it('does not expose Records correction with only the Create grant', () => {
  setRecipients([{ ...fatherRecipient, email: null, canSend: false }]);
  mocks.permissions.push({ name: 'Students.Records.Changes.Add', isGranted: true });
  panel();
  expect(screen.queryByRole('button', { name: 'Correct saved email' })).not.toBeInTheDocument();
});
it('finds the original pending request for this relative after reopening App Login', () => {
  setRecipients([{ ...fatherRecipient, email: null, canSend: false }]);
  mocks.permissions.push(
    { name: 'Students.Records.StudentList.View', isGranted: true },
    { name: 'Students.Records.Changes.View', isGranted: true },
    { name: 'Students.Records.Changes.Add', isGranted: true }
  );
  const pending = {
    studentId: 'student-1',
    section: 'family',
    status: 'Pending',
    familyEmailRelationships: ['father'],
  };
  mocks.recordChanges = [
    {
      ...pending,
      id: 'phone-only',
      familyEmailRelationships: [],
    },
    { ...pending, id: 'masked', payloadMasked: true },
    { ...pending, id: 'other-student', studentId: 'student-2' },
    { ...pending, id: 'existing-father-correction' },
  ];
  panel();

  expect(mocks.recordChangesQuery).toHaveBeenCalledWith(
    expect.objectContaining({ studentId: 'student-1', section: 'family', inProgressOnly: true })
  );
  expect(screen.getByRole('link', { name: 'Review correction' })).toHaveAttribute(
    'href',
    '/student/profile?student=student-1&view=history&reviewRequest=existing-father-correction'
  );
  expect(screen.queryByRole('link', { name: 'Correct saved email' })).not.toBeInTheDocument();
  expect(mocks.send).not.toHaveBeenCalled();
});

import React from 'react';
import userEvent from '@testing-library/user-event';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import {
  act,
  render as renderUi,
  screen,
  within,
  waitFor,
  fireEvent,
} from '@testing-library/react';

import ConcessionRequestForm from './ConcessionRequestForm';

const theme = createTheme(defaultSettings);
const render = (ui: React.ReactElement) =>
  renderUi(ui, {
    wrapper: ({ children }) => <ThemeProvider theme={theme}>{children}</ThemeProvider>,
  });

const state = vi.hoisted(() => ({
  detail: {} as any,
  context: {} as any,
  contextFetching: false,
  contextError: null as any,
  queryError: null as any,
  queryFetching: false,
  role: 'accountant',
  preview: {} as any,
  previewRequest: vi.fn(),
  create: vi.fn(),
  createDraft: vi.fn(),
  update: vi.fn(),
  submit: vi.fn(),
  refetch: vi.fn(),
  close: vi.fn(),
  getClasses: vi.fn(),
  classes: [] as any[],
  studentPicker: null as any,
  loadStudents: vi.fn(),
  contextArgs: vi.fn(),
  contextRefetch: vi.fn(),
  year: { id: 'year', name: '2026-2027', boards: [] },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('next-auth/react', () => ({
  useSession: () => ({ data: { profile: { role: state.role } }, status: 'authenticated' }),
}));
vi.mock('react-redux', () => ({
  useSelector: (selector: any) =>
    selector({
      globalState: { currentYear: state.year },
      auth: { permissions: [], user: { sub: 'staff-user' } },
    }),
}));
vi.mock('src/utils/permissions', () => ({ hasGrantedPermission: () => true }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('../../components/FinancePrerequisiteState', () => ({
  default: ({ requirements }: any) => (
    <div>{requirements.map((item: any) => item.key).join(',')}</div>
  ),
}));
vi.mock('src/utils/icons', () => ({ GlobalIcons: {} }));
// Keep this suite focused on the real Formik workflow and API command chain.
// The browser fixture separately mounts all production MUI presentation components.
vi.mock('@mui/material', async (importOriginal) => {
  const material = await importOriginal<typeof import('@mui/material')>();
  const Container = ({ children, component: Tag = 'div', onSubmit, role, ...props }: any) => (
    <Tag onSubmit={onSubmit} role={role} aria-label={props['aria-label']}>
      {children}
    </Tag>
  );
  return {
    ...material,
    Grid: Container,
    Paper: Container,
    Stack: Container,
    Typography: Container,
    DialogActions: Container,
    Alert: ({ children, action }: any) => (
      <div role="alert">
        {children}
        {action}
      </div>
    ),
    Skeleton: () => null,
    TextField: (props: React.ComponentProps<typeof material.TextField>) =>
      props.name === 'beneficiaryName' || props.name === 'upiId' ? (
        <material.TextField {...props} />
      ) : null,
    Autocomplete: () => null,
  };
});
vi.mock('@mui/lab', () => ({
  LoadingButton: ({ children, onClick, disabled, loading }: any) => (
    <button type="button" onClick={onClick} disabled={disabled || loading}>
      {loading && <span role="progressbar" />}
      {children}
    </button>
  ),
}));
vi.mock('src/components/form-section-card', async (importOriginal) => {
  const cards = await importOriginal<typeof import('src/components/form-section-card')>();
  return {
    ...cards,
    FormSectionCard: (props: React.ComponentProps<typeof cards.FormSectionCard>) =>
      props.collapsible ? (
        <cards.FormSectionCard {...props} />
      ) : (
        <section aria-label={typeof props.title === 'string' ? props.title : undefined}>
          {props.children}
        </section>
      ),
  };
});
vi.mock('src/components/shaking-text-field', () => ({ default: ({ children }: any) => children }));
vi.mock('src/components/confirm-dialog', () => ({ ConfirmDialog: () => null }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));
vi.mock('src/components/back-popup-check/BackPopUpCheck', () => ({
  BackPopUpChecked: ({ children }: any) => children,
}));
vi.mock('src/components/customDialog', () => ({
  default: ({ open, title, children, handleClose, disableClose }: any) =>
    open && (
      <div role="dialog" aria-labelledby="confirmation-title">
        <div id="confirmation-title">{title}</div>
        <button type="button" disabled={disableClose} onClick={handleClose}>
          Close
        </button>
        {children}
      </div>
    ),
  DialogScrollContent: ({ children }: any) => children,
}));
vi.mock('src/components/custom-select', () => ({
  default: ({ label, options = [], value, onChange, disabled }: any) => (
    <select
      aria-label={label}
      value={value || ''}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">Select</option>
      {options.map((option: any) => (
        <option key={option.id ?? option.value} value={option.id ?? option.value}>
          {option.name ?? option.label}
        </option>
      ))}
    </select>
  ),
}));
vi.mock('src/components/paginated-search-select', () => ({
  PaginatedSearchSelect: (props: any) => {
    state.studentPicker = props;
    return null;
  },
}));
vi.mock('src/redux/student', () => ({
  useGetStudentsByScopeQuery: () => ({ currentData: [] }),
  useLazyGetStudentsByScopeQuery: () => [
    (params: unknown) => ({ unwrap: () => state.loadStudents(params) }),
  ],
}));
vi.mock('src/redux/class/classApi', () => ({
  useLazyGetClassByMediumQuery: () => [state.getClasses, {}],
  useGetClassByMediumQuery: () => ({ currentData: state.classes, isFetching: false }),
}));
vi.mock('./ConcessionDocumentList', () => ({
  default: ({ onSave, onUploadErrorChange }: any) => (
    <>
      <button
        type="button"
        onClick={() =>
          onSave([{ documentId: 'proof', url: '/staged/proof', fileName: 'proof.pdf', status: 1 }])
        }
      >
        Upload proof
      </button>
      <button type="button" onClick={() => onUploadErrorChange?.('proof', 'Upload failed')}>
        Fail replacement
      </button>
      <button type="button" onClick={() => onUploadErrorChange?.('proof')}>
        Keep previous document
      </button>
    </>
  ),
}));
vi.mock('./ConcessionPolicyFields', () => ({
  default: ({
    policyLoading,
    policyHelperText,
    typeHelperText,
    policies,
    types,
    policyVersionId,
    typeId,
    onPolicyChange,
  }: any) => (
    <>
      <div>
        Selected policy:{' '}
        {
          policies.find((policy: any) => policy.concessionPolicyVersionId === policyVersionId)
            ?.policyName
        }
      </div>
      <div>Selected type: {types.find((type: any) => type.id === typeId)?.name}</div>
      {policyLoading && <div role="status" aria-label="Loading concession policies" />}
      {policyHelperText && <div>{policyHelperText}</div>}
      {typeHelperText && <div>{typeHelperText}</div>}
      {policies.length > 1 && (
        <button type="button" onClick={() => onPolicyChange(policies[1])}>
          Switch policy
        </button>
      )}
    </>
  ),
}));
vi.mock('./ConcessionSteps/ValueEntryStep', () => ({ default: () => null }));
vi.mock('./ConcessionRequestWorkspace', () => ({
  default: ({
    selectedIds,
    onToggle,
    policyFixed,
    feeSelectionMessage,
    valueFields,
    policyFields,
    policyRetryAction,
    documents,
  }: any) => (
    <>
      {policyRetryAction}
      {policyFields}
      {policyFixed ? (
        <span>Selected fees: {selectedIds.join(',')}</span>
      ) : (
        <button type="button" onClick={() => onToggle('small')}>
          Selected fees: {selectedIds.join(',')}
        </button>
      )}
      {feeSelectionMessage}
      {valueFields}
      {documents}
    </>
  ),
}));
vi.mock('src/redux/finance/ConcessionManagement/concessionManagementApi', () => ({
  useGetConcessionRequestByIdQuery: () => ({
    data: state.detail ? { data: state.detail } : undefined,
    refetch: state.refetch,
    isFetching: state.queryFetching,
    isError: Boolean(state.queryError),
    error: state.queryError,
  }),
  useUpdateConcessionRequestMutation: () => [state.update, {}],
  useCreateConcessionRequestMutation: () => [state.create, {}],
  useCreateConcessionDraftMutation: () => [state.createDraft, {}],
  useSubmitConcessionRequestMutation: () => [state.submit, {}],
  usePreviewConcessionRequestMutation: () => [state.previewRequest],
  useGetConcessionRequestContextQuery: (params: unknown) => {
    state.contextArgs(params);
    return {
      data: state.context,
      currentData: state.context,
      isFetching: state.contextFetching,
      isError: Boolean(state.contextError),
      error: state.contextError,
      refetch: state.contextRefetch,
    };
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  state.classes = [];
  state.studentPicker = null;
  state.loadStudents.mockReset().mockResolvedValue([]);
  state.queryError = null;
  state.queryFetching = false;
  state.role = 'accountant';
  state.contextError = null;
  state.contextFetching = false;
  state.detail = {
    id: 'request',
    concessionRequestId: 'request',
    requesterId: 'staff-user',
    concurrencyStamp: 'opened-stamp',
    boardId: 'board',
    educationMediumId: 'medium',
    standardId: 'class',
    divisionId: 'division',
    studentId: 'student',
    studentName: 'Synthetic student',
    studentFeeStructureId: 'assignment',
    concessionPolicyId: 'policy',
    concessionPolicyVersionId: 'version',
    concessionTypeId: 'type',
    status: 6,
    feeHeadConcessions: [
      { feeHeadId: 'large', basedOn: 1, amount: 0 },
      { feeHeadId: 'small', basedOn: 1, amount: 0 },
    ],
  };
  state.context = {
    studentFeeStructureId: 'assignment',
    concessionPolicies: [
      {
        concessionPolicyId: 'policy',
        concessionPolicyVersionId: 'version',
        valueSource: 'PolicyFixed',
        calculationMethod: 'FixedAmount',
        fixedAmount: 1000,
      },
    ],
    concessionTypes: [{ concessionTypeId: 'type', name: 'Test concession', documents: [] }],
    feeHeads: [
      { feeHeadId: 'large', eligibleOutstanding: 58166 },
      { feeHeadId: 'small', eligibleOutstanding: 717 },
    ],
    eligibleDueFees: [],
  };
  state.preview = {
    totalEligibleBase: 58883,
    totalConcessionAmount: 1000,
    netPayable: 57883,
    previewFingerprint: 'preview',
    feeHeadConcessions: [],
  };
  state.previewRequest.mockImplementation(() => ({ unwrap: async () => state.preview }));
  state.create.mockReturnValue({ unwrap: async () => ({ data: { status: 0 } }) });
  state.createDraft.mockReturnValue({ unwrap: async () => ({ data: { status: 6 } }) });
  state.update.mockImplementation(() => ({
    unwrap: async () => ({ data: { concurrencyStamp: 'saved-stamp', status: 6 } }),
  }));
  state.submit
    .mockReset()
    .mockImplementation(() => ({ unwrap: async () => ({ data: { status: 0 } }) }));
  state.refetch.mockReturnValue({
    unwrap: async () => ({ data: { ...state.detail, concurrencyStamp: 'latest-stamp' } }),
  });
});

const formProps = {
  open: true,
  defaultBoardId: 'board',
  defaultMediumId: 'medium',
  defaultStandardId: 'class',
  defaultDivisionId: 'division',
  student: {
    studentId: 'student',
    studentName: 'Synthetic student',
    concessionTypeId: 'type',
  } as any,
  onClose: state.close,
};
const renderForm = () =>
  render(<ConcessionRequestForm {...formProps} editData={{ id: 'request' } as any} />);

const renderCreateForm = (extra = {}) =>
  render(
    <ConcessionRequestForm
      open
      student={null as any}
      onClose={state.close}
      defaultBoardId="board"
      defaultMediumId="medium"
      defaultStandardId="class"
      defaultDivisionId="division"
      {...extra}
    />
  );

describe('concession creation selectors', () => {
  const students = Array.from({ length: 26 }, (_, index) => ({
    studentId: `student-${index + 1}`,
    studentName: index === 25 ? 'Zara Last Student' : `Student ${index + 1}`,
    grNo: 1000 + index,
    rollNo: index + 1,
  }));
  beforeEach(() => {
    state.classes = [
      { id: 'kg', name: 'KG', divisions: [{ id: 'kg-a', name: 'A' }] },
      { id: 'class', name: 'Class 1', divisions: [{ id: 'division', name: 'A' }] },
    ];
    state.loadStudents.mockImplementation(async ({ search, skipCount, maxResultCount }) =>
      students
        .filter((item) => item.studentName.toLowerCase().includes(search.toLowerCase()))
        .slice(skipCount, skipCount + maxResultCount)
    );
  });
  it('shows all catalogue classes for an unrestricted creation scope', () => {
    renderCreateForm();
    expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent('Class 1');
    expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent('KG');
  });
  it('keeps the form stable before class data arrives and then shows the catalogue', () => {
    const loadedClasses = state.classes;
    state.classes = undefined as any;
    const view = renderCreateForm();
    expect(screen.getByRole('combobox', { name: 'Class' })).not.toHaveTextContent('Class 1');
    state.classes = loadedClasses;
    view.rerender(
      <ConcessionRequestForm
        open
        student={null as any}
        onClose={state.close}
        defaultBoardId="board"
        defaultMediumId="medium"
        defaultStandardId="class"
        defaultDivisionId="division"
      />
    );
    expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent('Class 1');
  });
  it('continues to hide classes outside a restricted creation scope', () => {
    renderCreateForm({
      scopeOptions: [
        { boardId: 'board', mediumId: 'medium', standardId: 'kg', divisionId: 'kg-a' },
      ],
    });
    expect(screen.getByRole('combobox', { name: 'Class' })).not.toHaveTextContent('Class 1');
    expect(screen.getByRole('combobox', { name: 'Class' })).toHaveTextContent('KG');
  });
  it('loads ten initial students and searches the full server scope beyond those ten', async () => {
    renderCreateForm();
    expect(state.studentPicker).not.toBeNull();
    const firstPage = await state.studentPicker.fetchOptions('', 1);
    expect(firstPage.data).toHaveLength(10);
    expect(firstPage.hasMore).toBe(true);
    expect(state.loadStudents).toHaveBeenLastCalledWith({
      academicYearId: 'year',
      boardId: 'board',
      educationMediumId: 'medium',
      classIds: ['class'],
      divisionIds: ['division'],
      search: '',
      skipCount: 0,
      maxResultCount: 10,
    });
    const result = await state.studentPicker.fetchOptions(' Last ', 1);
    expect(result.data.map((item: any) => item.studentId)).toEqual(['student-26']);
    expect(result.hasMore).toBe(false);
    expect(state.loadStudents).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: 'Last', skipCount: 0, maxResultCount: 10 })
    );
    expect(state.studentPicker.minChars).toBe(1);
  });
  it('loads subsequent ten-student pages with the same scope and query', async () => {
    renderCreateForm();
    expect(state.studentPicker).not.toBeNull();
    const result = await state.studentPicker.fetchOptions('Student', 2);
    expect(result.data).toHaveLength(10);
    expect(result.data[0].studentId).toBe('student-11');
    expect(state.loadStudents).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: 'Student', skipCount: 10, maxResultCount: 10 })
    );
  });
  it('renders the student name and both numbers in a single-line option', async () => {
    renderCreateForm();
    const { data } = await state.studentPicker.fetchOptions('', 1);
    const { container } = render(
      <ul>
        {state.studentPicker.renderOption({ key: data[0].studentId, role: 'option' }, data[0])}
      </ul>
    );

    const option = container.querySelector('[role="option"]');
    expect(option).toHaveTextContent('Student 1 · GR: 1000 · Roll no.: 1');
    expect(option?.firstElementChild).toHaveStyle({ whiteSpace: 'nowrap' });
  });
  it('does not fetch students until class and division are selected', async () => {
    renderCreateForm({ defaultDivisionId: '' });
    expect(state.studentPicker).not.toBeNull();
    expect(state.studentPicker.disabled).toBe(true);
    expect(await state.studentPicker.fetchOptions('', 1)).toEqual({ data: [], hasMore: false });
    expect(state.loadStudents).not.toHaveBeenCalled();
  });
  it('lets the shared picker show a request failure and retry it', async () => {
    state.loadStudents.mockRejectedValueOnce(new Error('Network unavailable'));
    renderCreateForm();
    expect(state.studentPicker).not.toBeNull();
    await expect(state.studentPicker.fetchOptions('', 1)).rejects.toThrow('Network unavailable');
    expect((await state.studentPicker.fetchOptions('', 1)).data).toHaveLength(10);
  });
});

describe('concession request steps', () => {
  const automaticFeeHeads = [
    { feeHeadId: 'large', basedOn: 0, amount: 0 },
    { feeHeadId: 'small', basedOn: 0, amount: 0 },
  ];

  it('previews eligible fixed-policy fees automatically and opens Supporting Documents', async () => {
    render(<ConcessionRequestForm {...formProps} />);
    const user = userEvent.setup();

    expect(screen.getByRole('button', { name: 'Step 1: Student Information' })).toHaveAttribute(
      'aria-current',
      'step'
    );
    expect(screen.getByRole('button', { name: 'Step 3: Supporting Documents' })).toBeDisabled();
    expect(screen.queryByText('Selected type: Test concession')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Selected type: Test concession')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Upload proof' })).not.toBeInTheDocument();

    await waitFor(() =>
      expect(state.previewRequest).toHaveBeenCalledWith(
        expect.objectContaining({ feeHeadConcessions: automaticFeeHeads, dueFeeConcessions: [] })
      )
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Supporting documents' })).toBeEnabled()
    );
    await user.click(screen.getByRole('button', { name: 'Supporting documents' }));
    expect(await screen.findByRole('button', { name: 'Upload proof' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Step 2: Concession Details' }));
    expect(screen.getByText('Selected fees: large,small')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
    expect(state.update).not.toHaveBeenCalled();
  });

  it.each(['Save draft', 'Submit'])('uses the automatic fee scope for %s', async (action) => {
    render(<ConcessionRequestForm {...formProps} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(state.previewRequest).toHaveBeenCalled());
    if (action === 'Submit') {
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Supporting documents' })).toBeEnabled()
      );
      await user.click(screen.getByRole('button', { name: 'Supporting documents' }));
    }
    await user.click(screen.getByRole('button', { name: action }));
    await waitFor(() =>
      expect(action === 'Submit' ? state.create : state.createDraft).toHaveBeenCalledWith(
        expect.objectContaining({ feeHeadConcessions: automaticFeeHeads, dueFeeConcessions: [] })
      )
    );
  });

  it('keeps Supporting Documents blocked when the fixed policy has no eligible fees', async () => {
    state.context.feeHeads = [];
    render(<ConcessionRequestForm {...formProps} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getByRole('button', { name: 'Supporting documents' }));
    expect(screen.getByRole('button', { name: 'Step 2: Concession Details' })).toHaveAttribute(
      'aria-current',
      'step'
    );
    expect(state.previewRequest).not.toHaveBeenCalled();
    expect(
      screen.getByText('No fees are eligible for this policy and fee assignment.')
    ).toBeVisible();
    expect(screen.queryByText('Select an eligible fee to continue.')).not.toBeInTheDocument();
  });

  it('keeps earlier steps valid when a required document is missing from a reopened draft', async () => {
    state.context.concessionTypes[0].documents = [
      { documentId: 'proof', documentName: 'Proof', isRequired: true },
    ];
    renderForm();
    const submit = await screen.findByRole('button', { name: 'Submit' }, { timeout: 5000 });
    expect(submit).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Upload proof' }));
    await waitFor(() => expect(submit).toBeEnabled());
  });

  it('blocks submission after a failed replacement until the user keeps the previous file', async () => {
    state.context.concessionTypes[0].documents = [
      { documentId: 'proof', documentName: 'Proof', isRequired: true },
    ];
    state.detail.submittedDocuments = [{ documentId: 'proof', url: '/draft/proof.pdf', status: 1 }];
    renderForm();
    const user = userEvent.setup();
    const submit = await screen.findByRole('button', { name: 'Submit' }, { timeout: 5000 });
    expect(submit).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Fail replacement' }));
    expect(submit).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Back' }));
    await user.click(screen.getByRole('button', { name: 'Supporting documents' }));
    const resumedSubmit = await screen.findByRole('button', { name: 'Submit' }, { timeout: 5000 });
    expect(resumedSubmit).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Keep previous document' }));
    expect(resumedSubmit).toBeEnabled();
  }, 15000);

  it('returns to concession details if the server changes the preview before submission', async () => {
    renderForm();
    const submit = await screen.findByRole('button', { name: 'Submit' }, { timeout: 5000 });
    state.preview = { ...state.preview, previewFingerprint: 'changed-preview' };
    fireEvent.click(submit);
    expect(await screen.findByText(/Eligible fees changed/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Step 2: Concession Details' })).toHaveAttribute(
      'aria-current',
      'step'
    );
    expect(state.update).not.toHaveBeenCalled();
    expect(state.submit).not.toHaveBeenCalled();
  });
});

describe('concession request update concurrency', () => {
  it('shows policy loading instead of fee assignment guidance while opening an existing request', () => {
    const readyContext = state.context;
    state.context = undefined;
    state.contextFetching = true;
    const view = renderForm();
    expect(screen.getByRole('status', { name: 'Loading concession policies' })).toBeVisible();
    expect(screen.queryByText('Select the student fee assignment to continue.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();

    state.context = readyContext;
    state.contextFetching = false;
    view.rerender(<ConcessionRequestForm {...formProps} editData={{ id: 'request' } as any} />);
    expect(screen.queryByRole('status', { name: 'Loading concession policies' })).toBeNull();
  });

  it('keeps the financial preview when only supporting documents change', async () => {
    renderForm();
    expect(await screen.findByRole('button', { name: 'Submit' }, { timeout: 5000 })).toBeEnabled();
    const previews = state.previewRequest.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Upload proof' }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500));
    });
    expect(state.contextRefetch).not.toHaveBeenCalled();
    expect(state.previewRequest).toHaveBeenCalledTimes(previews);
    expect(screen.queryByRole('button', { name: 'Submit' })).toBeEnabled();
  });

  it('keeps selected policy and type visible while policy eligibility reloads, then uses the new response', async () => {
    state.context.concessionPolicies.push({
      ...state.context.concessionPolicies[0],
      concessionPolicyId: 'other-policy',
      concessionPolicyVersionId: 'other-version',
      policyName: 'Alternative policy',
    });
    const view = renderForm();
    const user = userEvent.setup();
    await screen.findByRole('button', { name: 'Submit' }, { timeout: 5000 });
    await user.click(screen.getByRole('button', { name: 'Step 2: Concession Details' }));
    await user.click(screen.getByRole('button', { name: 'Switch policy' }));
    const refreshed = { ...state.context };
    state.context = undefined;
    state.contextFetching = true;
    view.rerender(<ConcessionRequestForm {...formProps} editData={{ id: 'request' } as any} />);
    expect(screen.getByText('Selected policy: Alternative policy')).toBeVisible();
    expect(screen.getByText('Selected type: Test concession')).toBeVisible();
    expect(
      screen.queryByText('Select the student fee assignment to continue.')
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();

    state.context = refreshed;
    state.contextFetching = false;
    view.rerender(<ConcessionRequestForm {...formProps} editData={{ id: 'request' } as any} />);
    expect(screen.getByText('Selected policy: Alternative policy')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeEnabled();
  });

  it('blocks saving during a background eligibility refresh even when current data is retained', async () => {
    const view = renderForm();
    state.contextFetching = true;
    view.rerender(<ConcessionRequestForm {...formProps} editData={{ id: 'request' } as any} />);
    expect(screen.getByText('Selected type: Test concession')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
    await act(async () => {
      fireEvent.submit(document.querySelector('form')!);
    });
    expect(state.previewRequest).not.toHaveBeenCalled();
    expect(state.update).not.toHaveBeenCalled();
  });

  it('retains selected labels after an eligibility error while blocking commands', () => {
    state.context.concessionPolicies[0].policyName = 'Original policy';
    const view = renderForm();
    state.context = undefined;
    state.contextError = { data: { detail: 'Eligibility is temporarily unavailable.' } };
    view.rerender(<ConcessionRequestForm {...formProps} editData={{ id: 'request' } as any} />);
    expect(screen.getByText('Selected policy: Original policy')).toBeVisible();
    expect(screen.getByText('Selected type: Test concession')).toBeVisible();
    const retry = screen.getByRole('button', { name: 'Retry loading policies' });
    expect(retry).toBeEnabled();
    fireEvent.click(retry);
    expect(state.contextRefetch).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
  });

  it('does not carry displayed eligibility into another student scope', () => {
    const view = render(<ConcessionRequestForm {...formProps} />);
    state.context = undefined;
    state.contextFetching = true;
    view.rerender(
      <ConcessionRequestForm
        {...formProps}
        student={{ ...formProps.student, studentId: 'another-student' }}
      />
    );
    expect(screen.queryByText('Selected type: Test concession')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
  });

  it('shows missing types and policies on the details step', async () => {
    state.context = { ...state.context, concessionTypes: [], concessionPolicies: [] };
    render(<ConcessionRequestForm {...formProps} />);
    expect(screen.getByRole('region', { name: 'Student Information' })).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('concession-type,concession-policy')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
  });

  it('retains an existing request when currently active setup lists are empty', () => {
    state.context = { ...state.context, concessionTypes: [], concessionPolicies: [] };
    renderForm();
    expect(screen.queryByText('concession-type,concession-policy')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeEnabled();
  });

  it('shows fee assignment setup for the exact missing-assignment error', () => {
    state.context = undefined;
    state.contextError = { data: { errorCode: 'Finance:Concession:010029' } };
    renderForm();
    expect(screen.getByText('fee-assignment')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
  });
  it('releases a resolved server blocker without losing fee selections or the reviewed stamp', async () => {
    const message = 'Another request is pending for this concession type in this academic year.';
    state.context.concessionTypes[0].benefitBlocker = {
      code: 'Finance:Concession:010010',
      message,
      blockingRequestId: 'other-request',
      blockingStatus: 'Pending',
    };
    const view = renderForm();
    await act(async () => {
      fireEvent.submit(document.querySelector('form')!);
    });
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
    state.context = {
      ...state.context,
      concessionTypes: state.context.concessionTypes.map((type: any) => ({
        ...type,
        benefitBlocker: null,
      })),
    };
    view.rerender(<ConcessionRequestForm {...formProps} editData={{ id: 'request' } as any} />);
    await waitFor(() => expect(screen.queryByText(message)).not.toBeInTheDocument());
    await userEvent.setup().click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(state.close).toHaveBeenCalledWith(null, true));
    expect(state.update.mock.calls[0][0]).toMatchObject({
      concurrencyStamp: 'opened-stamp',
      feeHeadConcessions: [{ feeHeadId: 'large' }, { feeHeadId: 'small' }],
    });
  });

  it.each(['Finance:Concession:010010', 'Finance:Concession:010034'])(
    'refreshes eligibility after raced %s rejection without replacing the reviewed request stamp',
    async (code) => {
      state.update.mockReturnValue({
        unwrap: async () => {
          throw Object.assign(new Error('One or more business rules were violated.'), {
            data: { errorCode: code },
          });
        },
      });
      renderForm();
      await userEvent.setup().click(screen.getByRole('button', { name: 'Save draft' }));
      await waitFor(() => expect(state.contextRefetch).toHaveBeenCalledTimes(1));
      expect(state.refetch).not.toHaveBeenCalled();
      expect(state.update.mock.calls[0][0].concurrencyStamp).toBe('opened-stamp');
      expect(state.close).not.toHaveBeenCalled();
    }
  );

  it('does not release a type blocker when policy version or fee assignment changes', async () => {
    const blocker = {
      code: 'Finance:Concession:010034',
      message:
        'This student already has an approved benefit for this concession type in this academic year. Another benefit cannot be requested or approved.',
      blockingRequestId: 'approved-200',
      blockingStatus: 'Approved',
    };
    state.context.concessionTypes[0].benefitBlocker = blocker;
    state.context.concessionPolicies.push({
      ...state.context.concessionPolicies[0],
      concessionPolicyId: 'other-policy',
      concessionPolicyVersionId: 'other-version',
    });
    const view = renderForm();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Switch policy' }));
    expect(screen.getByText(blocker.message)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
    state.context = { ...state.context, studentFeeStructureId: 'another-assignment' };
    view.rerender(<ConcessionRequestForm {...formProps} editData={{ id: 'request' } as any} />);
    expect(screen.getByText(blocker.message)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
    expect(state.update).not.toHaveBeenCalled();
  });

  it.each(['Pending', 'Approved', 'PartiallyReversed'])(
    'blocks a new benefit when the selected type has an existing %s benefit',
    async (status) => {
      const message =
        status === 'Pending'
          ? 'A pending concession request already exists for this concession type in this academic year. Review the existing request.'
          : 'This student already has an approved benefit for this concession type in this academic year. Another benefit cannot be requested or approved.';
      state.context.concessionTypes[0].benefitBlocker = {
        code: status === 'Pending' ? 'Finance:Concession:010010' : 'Finance:Concession:010034',
        message: status === 'Pending' ? 'Finance:Concession:010010' : 'Finance:Concession:010034',
        blockingRequestId: 'existing-request',
        blockingStatus: status,
      };
      renderForm();
      expect(screen.getByText(message)).toBeVisible();
      expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
      expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
      await act(async () => {
        fireEvent.submit(document.querySelector('form')!);
      });
      expect(state.update).not.toHaveBeenCalled();
      expect(state.submit).not.toHaveBeenCalled();
      expect(state.previewRequest).not.toHaveBeenCalled();
    }
  );

  it('passes the edited request ID to eligibility and preview so the server can exclude that request', async () => {
    renderForm();
    expect(await screen.findByRole('button', { name: 'Submit' }, { timeout: 5000 })).toBeEnabled();
    expect(state.contextArgs).toHaveBeenLastCalledWith(
      expect.objectContaining({ requestId: 'request' })
    );
    expect(state.previewRequest).toHaveBeenLastCalledWith(
      expect.objectContaining({ requestId: 'request' })
    );
  });

  it('keeps an available type usable when another type is blocked', async () => {
    state.context.concessionTypes.push({
      concessionTypeId: 'other-type',
      name: 'Other concession',
      documents: [],
      benefitBlocker: {
        code: 'Finance:Concession:010034',
        message: 'Another type is already approved.',
        blockingRequestId: 'other',
        blockingStatus: 'Approved',
      },
    });
    state.context.concessionTypes[0].benefitBlocker = null;
    renderForm();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(state.close).toHaveBeenCalledWith(null, true));
    expect(state.update).toHaveBeenCalledWith(
      expect.objectContaining({ concessionTypeId: 'type' })
    );
  });

  it('explains an initial detail-query failure and provides a retry action', async () => {
    state.detail = undefined;
    state.queryError = { data: { detail: 'This concession request could not be found.' } };
    renderForm();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'This concession request could not be found.'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(state.refetch).toHaveBeenCalledTimes(1);
    expect(state.update).not.toHaveBeenCalled();
  });

  it('does not initialize another request from the preceding query result', async () => {
    const view = renderForm();
    view.rerender(
      <ConcessionRequestForm {...formProps} editData={{ id: 'second-request' } as any} />
    );
    expect(screen.queryByRole('button', { name: 'Save draft' })).not.toBeInTheDocument();
    state.detail = {
      ...state.detail,
      id: 'second-request',
      concessionRequestId: 'second-request',
      concurrencyStamp: 'second-stamp',
      feeHeadConcessions: [{ feeHeadId: 'small', basedOn: 1, amount: 0 }],
    };
    view.rerender(
      <ConcessionRequestForm {...formProps} editData={{ id: 'second-request' } as any} />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(state.update).toHaveBeenCalled());
    expect(state.update.mock.calls[0][0]).toMatchObject({
      concessionRequestId: 'second-request',
      concurrencyStamp: 'second-stamp',
      feeHeadConcessions: [{ feeHeadId: 'small' }],
    });
  }, 15000);

  it('updates a valid fixed-policy request with the reviewed stamp and submits the saved stamp', async () => {
    renderForm();
    const submit = await screen.findByRole('button', { name: 'Submit' }, { timeout: 5000 });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() => expect(state.submit).toHaveBeenCalled());
    expect(state.update.mock.calls[0][0]).toMatchObject({
      concurrencyStamp: 'opened-stamp',
      feeHeadConcessions: [{ feeHeadId: 'large' }, { feeHeadId: 'small' }],
    });
    expect(state.submit.mock.calls[0][0]).toMatchObject({
      concurrencyStamp: 'saved-stamp',
      previewFingerprint: 'preview',
    });
    expect(state.refetch).not.toHaveBeenCalled();
    expect(state.close).toHaveBeenCalledWith(null, true);
  });

  it('reuses the displayed preview to open administrator review and revalidates on confirmation', async () => {
    state.role = 'admin';
    state.preview = { ...state.preview, willAutoApprove: true };
    state.submit.mockReturnValue({ unwrap: async () => ({ data: { status: 1 } }) });
    renderForm();
    const submit = await screen.findByRole('button', { name: 'Submit and approve' });
    await waitFor(() => expect(submit).toBeEnabled());
    expect(state.previewRequest).toHaveBeenCalledTimes(1);

    fireEvent.click(submit);
    const dialog = await screen.findByRole('dialog', { name: 'Submit and Approve Concession?' });
    expect(state.previewRequest).toHaveBeenCalledTimes(1);
    expect(state.update).not.toHaveBeenCalled();
    expect(state.submit).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit and approve' }));
    await waitFor(() => expect(state.submit).toHaveBeenCalledTimes(1));
    expect(state.previewRequest).toHaveBeenCalledTimes(2);
    expect(state.update).toHaveBeenCalledTimes(1);
    expect(state.submit).toHaveBeenCalledWith(
      expect.objectContaining({ concurrencyStamp: 'saved-stamp', previewFingerprint: 'preview' })
    );
  });

  it('blocks administrator confirmation when the final preview fingerprint changes', async () => {
    state.role = 'admin';
    state.preview = { ...state.preview, willAutoApprove: true };
    renderForm();
    const submit = await screen.findByRole('button', { name: 'Submit and approve' });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    const dialog = await screen.findByRole('dialog', { name: 'Submit and Approve Concession?' });

    state.preview = { ...state.preview, previewFingerprint: 'changed-preview' };
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit and approve' }));
    expect(await screen.findByText(/Eligible fees changed/)).toBeVisible();
    expect(state.update).not.toHaveBeenCalled();
    expect(state.submit).not.toHaveBeenCalled();
    expect(state.previewRequest).toHaveBeenCalledTimes(2);
  });

  it('keeps approval confirmation busy through the draft update and submission', async () => {
    state.role = 'admin';
    let finishUpdate!: () => void;
    let finishApproval!: () => void;
    const update = new Promise((resolve) => {
      finishUpdate = () => resolve({ data: { concurrencyStamp: 'saved-stamp', status: 6 } });
    });
    const approval = new Promise((resolve) => {
      finishApproval = () => resolve({ data: { status: 1 } });
    });
    state.update.mockReturnValue({ unwrap: () => update });
    state.submit.mockReturnValue({ unwrap: () => approval });
    const view = renderForm();
    const submit = await screen.findByRole(
      'button',
      { name: 'Submit and approve' },
      { timeout: 5000 }
    );
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    const dialog = await screen.findByRole('dialog', { name: 'Submit and Approve Concession?' });
    const confirm = within(dialog).getByRole('button', { name: 'Submit and approve' });
    const studentToggle = within(dialog).getByRole('button', { name: 'Collapse Student Details' });
    const concessionToggle = within(dialog).getByRole('button', {
      name: 'Collapse Concession Details',
    });
    expect(studentToggle).toHaveAttribute('aria-expanded', 'true');
    expect(concessionToggle).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(studentToggle);
    expect(studentToggle).toHaveAccessibleName('Expand Student Details');
    expect(concessionToggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(concessionToggle);
    expect(concessionToggle).toHaveAccessibleName('Expand Concession Details');
    expect(confirm).toBeEnabled();

    fireEvent.click(studentToggle);
    expect(studentToggle).toHaveAttribute('aria-expanded', 'true');
    expect(concessionToggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(concessionToggle);
    expect(concessionToggle).toHaveAttribute('aria-expanded', 'true');
    expect(state.update).not.toHaveBeenCalled();

    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);
    await waitFor(() => expect(state.update).toHaveBeenCalledTimes(1));

    expect(dialog).toBeVisible();
    expect(within(confirm).getByRole('progressbar')).toBeVisible();
    expect(confirm).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Keep editing' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeDisabled();
    fireEvent.click(confirm);
    expect(state.update).toHaveBeenCalledTimes(1);
    expect(state.close).not.toHaveBeenCalled();

    await act(async () => finishUpdate());
    await waitFor(() => expect(state.submit).toHaveBeenCalledTimes(1));
    state.queryFetching = true;
    view.rerender(<ConcessionRequestForm {...formProps} editData={{ id: 'request' } as any} />);
    expect(dialog).toBeVisible();
    expect(within(confirm).getByRole('progressbar')).toBeVisible();
    expect(state.close).not.toHaveBeenCalled();

    await act(async () => finishApproval());
    expect(dialog).not.toBeInTheDocument();
    expect(state.close).toHaveBeenCalledWith(null, true);
  });

  it.each([
    ['Finance:Concession:010030', 'Review the fee receipts and any pending or completed refunds'],
    ['Finance:Concession:010038', 'A payment for the selected installments is awaiting verification'],
  ])('explains %s and blocks automatic refund approval', async (code, expectedMessage) => {
    state.role = 'admin';
    state.preview = {
      ...state.preview,
      willAutoApprove: true,
      autoCreateRefund: true,
      refundRequestAmount: 3753,
      refundBlocker: code,
    };
    renderForm();
    const submit = await screen.findByRole('button', { name: 'Submit and approve' });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);

    const dialog = await screen.findByRole('dialog', { name: 'Submit and Approve Concession?' });
    const refund = within(dialog).getByRole('region', { name: 'Refund Payment' });
    expect(within(refund).getByRole('alert')).toHaveTextContent(expectedMessage);
    expect(within(refund).queryByText(code)).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Submit and approve' })).toBeDisabled();
    expect(state.submit).not.toHaveBeenCalled();
  });

  it('collects refund recipient details when submitting an administrator draft for auto-approval', async () => {
    state.role = 'admin';
    state.preview = {
      ...state.preview,
      willAutoApprove: true,
      autoCreateRefund: true,
      refundRequestAmount: 100,
      allowedRefundMethods: ['UPI', 'Cheque'],
      concessionPolicyName: 'School fee concession policy',
      refundPreviewFingerprint: 'refund-sources',
      refundSources: [{ receiptId: 'receipt', receiptNumber: 'FIN-2026-000090', amount: 100 }],
    };
    state.submit.mockReturnValue({ unwrap: async () => ({ data: { status: 1 } }) });
    renderForm();
    const submit = await screen.findByRole(
      'button',
      { name: 'Submit and approve' },
      { timeout: 5000 }
    );
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);

    const dialog = await screen.findByRole('dialog', { name: 'Submit and Approve Concession?' });
    const confirm = within(dialog).getByRole('button', { name: 'Submit and approve' });
    const details = within(dialog)
      .getByRole('heading', { name: 'Concession Details' })
      .closest('section')!;
    expect(details).toBeVisible();
    expect(within(details).getByText('2026-2027')).toBeVisible();
    expect(within(details).getByText('Test concession')).toBeVisible();
    expect(within(details).getByText('School fee concession policy')).toBeVisible();
    const refund = within(dialog).getByRole('region', { name: 'Refund Payment' });
    expect(within(refund).getByText('FIN-2026-000090')).toBeVisible();
    expect(within(refund).getByText('Applied to outstanding fees')).toBeVisible();
    expect(within(refund).getByText('Amount to refund')).toBeVisible();
    expect(confirm).toBeDisabled();
    const method = within(refund).getByRole('combobox', { name: /refund method/i });
    expect(within(method).getByRole('option', { name: 'Cheque' })).toBeInTheDocument();
    fireEvent.change(method, {
      target: { value: 'UPI' },
    });
    fireEvent.change(within(dialog).getByLabelText(/student.*parent name/i), {
      target: { value: 'Anita Rao' },
    });
    fireEvent.change(within(dialog).getByLabelText(/UPI ID/i), {
      target: { value: 'anita@okaxis' },
    });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);

    await waitFor(() =>
      expect(state.submit).toHaveBeenCalledWith(
        expect.objectContaining({
          refundPayment: {
            method: 'UPI',
            paymentDetails: { beneficiaryName: 'Anita Rao', upiId: 'anita@okaxis' },
            previewFingerprint: 'refund-sources',
          },
        })
      )
    );
    expect(state.update.mock.calls[0][0]).not.toHaveProperty('refundPayment');
  }, 60000);

  it('shows approval failure in the confirmation and allows retry with the saved draft stamp', async () => {
    state.role = 'admin';
    state.submit.mockReturnValueOnce({
      unwrap: async () => {
        throw Object.assign(new Error('Approval failed.'), {
          data: { detail: 'Approval is temporarily unavailable.' },
        });
      },
    });
    state.submit.mockReturnValue({ unwrap: async () => ({ data: { status: 1 } }) });
    renderForm();
    const submit = await screen.findByRole(
      'button',
      { name: 'Submit and approve' },
      { timeout: 5000 }
    );
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    const dialog = await screen.findByRole('dialog', { name: 'Submit and Approve Concession?' });
    const confirm = within(dialog).getByRole('button', { name: 'Submit and approve' });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Approval is temporarily unavailable.'
    );
    expect(state.close).not.toHaveBeenCalled();
    await waitFor(() => expect(confirm).toBeEnabled());
    expect(within(dialog).getByRole('button', { name: 'Keep editing' })).toBeEnabled();
    fireEvent.click(confirm);
    await waitFor(() => expect(state.close).toHaveBeenCalledWith(null, true));
    expect(state.update.mock.calls[1][0].concurrencyStamp).toBe('saved-stamp');
  });

  it('keeps draft editing available to staff who did not create the request', async () => {
    state.detail = { ...state.detail, requesterId: 'other-staff-user' };
    renderForm();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save draft' })).toBeEnabled());
    expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
  });

  it('saves a pending request against its reviewed preview without submitting again', async () => {
    state.detail = { ...state.detail, status: 0, availableActions: ['edit'] };
    renderForm();
    const save = await screen.findByRole('button', { name: 'Save changes' });
    await waitFor(() => expect(save).toBeEnabled());
    expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save draft' })).not.toBeInTheDocument();
    fireEvent.click(save);
    await waitFor(() => expect(state.close).toHaveBeenCalledWith(null, true));
    expect(state.update).toHaveBeenCalledWith(
      expect.objectContaining({
        concessionRequestId: 'request',
        concurrencyStamp: 'opened-stamp',
        previewFingerprint: 'preview',
      })
    );
    expect(state.submit).not.toHaveBeenCalled();
  });

  it('retains saved fixed-policy fee choices and their original stamp after a background query refresh', async () => {
    state.detail.feeHeadConcessions = [{ feeHeadId: 'large', basedOn: 1, amount: 0 }];
    const view = renderForm();
    expect(screen.getByText('Selected fees: large')).toBeVisible();
    state.detail = {
      ...state.detail,
      concurrencyStamp: 'changed-elsewhere',
      feeHeadConcessions: [{ feeHeadId: 'small', basedOn: 1, amount: 0 }],
    };
    view.rerender(<ConcessionRequestForm {...formProps} editData={{ id: 'request' } as any} />);
    expect(screen.getByText('Selected fees: large')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(state.update).toHaveBeenCalled());
    expect(state.update.mock.calls[0][0]).toMatchObject({
      concurrencyStamp: 'opened-stamp',
      feeHeadConcessions: [{ feeHeadId: 'large' }],
    });
    expect(state.update.mock.calls[0][0].feeHeadConcessions).toHaveLength(1);
    expect(state.refetch).not.toHaveBeenCalled();
  });

  it('keeps a rejected stale update open without submitting or claiming success', async () => {
    state.update.mockImplementation(() => ({
      unwrap: async () => {
        throw Object.assign(new Error('One or more business rules were violated.'), {
          data: {
            errorCode: 'Finance:Concession:030003',
            detail: 'This request changed. Reopen it and review the latest details.',
          },
        });
      },
    }));
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        /request changed|request or fee balances changed/i
      )
    );
    expect(state.update.mock.calls[0][0].concurrencyStamp).toBe('opened-stamp');
    expect(state.submit).not.toHaveBeenCalled();
    expect(state.close).not.toHaveBeenCalled();
  });

  it('retains a successful update stamp when submission fails and the user retries', async () => {
    const user = userEvent.setup();
    state.submit.mockImplementationOnce(() => ({
      unwrap: async () => {
        throw Object.assign(new Error('One or more business rules were violated.'), {
          data: { errorCode: 'Finance:Concession:010020' },
        });
      },
    }));
    renderForm();
    expect(await screen.findByRole('button', { name: 'Submit' }, { timeout: 5000 })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('installments or balances changed')
    );
    expect(state.close).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Step 2: Concession Details' })).toHaveAttribute(
      'aria-current',
      'step'
    );
    await user.click(screen.getByRole('button', { name: 'Supporting documents' }));
    await user.click(await screen.findByRole('button', { name: 'Submit' }, { timeout: 5000 }));
    await waitFor(() => expect(state.update).toHaveBeenCalledTimes(2));
    expect(state.update.mock.calls[1][0].concurrencyStamp).toBe('saved-stamp');
    await waitFor(() => expect(state.close).toHaveBeenCalledWith(null, true));
  }, 15000);
});

import type { StudentDirectoryItem } from 'src/redux/student/records/student-records-types';
import type {
  IdCard,
  IdCardTemplate,
} from 'src/redux/student/records/student-record-documents-api';

import { it, vi, expect, beforeEach } from 'vitest';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';

import StudentDirectoryDocuments from './student-directory-documents';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const state = vi.hoisted(() => ({
  year: 'year-1',
  permissions: [] as { name: string; isGranted: boolean }[],
  certificate: vi.fn(),
  drawer: vi.fn(),
  preview: vi.fn(),
  export: vi.fn(),
  download: vi.fn(),
  abort: vi.fn(),
  assignment: vi.fn(),
  templates: [] as IdCardTemplate[],
  assignedId: undefined as string | undefined,
}));
vi.mock('react-redux', () => ({
  useSelector: (select: any) =>
    select({
      globalState: { currentYear: { id: state.year } },
      auth: { permissions: state.permissions },
    }),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('src/components/student-feedback', () => ({
  StudentFeedback: ({ children }: { children: React.ReactNode }) => <p role="alert">{children}</p>,
}));
vi.mock('src/components/custom-select', () => ({
  default: ({
    label,
    options,
    value,
    onChange,
    disabled,
  }: {
    label: string;
    options: { id: string; name: string }[];
    value: string;
    onChange: (id: string) => void;
    disabled: boolean;
  }) => (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">Choose a template</option>
      {options.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
  ),
}));
vi.mock('src/redux/student/records/student-icard-assignment-api', () => ({
  useGetICardAssignmentClassesQuery: (input: unknown, options: unknown) => {
    state.assignment(input, options);
    return { currentData: { items: [{ standardId: 'class-1', templateId: state.assignedId }] } };
  },
}));
vi.mock('src/redux/student/records/student-record-documents-api', () => ({
  useGetRecordIdTemplatesQuery: () => ({ currentData: state.templates }),
  useGetRecordIdPhotoQuery: () => ({}),
  usePreviewRecordIdsMutation: () => [state.preview, {}],
  useExportRecordIdsMutation: () => [state.export, {}],
  downloadRecordPdf: state.download,
}));
vi.mock('src/components/customDialog', () => ({
  default: (props: any) => {
    state.drawer(props);
    return (
      <section role="dialog" aria-label={props.title}>
        {props.context}
        {props.children}
        {props.actions}
      </section>
    );
  },
  DialogScrollContent: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('../onboarding/student-setup/student-assignment-drawer', () => ({
  default: (props: any) => {
    state.drawer(props);
    return (
      <section role="dialog" aria-label={props.title}>
        {props.context}
        {props.children}
        {props.actions}
      </section>
    );
  },
}));
vi.mock('./components/certificate-generation-drawer', () => ({
  default: (props: any) => {
    state.certificate(props);
    return (
      <section role="dialog" aria-label="Generate Certificate">
        Certificate drawer
      </section>
    );
  },
}));
const student: StudentDirectoryItem = {
  id: 'student-1',
  studentId: 'student-1',
  firstName: 'Asha',
  standardId: 'class-1',
  maskedFields: [],
  academicYearId: 'year-1',
  status: 6,
  entrySource: 'CompletedOnboarding',
  hasPhoto: false,
};
const classScope = {
  boardIds: ['board-1'],
  mediumIds: ['medium-1'],
  standardIds: ['class-1'],
  divisionIds: ['division-1'],
};
const template: IdCardTemplate = {
  id: 'class-template',
  name: 'Class template',
  presetKey: 'formal-student',
  orientation: 'Horizontal',
  schoolName: 'Test School',
  schoolAddress: '',
  headerText: 'Student I-Card',
  footerText: '',
  primaryColor: '#00897B',
  backgroundColor: '#FFFFFF',
  cardsPerPage: 8,
  showQrCode: false,
  showPhoto: false,
  fields: ['StudentName'],
};
const cardFor = (studentId: string, templateId: string): IdCard => ({
  studentId,
  cardNumber: 'Preview',
  status: 'Preview',
  hasPhoto: false,
  studentSnapshot: { StudentName: studentId === 'student-1' ? 'Asha' : 'Neha' },
  templateSnapshot: state.templates.find(({ id }) => id === templateId)!,
});
const request = {
  kind: 'id-card' as const,
  students: [student],
  academicYearId: 'year-1',
  academicScope: classScope,
};
const openPrint = (onClose = vi.fn()) =>
  render(<StudentDirectoryDocuments request={request} onClose={onClose} />);
beforeEach(() => {
  vi.clearAllMocks();
  state.templates = [
    template,
    {
      ...template,
      id: 'other-template',
      name: 'Alternative',
      schoolName: 'Alternative School',
      cardsPerPage: 4,
    },
  ];
  state.assignedId = undefined;
  state.preview.mockImplementation(({ studentIds, templateId }) => ({
    abort: state.abort,
    unwrap: async () => studentIds.map((id: string) => cardFor(id, templateId)),
  }));
  state.export.mockImplementation(() => ({
    abort: state.abort,
    unwrap: async () => new Blob(['%PDF fixture'], { type: 'application/pdf' }),
  }));
  state.year = 'year-1';
  state.permissions = [
    'Students.Records.StudentICard.View',
    'Students.Records.StudentICard.Add',
    'Students.Records.Certificates.View',
    'Students.Records.Certificates.Add',
  ].map((name) => ({ name, isGranted: true }));
});
it('opens a template picker and print action directly in the I-Card drawer', () => {
  openPrint();
  expect(screen.getByRole('dialog', { name: 'Print I-Card' })).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Template' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Print I-Card' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Issue cards' })).not.toBeInTheDocument();
  expect(state.preview).not.toHaveBeenCalled();
});
it('previews the class default and prints the explicitly selected alternative', async () => {
  state.assignedId = 'class-template';
  openPrint();
  expect(screen.getByRole('combobox', { name: 'Template' })).toHaveValue('class-template');
  expect(await screen.findByRole('img', { name: 'I-Card preview for Asha' })).toBeInTheDocument();
  expect(state.preview).toHaveBeenCalledWith({
    studentIds: ['student-1'],
    templateId: 'class-template',
  });

  fireEvent.change(screen.getByRole('combobox', { name: 'Template' }), {
    target: { value: 'other-template' },
  });
  expect(screen.getByRole('button', { name: 'Print I-Card' })).toBeDisabled();
  await screen.findByText('Alternative School');
  fireEvent.click(screen.getByRole('button', { name: 'Print I-Card' }));
  await waitFor(() => expect(state.download).toHaveBeenCalledTimes(1));
  expect(state.export).toHaveBeenCalledWith({
    studentIds: ['student-1'],
    templateId: 'other-template',
    cardsPerPage: 4,
  });
});
it('previews and prints each selected student in the bulk drawer', async () => {
  state.assignedId = 'class-template';
  render(
    <StudentDirectoryDocuments
      request={{
        ...request,
        students: [
          student,
          { ...student, id: 'student-2', studentId: 'student-2', firstName: 'Neha' },
        ],
      }}
      onClose={vi.fn()}
    />
  );
  expect(await screen.findAllByRole('img', { name: /I-Card preview for/ })).toHaveLength(2);
  expect(state.assignment).toHaveBeenCalledWith(
    expect.objectContaining({
      academicYearId: 'year-1',
      boardId: 'board-1',
      mediumId: 'medium-1',
      standardId: 'class-1',
    }),
    expect.objectContaining({ skip: false })
  );
  fireEvent.click(screen.getByRole('button', { name: 'Print I-Cards' }));
  await waitFor(() => expect(state.download).toHaveBeenCalledTimes(1));
  expect(state.export).toHaveBeenCalledWith({
    studentIds: ['student-1', 'student-2'],
    templateId: 'class-template',
    cardsPerPage: 8,
  });
});
it('opens the shared generation drawer for the selected students without a second selection form', () => {
  render(
    <StudentDirectoryDocuments
      request={{ kind: 'certificate', students: [student], academicYearId: 'year-1' }}
      onClose={vi.fn()}
    />
  );
  expect(screen.getByRole('dialog', { name: 'Generate Certificate' })).toBeInTheDocument();
  expect(state.certificate.mock.lastCall?.[0]).toMatchObject({
    students: [student],
    academicYearId: 'year-1',
  });
});
it('does not open the print drawer without document permissions', () => {
  state.permissions = [];
  render(
    <StudentDirectoryDocuments
      request={{ kind: 'id-card', students: [student], academicYearId: 'year-1' }}
      onClose={vi.fn()}
    />
  );
  expect(screen.getByText('You do not have permission to print I-Cards.')).toBeInTheDocument();
  expect(state.assignment).not.toHaveBeenCalled();
});
it('blocks a stale academic-year request without mounting document workflows', () => {
  state.year = 'year-2';
  render(
    <StudentDirectoryDocuments
      request={{ kind: 'certificate', students: [student], academicYearId: 'year-1' }}
      onClose={vi.fn()}
    />
  );
  expect(
    screen.getByText('The academic year changed. Close this workspace and select students again.')
  ).toBeInTheDocument();
  expect(state.certificate).not.toHaveBeenCalled();
});
it('rejects masked identity selections before previewing cards', () => {
  render(
    <StudentDirectoryDocuments
      request={{
        kind: 'id-card',
        students: [{ ...student, maskedFields: ['Identity'] }],
        academicYearId: 'year-1',
      }}
      onClose={vi.fn()}
    />
  );
  expect(
    screen.getByText('Select between 1 and 100 students with available identity details.')
  ).toBeInTheDocument();
  expect(state.assignment).not.toHaveBeenCalled();
});
it('hides the preview and disables printing after a global year change', async () => {
  state.assignedId = 'class-template';
  const { rerender } = openPrint();
  await screen.findByRole('img', { name: 'I-Card preview for Asha' });
  state.year = 'year-2';
  rerender(<StudentDirectoryDocuments request={request} onClose={vi.fn()} />);
  expect(screen.getByRole('alert')).toHaveTextContent('The academic year changed.');
  expect(screen.getByRole('button', { name: 'Print I-Card' })).toBeDisabled();
  expect(screen.queryByRole('img', { name: 'I-Card preview for Asha' })).not.toBeInTheDocument();
});

it('blocks duplicate print requests and holds the drawer open until printing finishes', async () => {
  const onClose = vi.fn();
  state.assignedId = 'class-template';
  let resolvePrint!: (pdf: Blob) => void;
  state.export.mockReturnValueOnce({
    abort: state.abort,
    unwrap: () =>
      new Promise<Blob>((resolve) => {
        resolvePrint = resolve;
      }),
  });
  openPrint(onClose);
  await screen.findByRole('img', { name: 'I-Card preview for Asha' });
  const print = screen.getByRole('button', { name: 'Print I-Card' });
  fireEvent.click(print);
  fireEvent.click(print);
  act(() => state.drawer.mock.lastCall?.[0].onClose());
  expect(state.export).toHaveBeenCalledTimes(1);
  expect(state.drawer.mock.lastCall?.[0].open).toBe(true);
  await act(async () => resolvePrint(new Blob(['%PDF fixture'], { type: 'application/pdf' })));
  expect(state.download).toHaveBeenCalledTimes(1);
  act(() => state.drawer.mock.lastCall?.[0].onClose());
  expect(state.drawer.mock.lastCall?.[0].open).toBe(false);
  expect(onClose).not.toHaveBeenCalled();
  act(() => state.drawer.mock.lastCall?.[0].onExited?.());
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('ignores a late response after changing the template', async () => {
  state.assignedId = 'class-template';
  let resolvePrevious!: (cards: IdCard[]) => void;
  state.preview.mockReturnValueOnce({
    abort: state.abort,
    unwrap: () =>
      new Promise<IdCard[]>((resolve) => {
        resolvePrevious = resolve;
      }),
  });
  openPrint();
  fireEvent.change(screen.getByRole('combobox', { name: 'Template' }), {
    target: { value: 'other-template' },
  });
  await screen.findByText('Alternative School');
  await act(async () => resolvePrevious([cardFor('student-1', 'class-template')]));
  expect(screen.getByText('Alternative School')).toBeVisible();
  expect(screen.queryByText('Test School')).not.toBeInTheDocument();
});

it('blocks printing when the preview omits a selected student', async () => {
  state.assignedId = 'class-template';
  state.preview.mockReturnValueOnce({ abort: state.abort, unwrap: async () => [] });
  openPrint();
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be previewed');
  expect(screen.getByRole('button', { name: 'Print I-Card' })).toBeDisabled();
  expect(state.export).not.toHaveBeenCalled();
});

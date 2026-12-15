import type { StudentRecordProfile } from 'src/redux/student/student-profile-types';
import type { RecordStructuredSection } from 'src/redux/student/records/student-record-details-api';

import { it, vi, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { StudentRegistrationFormFields } from './student-registration-form-fields';
import { FamilyEmailFallback, StudentFamilyEmailSection } from './student-family-email-section';
import { customField, customSource, customSection } from './student-custom-details-test-fixture';

const mocks = vi.hoisted(() => ({
  permissions: [] as { name: string; isGranted: boolean }[],
  replace: vi.fn(),
  query: 'student=student-1&view=details',
  pending: [] as {
    id: string;
    studentId: string;
    section: string;
    status: string;
    familyEmailRelationships: string[];
  }[],
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/student/profile',
  useRouter: () => ({ replace: mocks.replace }),
  useSearchParams: () => new URLSearchParams(mocks.query),
}));
vi.mock('react-redux', () => ({
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({ auth: { permissions: mocks.permissions } }),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden /> }));
vi.mock('./student-custom-runtime-field', () => ({
  StudentCustomRuntimeField: ({ field }: { field: { label: string } }) => (
    <input aria-label={field.label} readOnly />
  ),
}));
vi.mock('src/redux/student/records/student-record-changes-api', () => ({
  useGetStudentRecordChangesQuery: () => ({ currentData: { items: mocks.pending } }),
}));
vi.mock('./guardian-profile-email-dialog', () => ({
  default: ({
    studentId,
    relationship,
    onSaved,
    onClose,
  }: {
    studentId: string;
    relationship: string;
    onSaved: (change: { id: string; status: string }) => void;
    onClose: () => void;
  }) => (
    <div role="dialog" aria-label="Correct saved email">
      {studentId} · {relationship}
      <button
        type="button"
        onClick={() => {
          onSaved({ id: 'family-request-1', status: 'Pending' });
          onClose();
        }}
      >
        Submit correction
      </button>
    </div>
  ),
}));

const student = {
  studentId: 'student-1',
  firstName: 'Aarav',
  lastName: 'Shah',
  recordsAccess: 'Full',
} as StudentRecordProfile;

const family: RecordStructuredSection = {
  section: 'family',
  canEdit: true,
  hasData: true,
  isMasked: false,
  data: {
    fatherDetails: { fullName: 'Father', email: null },
    motherDetails: { fullName: 'Mother', email: 'mother@example.test' },
    guardianDetails: null,
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.permissions = [
    { name: 'Students.Records.Changes.View', isGranted: true },
    { name: 'Students.Records.Changes.Add', isGranted: true },
  ];
  mocks.query = 'student=student-1&view=details';
  mocks.pending = [];
});

it('opens the Family step from an App Login link even when the older form has no family section', () => {
  mocks.query += '&correctEmail=father';
  const source = customSource(
    [customSection([customField('STUDENT_NAME')], { id: 'student', name: 'Student' })],
    {}
  );
  source.definition!.layoutType = 1;
  render(
    <StudentFamilyEmailSection
      student={student}
      family={family}
      formInstanceId={source.formInstanceId}
      onSaved={vi.fn()}
    >
      <StudentRegistrationFormFields
        studentId={student.studentId}
        source={source}
        values={source.currentValues}
      />
    </StudentFamilyEmailSection>
  );
  expect(screen.getByRole('button', { name: 'Family' })).toHaveAttribute('aria-current', 'step');
  expect(screen.getByRole('dialog')).toHaveTextContent('student-1 · father');
  expect(document.getElementById('student-family-email')).toContainElement(
    screen.getByRole('button', { name: 'Add email for Father' })
  );
});

function renderFamilyEmail(props: { family?: typeof family; onSaved?: () => void } = {}) {
  return render(
    <StudentFamilyEmailSection
      student={student}
      family={props.family ?? family}
      onSaved={props.onSaved ?? vi.fn()}
    >
      <FamilyEmailFallback />
    </StudentFamilyEmailSection>
  );
}

it('opens only the linked eligible correction and preserves the request for profile review', () => {
  mocks.query += '&correctEmail=father';
  const onSaved = vi.fn();
  renderFamilyEmail({ onSaved });
  expect(screen.getByRole('dialog')).toHaveTextContent('student-1 · father');
  expect(
    screen.queryByRole('button', { name: 'Correct email for Mother' })
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Submit correction' }));
  expect(onSaved).toHaveBeenCalledOnce();
  expect(mocks.replace).toHaveBeenCalledWith('/student/profile?student=student-1&view=details', {
    scroll: false,
  });
  expect(screen.getByRole('link', { name: 'View email correction for Father' })).toHaveAttribute(
    'href',
    '/student/profile?student=student-1&view=history&reviewRequest=family-request-1'
  );
});

it('opens the existing review link rather than a duplicate form after reloading a correction URL', () => {
  mocks.query += '&correctEmail=father';
  mocks.pending = [
    {
      id: 'existing-father-correction',
      studentId: 'student-1',
      section: 'family',
      status: 'Pending',
      familyEmailRelationships: ['father'],
    },
  ];
  renderFamilyEmail();

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'View email correction for Father' })).toHaveAttribute(
    'href',
    '/student/profile?student=student-1&view=history&reviewRequest=existing-father-correction'
  );
});

it.each(['masked', 'missing grant', 'read-only'] as const)(
  'does not open an email correction for %s data even with a URL target',
  (restriction) => {
    mocks.query += '&correctEmail=father';
    if (restriction === 'missing grant') mocks.permissions.pop();
    renderFamilyEmail({
      family: {
        ...family,
        isMasked: restriction === 'masked',
        canEdit: restriction !== 'read-only',
      },
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add email for Father' })).not.toBeInTheDocument();
  }
);

it.each([
  { legacy: false, hasEmail: false },
  { legacy: false, hasEmail: true },
  { legacy: true, hasEmail: true },
])(
  'places the correction in the saved parent card with legacy=$legacy and email=$hasEmail',
  ({ legacy, hasEmail }) => {
    const name = legacy ? 'Parent or guardian' : 'Father Details';
    const source = customSource(
      [
        customSection([customField('STUDENT_NAME')], { id: 'student', name: 'Student' }),
        customSection(
          [
            customField(legacy ? 'GUARDIAN_NAME' : 'FATHER_NAME'),
            ...(legacy ? [customField('GUARDIAN_RELATION')] : []),
            ...(hasEmail
              ? [customField(legacy ? 'GUARDIAN_EMAIL' : 'FATHER_EMAIL', 3, { label: 'Email' })]
              : []),
          ],
          {
            id: 'father',
            code: legacy ? 'PARENT_GUARDIAN' : 'FATHER_DETAILS',
            name,
            stepId: 'family',
            stepCode: 'STEP_FAMILY',
            stepName: 'Family',
            stepDisplayOrder: 1,
          }
        ),
      ],
      legacy ? { GUARDIAN_RELATION: 'father' } : {}
    );
    source.definition!.layoutType = 1;
    render(
      <StudentFamilyEmailSection
        student={student}
        family={family}
        formInstanceId={source.formInstanceId}
        onSaved={vi.fn()}
      >
        <StudentRegistrationFormFields
          studentId={student.studentId}
          source={source}
          values={source.currentValues}
        />
      </StudentFamilyEmailSection>
    );
    expect(screen.queryByRole('button', { name: 'Add email for Father' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Family' }));
    const addEmail = screen.getByRole('button', { name: 'Add email for Father' });
    expect(screen.getByRole('heading', { name }).closest('section')).toContainElement(addEmail);
    if (hasEmail) {
      expect(screen.getByLabelText('Email')).toBeVisible();
      expect(screen.queryByText('Not provided')).not.toBeInTheDocument();
    } else expect(screen.getByText('Not provided')).toBeVisible();
  }
);

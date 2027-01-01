import type { StudentRecordDetails } from 'src/redux/student/records/student-record-details-api';

import dayjs from 'dayjs';
import { it, vi, expect } from 'vitest';
import { mswServer } from 'src/test/mswServer';
import { http, delay, HttpResponse } from 'msw';
import userEvent from '@testing-library/user-event';
import { shikshaMitraToast } from 'src/components/toast';
import { fDateTime, formatStr } from 'src/utils/format-time';
import { setCurrentYear } from 'src/redux/globalState/globalSlice';
import { act, screen, within, waitFor, fireEvent } from '@testing-library/react';

import { profileOverviewContacts } from './student-profile-overview-model';
import {
  profilePath,
  studentProfile,
  profileStudentId,
  profileNavigation,
  profileDetailsPath,
  renderStudentProfile,
  renderProfileToastAction,
} from './student-profile-test-fixture';

vi.mock('../admissions/admission-application-detail', () => ({
  default: ({
    applicationId,
    presentation,
    onClose,
  }: {
    applicationId: string;
    presentation: string;
    onClose: () => void;
  }) => (
    <div role="dialog" aria-label="Admission application" data-presentation={presentation}>
      {applicationId}
      <button type="button" onClick={onClose}>
        Close application
      </button>
    </div>
  ),
}));

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const details: StudentRecordDetails = {
  studentEmail: 'student@example.test',
  studentId: profileStudentId,
  recordsAccess: 'Full',
  structuredSections: [
    {
      section: 'general',
      hasData: true,
      isMasked: false,
      canEdit: false,
      data: {
        primaryContactNo: '+91-9000012345',
        email: 'student@example.test',
        address1: '12 School Road',
        address2: 'West Colony',
        city: 'Ahmedabad',
        state: { name: 'Gujarat', isoCode: 'GJ' },
        country: { name: 'India', isoCode: 'IN' },
        pincode: '380015',
      },
    },
    {
      section: 'family',
      hasData: true,
      isMasked: false,
      canEdit: false,
      data: {
        mainContactRelationship: 'guardian',
        guardianDetails: { fullName: 'Meera Patel', email: 'guardian@example.test' },
        fatherDetails: { fullName: 'Father name', email: 'father@example.test' },
      },
    },
  ],
  registrationSources: [],
  customDetailsMasked: false,
  customDetailsEditable: false,
};

it('shows the stored student photo in the profile header', async () => {
  mswServer.use(
    http.get(profilePath, () => HttpResponse.json({ data: { ...studentProfile, hasPhoto: true } })),
    http.get('*/api/students/records/:studentId/photo', ({ params }) =>
      params.studentId === profileStudentId
        ? new HttpResponse(new Uint8Array([137, 80, 78, 71]), {
            headers: { 'Content-Type': 'image/png' },
          })
        : new HttpResponse(null, { status: 404 })
    )
  );

  renderStudentProfile();

  const name = [studentProfile.firstName, studentProfile.middleName, studentProfile.lastName]
    .filter(Boolean)
    .join(' ');
  expect(await screen.findByRole('img', { name })).toHaveAttribute(
    'src',
    expect.stringMatching(/^blob:/)
  );
});

it('uses saved guardian data and formats saved location objects without confusing student and guardian email', () => {
  expect(profileOverviewContacts(details)).toEqual([
    { label: 'Main contact', value: 'Meera Patel' },
    { label: 'Relationship', value: 'Other guardian' },
    { label: 'Phone', value: undefined },
    { label: 'Email', value: 'guardian@example.test' },
    { label: 'Father', value: 'Father name' },
    { label: 'Mother', value: undefined },
    { label: 'Other guardian', value: 'Meera Patel' },
    { label: 'Address', value: '12 School Road, West Colony, Ahmedabad, Gujarat, 380015, India' },
  ]);
});

it('shows the saved father as the only parent contact and uses his own mailbox', () => {
  const withoutGuardian = {
    ...details,
    structuredSections: details.structuredSections.map((section) =>
      section.section === 'family'
        ? {
            ...section,
            data: { fatherDetails: { fullName: 'Father name', email: 'father@example.test' } },
          }
        : section
    ),
  };
  expect(profileOverviewContacts(withoutGuardian)).toEqual(
    expect.arrayContaining([
      { label: 'Main contact', value: 'Father name' },
      { label: 'Relationship', value: 'Father' },
      { label: 'Email', value: 'father@example.test' },
      { label: 'Other guardian', value: undefined },
    ])
  );
});

it.each(['missing', 'masked', 'parent fallback'] as const)('hides Student Email when the saved student email is %s', async (mode) => {
  const profileDetails = {
    ...details,
    studentEmail: mode === 'masked' ? details.studentEmail : null,
    structuredSections: details.structuredSections.map((section) =>
      section.section === 'general'
        ? { ...section, isMasked: mode === 'masked', data: { ...section.data, email: mode === 'missing' ? '' : mode === 'parent fallback' ? 'father@example.test' : section.data?.email } }
        : mode === 'parent fallback' && section.section === 'family'
          ? { ...section, data: { ...section.data, mainContactRelationship: 'father' } }
          : section
    ),
  };
  mswServer.use(
    http.get(profilePath, () => HttpResponse.json({ data: studentProfile })),
    http.get(profileDetailsPath, () => HttpResponse.json({ data: profileDetails }))
  );
  renderStudentProfile();
  expect(await screen.findByText(mode === 'parent fallback' ? 'father@example.test' : 'guardian@example.test')).toBeVisible();
  expect(screen.getByText(mode === 'parent fallback' ? 'Parent Email' : 'Guardian Email')).toBeVisible();
  expect(screen.queryByText('Student Email')).not.toBeInTheDocument();
  expect(screen.queryByText('student@example.test')).not.toBeInTheDocument();
});

it.each(['masked sections', 'summary access'])('does not reveal saved values under %s', (mode) => {
  const restricted: StudentRecordDetails = {
    ...details,
    recordsAccess: mode === 'summary access' ? 'Summary' : 'Full',
    structuredSections: details.structuredSections.map((section) => ({
      ...section,
      isMasked: mode === 'masked sections',
    })),
  };
  expect(profileOverviewContacts(restricted).every((field) => field.value === 'Restricted')).toBe(
    true
  );
});

it('renders the approved overview with actual saved contacts and retains detail/history navigation', async () => {
  mswServer.use(
    http.get(profilePath, () =>
      HttpResponse.json({ data: { ...studentProfile, entrySource: 'LegacyOverride' } })
    ),
    http.get(profileDetailsPath, () => HttpResponse.json({ data: details }))
  );
  const { dispatch } = renderStudentProfile();
  act(() => {
    dispatch(
      setCurrentYear({
        id: 'current-year',
        name: '2026–2027',
        boards: [
          {
            id: 'board',
            name: 'CBSE',
            educationMediums: [{ id: studentProfile.academicMediumId, name: 'English' }],
          },
        ],
      })
    );
  });
  expect(await screen.findByText('guardian@example.test')).toBeVisible();
  const summary = screen.getByRole('region', { name: 'Student Details' });
  expect(summary).not.toHaveTextContent('Record source');
  expect(summary).not.toHaveTextContent('Personal & Academic');
  expect(summary).not.toHaveTextContent('Approved historical entry');
  expect(within(summary).getByText('Main school contact')).toBeVisible();
  expect(within(summary).getByText('Other guardian')).toBeVisible();
  expect(within(summary).getByText('Guardian Email').nextElementSibling).toHaveTextContent(
    'guardian@example.test'
  );
  expect(screen.getByText('Date of birth').nextElementSibling).toHaveTextContent('01/04/2016');
  expect(screen.getByRole('region', { name: 'Student Details' })).toBeVisible();
  expect(screen.getByRole('region', { name: 'Admission & Onboarding' })).toBeVisible();
  expect(screen.getByRole('region', { name: 'Recent Changes' })).toBeVisible();
  expect(within(summary).getByText('Meera Patel')).toBeVisible();
  expect(within(summary).queryByText('Father name')).not.toBeInTheDocument();
  expect(within(summary).getByText('Student Email').nextElementSibling).toHaveTextContent('student@example.test');
  expect(
    screen.getByText('12 School Road, West Colony, Ahmedabad, Gujarat, 380015, India')
  ).toBeVisible();
  expect(screen.getByRole('region', { name: 'Student identity' })).toHaveTextContent(
    /CBSE.*English.*GR-2026-00123.*Roll no\. 7.*Grade 5 · A/
  );
  expect(within(summary).getByRole('heading', { name: 'Parents & Contact' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Manage contacts' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Change division' })).not.toBeInTheDocument();
  expect(screen.getByRole('tab', { name: 'History' })).toHaveAttribute(
    'href',
    '/student/profile?view=history'
  );
  await userEvent.click(screen.getByRole('tab', { name: 'Details' }));
  expect(await screen.findByText('No Registration form available')).toBeVisible();
});

it('expands and collapses a clipped address directly with the pointer or keyboard', async () => {
  const address = '12 School Road, West Colony, Ahmedabad, Gujarat, 380015, India';
  const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(160);
  const height = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(40);
  const scrollHeight = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(60);
  try {
    mswServer.use(
      http.get(profilePath, () => HttpResponse.json({ data: studentProfile })),
      http.get(profileDetailsPath, () => HttpResponse.json({ data: details }))
    );
    renderStudentProfile();
    const user = userEvent.setup();
    const trigger = await screen.findByRole('button', { name: address });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Show more')).not.toBeInTheDocument();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    act(() => trigger.focus());
    await user.keyboard('{Enter}');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await user.hover(trigger);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(address);
  } finally {
    width.mockRestore();
    height.mockRestore();
    scrollHeight.mockRestore();
  }
});

it('shows recent changes with timestamps and a shortcut to the existing History tab', async () => {
  const changedAt = '2026-09-03T08:15:00Z';
  mswServer.use(
    http.get(profilePath, () => HttpResponse.json({ data: studentProfile })),
    http.get('*/api/students/records/changes', () =>
      HttpResponse.json({
        data: {
          totalCount: 1,
          items: [{ id: 'change-1', section: 'photo', status: 'Applied', creationTime: changedAt }],
        },
      })
    )
  );
  renderStudentProfile(profileStudentId, [
    'Students.Records.StudentList.View',
    'Students.Records.Changes.View',
  ]);
  const table = within(await screen.findByRole('table', { name: 'Recent Changes' }));
  expect(table.getByRole('columnheader', { name: 'Date & time' })).toBeVisible();
  expect(table.getByText(fDateTime(changedAt, formatStr.split.dateTime)!)).toBeVisible();
  expect(screen.getByRole('link', { name: 'View full history' })).toHaveAttribute(
    'href',
    screen.getByRole('tab', { name: 'History' }).getAttribute('href')
  );
});

it('filters audit history by date before paging and restores all dates when cleared', async () => {
  const user = userEvent.setup();
  const requests: URLSearchParams[] = [];
  profileNavigation.query = '?view=history';
  mswServer.use(
    http.get(profilePath, () => HttpResponse.json({ data: studentProfile })),
    http.get('*/api/students/records/changes', ({ request }) => {
      const params = new URL(request.url).searchParams;
      requests.push(params);
      return HttpResponse.json({
        data: {
          totalCount: params.has('createdFrom') ? 0 : 26,
          items: params.has('createdFrom')
            ? []
            : [
                {
                  id: 'change-1',
                  section: 'photo',
                  status: 'Applied',
                  creationTime: '2026-12-03T08:15:00Z',
                },
              ],
        },
      });
    })
  );
  renderStudentProfile(profileStudentId, [
    'Students.Records.StudentList.View',
    'Students.Records.Changes.View',
  ]);
  await user.click(await screen.findByRole('button', { name: 'Go to page 2' }));
  await waitFor(() => expect(requests.at(-1)?.get('skipCount')).toBe('25'));
  expect(screen.queryByRole('button', { name: 'Choose month' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Choose date' }));
  await user.click(await screen.findByRole('gridcell', { name: '15' }));
  const date = dayjs().date(15).startOf('day');
  expect(await screen.findByText('No record changes on this date')).toBeVisible();
  expect(requests.at(-1)?.get('skipCount')).toBe('0');
  expect(requests.at(-1)?.get('createdFrom')).toBe(date.toISOString());
  expect(requests.at(-1)?.get('createdBefore')).toBe(date.add(1, 'day').toISOString());
  await user.click(screen.getByRole('button', { name: 'Clear filter' }));
  expect(await screen.findByText('Photo updated')).toBeVisible();
});

it('keeps the primary tabs navigable and disables coming soon modules', async () => {
  mswServer.use(http.get(profilePath, () => HttpResponse.json({ data: studentProfile })));
  const modules = ['Attendance', 'Academic', 'Finance', 'Communications'];
  profileNavigation.query = '?view=finance&search=Riya';
  renderStudentProfile(
    profileStudentId,
    undefined,
    undefined,
    modules.map((label) => ({
      value: label.toLowerCase(),
      label,
      icon: <span />,
      component: () => <p>{label} content</p>,
    }))
  );

  expect(await screen.findByRole('tabpanel', { name: 'Finance' })).toHaveTextContent(
    'Finance content'
  );
  expect(screen.getByRole('tab', { name: 'Finance' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getAllByRole('tab').slice(-2)).toEqual([
    screen.getByRole('tab', { name: 'Finance' }),
    screen.getByRole('tab', { name: 'History' }),
  ]);
  expect(screen.getByRole('tab', { name: 'Academic' })).toHaveAttribute(
    'href',
    '/student/profile?view=academic&search=Riya'
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Related modules' }));
  const menu = within(screen.getByRole('menu'));
  expect(menu.getAllByRole('menuitem')).toHaveLength(1);
  const communications = menu.getByRole('menuitem', { name: 'Communications Coming soon' });
  expect(communications).toBeVisible();
  expect(communications).toHaveAttribute('aria-disabled', 'true');
  expect(communications).not.toHaveAttribute('href');
  fireEvent.click(communications);
  await user.keyboard('{ArrowDown}{Enter}');
  expect(profileNavigation.push).not.toHaveBeenCalled();
  expect(screen.getByRole('menu')).toBeVisible();
  await user.keyboard('{Escape}');
  await user.click(screen.getByRole('tab', { name: 'Attendance' }));
  expect(await screen.findByRole('tabpanel', { name: 'Attendance' })).toHaveTextContent(
    'Attendance content'
  );
  expect(screen.queryByText('Finance content')).not.toBeInTheDocument();
});

it('opens Transport as a primary tab from the compatible transport view URL', async () => {
  mswServer.use(http.get(profilePath, () => HttpResponse.json({ data: studentProfile })));
  profileNavigation.query = '?view=transport&search=Riya';
  renderStudentProfile(profileStudentId, undefined, undefined, [
    {
      value: 'transportation',
      label: 'Transport',
      icon: <span />,
      component: () => <p>Transport service content</p>,
    },
  ]);
  expect(await screen.findByRole('tabpanel', { name: 'Transport' })).toHaveTextContent(
    'Transport service content'
  );
  expect(screen.getByRole('tab', { name: 'Transport' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('tab', { name: 'Transport' })).toHaveAttribute(
    'href',
    '/student/profile?view=transportation&search=Riya'
  );
});

it('explains each saved overview section through keyboard-accessible help without changing student context', async () => {
  mswServer.use(
    http.get(profilePath, () => HttpResponse.json({ data: studentProfile })),
    http.get(profileDetailsPath, () => HttpResponse.json({ data: details }))
  );
  renderStudentProfile();
  await screen.findByText('guardian@example.test');
  const overview = screen.getByRole('tab', { name: 'Overview' });
  const user = userEvent.setup();
  const sections = [
    ['Student Details', 'Saved personal, academic and family contact information.'],
    [
      'Admission & Onboarding',
      'Linked admission, enrollment activation and portal credential status',
    ],
    ['Recent Changes', 'The latest recorded changes.'],
  ] as const;
  await sections.reduce(async (previous, [title, explanation]) => {
    await previous;
    expect(screen.getByRole('heading', { name: title })).toBeVisible();
    const help = screen.getByRole('button', { name: `${title} information` });
    await user.keyboard('{Tab}');
    act(() => help.focus());
    expect(help).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent(explanation);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
  }, Promise.resolve());
  expect(screen.getByRole('tab', { name: 'Overview' })).toBe(overview);
  expect(screen.getByText('Date of birth').nextElementSibling).toHaveTextContent('01/04/2016');
  expect(screen.getByText('guardian@example.test')).toBeVisible();
});

it('keeps a missing source and absent contact values empty instead of inventing historical or family data', async () => {
  mswServer.use(http.get(profilePath, () => HttpResponse.json({ data: studentProfile })));
  renderStudentProfile();
  await screen.findByText('Aanya Patel');
  expect(screen.queryByText('Historical record')).not.toBeInTheDocument();
  expect(screen.getByText('Not linked')).toBeVisible();
  expect(screen.getByText('No linked journey available.')).toBeVisible();
  expect(screen.queryByText('Meera Patel')).not.toBeInTheDocument();
});

it('shows the saved academic year in the summary rather than inferring the current year', async () => {
  mswServer.use(
    http.get(profilePath, () =>
      HttpResponse.json({
        data: {
          ...studentProfile,
          academicYearId: 'previous-year',
          enrollmentHistory: [
            {
              id: 'enrollment-1',
              academicYearId: 'previous-year',
              academicYearName: '2025–2026',
              isActive: false,
            },
          ],
        },
      })
    )
  );
  renderStudentProfile();
  const summary = await screen.findByRole('region', { name: 'Student Details' });
  expect(summary).toHaveTextContent('2025–2026');
  expect(screen.getByRole('region', { name: 'Student identity' })).not.toHaveTextContent(
    '2025–2026'
  );
  expect(screen.getAllByText('Academic year')).toHaveLength(1);
  await userEvent.click(screen.getByRole('tab', { name: 'Details' }));
  expect(await screen.findByText('No Registration form available')).toBeVisible();
  expect(screen.getByRole('region', { name: 'Student identity' })).toBeVisible();
});

it.each([
  ['Students.Admissions.Applications.View', 'View Admission'],
  ['Students.Onboarding.View', 'Continue Onboarding'],
])('retains the separately authorized journey action for %s', async (permission, action) => {
  mswServer.use(
    http.get(profilePath, () =>
      HttpResponse.json({
        data: {
          ...studentProfile,
          academicYearId: 'year-1',
          admissionOnboarding: [
            {
              applicationId: 'application-1',
              applicationNumber: 'APP-001',
              academicYearId: 'year-1',
              finalizedAt: '2026-09-02T08:00:00Z',
              onboardingCaseId: 'case-1',
              status: 'Activated',
              activatedAt: '2026-09-03T08:00:00Z',
              credentialsStatus: 'Failed',
            },
          ],
        },
      })
    )
  );
  renderStudentProfile(profileStudentId, ['Students.Records.StudentList.View', permission]);
  const activity = await screen.findByRole('region', { name: 'Admission & Onboarding' });
  const milestones = within(activity).getByRole('table', { name: 'Admission & Onboarding' });
  expect(within(milestones).getByRole('rowheader', { name: 'Enrollment activated' })).toBeVisible();
  if (action === 'View Admission') {
    await userEvent.click(within(activity).getByRole('button', { name: action }));
    const drawer = screen.getByRole('dialog', { name: 'Admission application' });
    expect(drawer).toHaveAttribute('data-presentation', 'drawer');
    expect(drawer).toHaveTextContent('application-1');
    expect(profileNavigation.push).not.toHaveBeenCalled();
    await userEvent.click(within(drawer).getByRole('button', { name: 'Close application' }));
    expect(drawer).not.toBeInTheDocument();
    expect(activity).toBeVisible();
  } else {
    expect(within(activity).getByRole('link', { name: action })).toHaveAttribute(
      'href',
      expect.stringContaining('case=case-1')
    );
  }
  expect(
    within(activity).queryByRole(action === 'View Admission' ? 'link' : 'button', {
      name: action === 'View Admission' ? 'Continue Onboarding' : 'View Admission',
    })
  ).not.toBeInTheDocument();
  expect(within(activity).getByText('Failed')).toBeVisible();
  expect(within(activity).getAllByText('APP-001')).toHaveLength(1);
});

it('keeps the profile context and shows a contact skeleton while saved details are loading', async () => {
  mswServer.use(
    http.get(profilePath, () => HttpResponse.json({ data: studentProfile })),
    http.get(profileDetailsPath, async () => {
      await delay(250);
      return HttpResponse.json({ data: details });
    })
  );
  renderStudentProfile();
  expect(await screen.findByLabelText('Loading parents and contact details')).toBeVisible();
  expect(screen.getByRole('tab', { name: 'Overview' })).toBeVisible();
  expect(await screen.findByText('guardian@example.test')).toBeVisible();
});

it('reports a failed contact read through the standard toast and retries without replacing the current profile', async () => {
  let reads = 0;
  const toast = vi.spyOn(shikshaMitraToast, 'error');
  mswServer.use(
    http.get(profilePath, () => HttpResponse.json({ data: studentProfile })),
    http.get(profileDetailsPath, () => {
      reads += 1;
      return reads === 1
        ? HttpResponse.json({ error: { message: 'Unavailable' } }, { status: 503 })
        : HttpResponse.json({ data: details });
    })
  );
  renderStudentProfile();
  try {
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Student details could not be loaded. Your profile context has been kept.',
        })
      )
    );
    expect(screen.getByRole('tab', { name: 'Overview' })).toBeVisible();
    expect(screen.getByText('Aanya Patel')).toBeVisible();
    expect(
      screen.queryByText(/Parents and contact details could not be loaded/)
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry details' })).not.toBeInTheDocument();
    expect(screen.queryByText('guardian@example.test')).not.toBeInTheDocument();
    const overview = screen.getByRole('tab', { name: 'Overview' });
    const notice = toast.mock.calls.findLast(
      ([options]) =>
        options.message ===
        'Student details could not be loaded. Your profile context has been kept.'
    )?.[0];
    const recovery = renderProfileToastAction(notice);
    await userEvent.click(
      within(recovery.container).getByRole('button', { name: 'Retry details' })
    );
    expect(await screen.findByText('guardian@example.test')).toBeVisible();
    expect(reads).toBe(2);
    expect(screen.getByRole('tab', { name: 'Overview' })).toBe(overview);
  } finally {
    toast.mockRestore();
  }
});

it('retains the restricted history message without a false empty state or a history API request', async () => {
  mswServer.use(http.get(profilePath, () => HttpResponse.json({ data: studentProfile })));
  renderStudentProfile();
  await screen.findByText('Aanya Patel');
  const activity = screen.getByRole('region', { name: 'Recent Changes' });
  expect(
    within(activity).getByText('Record change history is not available with your current access.')
  ).toBeVisible();
  expect(within(activity).queryByText('No record changes are available.')).not.toBeInTheDocument();
});

it('reports overview history failures once through the Student toast without an inline error or empty state', async () => {
  const toast = vi.spyOn(shikshaMitraToast, 'error');
  mswServer.use(
    http.get(profilePath, () => HttpResponse.json({ data: studentProfile })),
    http.get('*/api/students/records/changes', () =>
      HttpResponse.json({ error: { message: 'Unavailable' } }, { status: 503 })
    )
  );
  try {
    renderStudentProfile(profileStudentId, [
      'Students.Records.StudentList.View',
      'Students.Records.Changes.View',
    ]);
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Record change history could not be loaded.' })
      )
    );
    const recent = screen.getByRole('region', { name: 'Recent Changes' });
    expect(
      within(recent).queryByText('Recent changes could not be loaded.')
    ).not.toBeInTheDocument();
    expect(within(recent).queryByText('No record changes are available.')).not.toBeInTheDocument();
    expect(within(recent).queryByRole('button', { name: /Retry/ })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
  } finally {
    toast.mockRestore();
  }
});

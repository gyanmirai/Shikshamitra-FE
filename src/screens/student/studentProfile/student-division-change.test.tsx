import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { it, vi, expect, describe } from 'vitest';
import { shikshaMitraToast } from 'src/components/toast';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';

import { profilePath, studentProfile, renderStudentProfile } from './student-profile-test-fixture';

const year = 'ad400005-0000-4000-8000-000000000001';
const divisionPath = '*/api/students/records/changes/students/:studentId/division-change';
const changesPermissions = [
  'Students.Records.StudentList.View',
  'Students.Records.Changes.View',
  'Students.Records.Changes.Add',
];
const profile = {
  ...studentProfile,
  academicYearId: year,
  recordsAccess: 'Full',
  placementEditable: true,
  enrollmentHistory: [{ id: 'enrollment', academicYearId: year, isActive: true }],
};
const options = {
  academicYearId: year,
  standardName: 'Grade 5',
  divisionId: studentProfile.divisionId,
  rollNumber: 7,
  snapshot: 'placement-token',
  divisions: [{ id: 'division-b', name: 'B' }],
};

function mockProfile(overrides = {}) {
  mswServer.use(
    http.get(profilePath, () => HttpResponse.json({ data: { ...profile, ...overrides } })),
    http.get('*/api/students/records/changes', () =>
      HttpResponse.json({ items: [], totalCount: 0 })
    ),
    http.get(divisionPath, () => HttpResponse.json({ data: options }))
  );
}

async function fillDivisionRequest() {
  fireEvent.click(await screen.findByRole('button', { name: 'Change division' }));
  const drawer = within(await screen.findByRole('dialog', { name: 'Change Division' }));
  expect(await drawer.findByText('Grade 5')).toBeVisible();
  expect(drawer.getByText('7')).toBeVisible();
  expect(drawer.queryByRole('textbox', { name: 'Roll number' })).not.toBeInTheDocument();
  expect(drawer.queryByRole('combobox', { name: 'Class' })).not.toBeInTheDocument();
  fireEvent.mouseDown(drawer.getByRole('combobox', { name: /new division/i }));
  fireEvent.click(await screen.findByRole('option', { name: 'B' }));
  fireEvent.change(drawer.getByRole('textbox', { name: /reason/i }), {
    target: { value: '  Balance the class groups  ' },
  });
  return drawer;
}

describe('Student Profile division change', () => {
  it('explains missing alternate divisions with an info toast and a close-only dialog', async () => {
    const info = vi.spyOn(shikshaMitraToast, 'info').mockReturnValue('no-alternate-divisions');
    try {
      mockProfile();
      mswServer.use(http.get(divisionPath, () => HttpResponse.json({ ...options, divisions: [] })));
      renderStudentProfile(studentProfile.studentId, changesPermissions);
      fireEvent.click(await screen.findByRole('button', { name: 'Change division' }));
      const dialog = within(await screen.findByRole('dialog', { name: 'Change Division' }));
      expect(await dialog.findByText('Grade 5')).toBeVisible();
      expect(info).toHaveBeenCalledExactlyOnceWith({
        message: 'There are no other divisions available in this class.',
      });
      expect(dialog.queryByText(/no other divisions/)).not.toBeInTheDocument();
      expect(dialog.queryByRole('combobox')).not.toBeInTheDocument();
      expect(dialog.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
      fireEvent.click(dialog.getByRole('button', { name: /^Close$/ }));
      expect(screen.queryByRole('dialog', { name: 'Change Division' })).not.toBeInTheDocument();
    } finally {
      info.mockRestore();
    }
  });

  it('submits only a division, reason, and request safeguards, then links to pending review', async () => {
    mockProfile();
    let submission: unknown;
    mswServer.use(
      http.post(divisionPath, async ({ request }) => {
        submission = await request.json();
        return HttpResponse.json({ id: 'pending-division', status: 'Pending' });
      })
    );
    renderStudentProfile(studentProfile.studentId, changesPermissions);
    const drawer = await fillDivisionRequest();
    fireEvent.click(drawer.getByRole('button', { name: 'Submit' }));

    const request = await screen.findByRole('link', { name: 'View division change request' });
    expect(request.getAttribute('href')).toContain('request=pending-division');
    expect(submission).toEqual({
      divisionId: 'division-b',
      reason: 'Balance the class groups',
      expectedSnapshot: 'placement-token',
      clientKey: expect.any(String),
    });
    expect(screen.getByText('Grade 5 · A')).toBeVisible();
  });

  it('refreshes the saved profile after an immediately applied change', async () => {
    mockProfile();
    let applied = false;
    mswServer.use(
      http.get(profilePath, () =>
        HttpResponse.json({
          data: applied ? { ...profile, divisionId: 'division-b', divisionName: 'B' } : profile,
        })
      ),
      http.post(divisionPath, () => {
        applied = true;
        return HttpResponse.json({ id: 'applied-division', status: 'Applied' });
      })
    );
    renderStudentProfile(studentProfile.studentId, changesPermissions);
    const drawer = await fillDivisionRequest();
    fireEvent.click(drawer.getByRole('button', { name: 'Submit' }));

    expect(await screen.findByText('Grade 5 · B')).toBeVisible();
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Change Division' })).not.toBeInTheDocument()
    );
  });

  it('keeps the reason across a stale snapshot and requires a new division selection', async () => {
    mockProfile();
    let posted = 0;
    let postedSnapshot: string | undefined;
    mswServer.use(
      http.get(divisionPath, () =>
        HttpResponse.json({ ...options, snapshot: posted ? 'fresh-token' : options.snapshot })
      ),
      http.post(divisionPath, async ({ request }) => {
        posted += 1;
        const body = (await request.json()) as { expectedSnapshot: string };
        postedSnapshot = body.expectedSnapshot;
        return posted === 1
          ? HttpResponse.json(
              { error: { code: 'Students:Records:StaleSnapshot' } },
              { status: 409 }
            )
          : HttpResponse.json({ id: 'division-after-refresh', status: 'Pending' });
      })
    );
    renderStudentProfile(studentProfile.studentId, changesPermissions);
    const drawer = await fillDivisionRequest();
    fireEvent.click(drawer.getByRole('button', { name: 'Submit' }));
    fireEvent.click(await drawer.findByRole('button', { name: 'Refresh options' }));

    const select = drawer.getByRole('combobox', { name: /new division/i });
    await waitFor(() => expect(select).not.toHaveAttribute('aria-disabled', 'true'));
    expect(drawer.getByRole('textbox', { name: /reason/i })).toHaveValue(
      '  Balance the class groups  '
    );
    expect(select).not.toHaveTextContent('B');
    fireEvent.mouseDown(select);
    fireEvent.click(await screen.findByRole('option', { name: 'B' }));
    fireEvent.click(drawer.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByRole('link', { name: 'View division change request' })).toBeVisible();
    expect(postedSnapshot).toBe('fresh-token');
  });

  it('blocks an options response belonging to a different enrollment year', async () => {
    mockProfile();
    mswServer.use(
      http.get(divisionPath, () => HttpResponse.json({ ...options, academicYearId: 'other-year' }))
    );
    renderStudentProfile(studentProfile.studentId, changesPermissions);
    fireEvent.click(await screen.findByRole('button', { name: 'Change division' }));
    const drawer = within(await screen.findByRole('dialog', { name: 'Change Division' }));
    expect(await drawer.findByText(/current enrollment year/)).toBeVisible();
    expect(drawer.getByRole('button', { name: 'Submit' })).toBeDisabled();
    expect(drawer.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('hides the action when the selected profile year differs from the response year', async () => {
    mockProfile();
    renderStudentProfile(studentProfile.studentId, changesPermissions, { id: 'archived-year' });
    expect(await screen.findByText('Grade 5 · A')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Change division' })).not.toBeInTheDocument();
  });

  it.each([
    { overrides: { enrollmentHistory: [] }, permissions: changesPermissions },
    { overrides: {}, permissions: changesPermissions.slice(0, 2) },
    { overrides: {}, permissions: [changesPermissions[0], changesPermissions[2]] },
    { overrides: { placementEditable: false }, permissions: changesPermissions },
    { overrides: { status: 7 }, permissions: changesPermissions },
  ])(
    'hides the action when enrollment, placement access, or a grant is missing %#',
    async ({ overrides, permissions }) => {
      mockProfile(overrides);
      renderStudentProfile(studentProfile.studentId, permissions);
      expect(await screen.findByText('Grade 5 · A')).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Change division' })).not.toBeInTheDocument();
    }
  );
});

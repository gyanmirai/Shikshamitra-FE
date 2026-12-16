import type { GrantedPermission } from 'src/utils/permissions';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { createTheme } from 'src/theme/create-theme';
import { ThemeProvider } from '@mui/material/styles';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { academicPermissions } from 'src/constants/academic-menu';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import { AcademicDesignAttention } from './academic-design-attention';
import { useAcademicDesignAttention } from './use-academic-design-attention';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const endpoint = '*/api/academic/dashboard/insights/attention';
const date = '2026-12-11';
const input = {
  academicYearId: 'year-a',
  boardId: 'board-a',
  educationMediumId: 'medium-a',
  standardId: 'standard-a',
  divisionId: 'division-a',
  accessKey: 'tenant-a:user-a:1',
};
const grant = (name: string): GrantedPermission => ({ name, isGranted: true });
const timetableGrants = [
  grant(academicPermissions.root),
  grant(academicPermissions.timetable.root),
  grant(`${academicPermissions.timetable.management}.View`),
];
const lessonGrant = grant(`${academicPermissions.curriculum.lessonPlan}.View`);
const administratorGrants: GrantedPermission[] = [
  ...timetableGrants,
  grant(academicPermissions.curriculum.root),
  { ...lessonGrant, grantedByBuiltInAdmin: true },
];
const marksGrants = [
  grant(academicPermissions.root),
  grant(academicPermissions.examination.root),
  grant(`${academicPermissions.examination.recordMarks}.View`),
];
const submittedMarks = {
  examId: 'exam-a',
  standardId: 'class-a',
  divisionId: 'division-a',
  subjectId: 'math',
  examName: 'Term assessment',
  subjectName: 'Mathematics',
  divisionLabel: 'Class 9 / A',
  examDate: '2026-10-15',
  status: 'submitted',
};
const underVerificationMarks = {
  ...submittedMarks,
  examId: 'exam-b',
  subjectId: 'english',
  examName: 'Unit assessment',
  subjectName: 'English',
  examDate: '2026-11-07',
  status: 'underVerification',
};
const ready = {
  date,
  status: 'ready',
  items: [
    { key: 'uncoveredPeriods', count: 3 },
    { key: 'missingLessonLogs', count: 2 },
  ],
};

function Fixture({
  role,
  permissions,
  scope,
}: {
  role: string;
  permissions: GrantedPermission[];
  scope: typeof input;
}) {
  const attention = useAcademicDesignAttention({ enabled: true, role, permissions, scope });
  return <AcademicDesignAttention attention={attention} permissions={permissions} scope={scope} />;
}

function mount() {
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  const tree = (role: string, permissions: GrantedPermission[], scope = input) => (
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <Fixture role={role} permissions={permissions} scope={scope} />
      </ThemeProvider>
    </Provider>
  );
  return { store, tree };
}

describe('academic dashboard attention', () => {
  beforeEach(() => mswServer.use(http.get('*/api/auth/session', () => HttpResponse.json(null))));

  it('shows both dated destinations and sends only the requested academic scope', async () => {
    const requests: URL[] = [];
    mswServer.use(
      http.get(endpoint, ({ request }) => {
        requests.push(new URL(request.url));
        return HttpResponse.json(ready);
      })
    );
    const { tree } = mount();
    render(tree('admin', administratorGrants));
    const issues = within(await screen.findByRole('list', { name: 'Academic attention items' }));
    expect(issues.getByRole('link', { name: /Uncovered periods/ })).toHaveAttribute(
      'href',
      `/academic/newTimetable?view=class&date=${date}`
    );
    expect(issues.getByRole('link', { name: /Missing lesson logs/ })).toHaveAttribute(
      'href',
      `/academic/lesson-plan?view=lessonLogHeatmap&logDate=${date}`
    );
    expect(issues.getByText('3')).toBeVisible();
    expect(issues.getByText('2')).toBeVisible();
    expect(requests).toHaveLength(1);
    expect(Object.fromEntries(requests[0].searchParams)).toEqual({
      academicYearId: 'year-a',
      boardId: 'board-a',
      educationMediumId: 'medium-a',
      standardId: 'standard-a',
      divisionId: 'division-a',
    });
  });

  it('skips personal views and withholds the missing log source without the built-in admin grant', async () => {
    const requests = vi.fn(() => HttpResponse.json(ready));
    mswServer.use(http.get(endpoint, requests));
    const { tree } = mount();
    const withTeacherGrant = [
      ...timetableGrants,
      grant(academicPermissions.curriculum.root),
      lessonGrant,
    ];
    const { rerender } = render(tree('parent', administratorGrants));
    expect(screen.queryByRole('region', { name: 'Needs Attention' })).not.toBeInTheDocument();
    rerender(tree('teacher', withTeacherGrant));
    expect(await screen.findByRole('link', { name: /Uncovered periods/ })).toBeVisible();
    expect(screen.queryByText('Missing lesson logs')).not.toBeInTheDocument();
    expect(requests).toHaveBeenCalledOnce();
  });

  it('does not fetch for a user holding only a timetable parent grant', () => {
    const { tree } = mount();
    render(tree('teacher', [grant(academicPermissions.timetable.management)]));
    expect(screen.queryByRole('region', { name: 'Needs Attention' })).not.toBeInTheDocument();
  });

  it('opens the overdue plans for the chosen class and refreshes after plan changes', async () => {
    let count = 3;
    mswServer.use(
      http.get(endpoint, () =>
        HttpResponse.json({
          date,
          status: 'ready',
          items: [],
          overdueLessonPlans: {
            count,
            classes: count
              ? [
                  { standardId: 'standard-a', className: 'Class 9', count: 2 },
                  { standardId: 'standard-b', className: 'Class 10', count: 1 },
                ]
              : [],
          },
        })
      )
    );
    const { store, tree } = mount();
    render(
      tree(
        'teacher',
        [grant(academicPermissions.root), grant(academicPermissions.curriculum.root), lessonGrant],
        {
          ...input,
          standardId: '',
          divisionId: '',
        }
      )
    );
    const overdue = within(await screen.findByRole('region', { name: 'Overdue Lesson Plans' }));
    const link = await overdue.findByRole('link', { name: /Class 9/ });
    const href = new URL(link.getAttribute('href')!, 'http://localhost');
    expect(href.pathname).toBe('/academic/lesson-plan');
    expect(Object.fromEntries(href.searchParams)).toEqual({
      view: 'lessonList',
      overdue: '1',
      academicYearId: 'year-a',
      boardId: 'board-a',
      academicMediumId: 'medium-a',
      standardId: 'standard-a',
    });
    expect(overdue.getByText('3')).toBeVisible();
    count = 0;
    act(() => {
      store.dispatch(api.util.invalidateTags(['LessonPlan']));
    });
    expect(await overdue.findByText('0')).toBeVisible();
    expect(overdue.queryByRole('link')).not.toBeInTheDocument();
  });

  it('keeps zero daily counts separate from overdue plans for a selected division', async () => {
    mswServer.use(
      http.get(endpoint, () =>
        HttpResponse.json({
          date,
          status: 'ready',
          items: [{ key: 'missingLessonLogs', count: 0 }],
          overdueLessonPlans: {
            count: 1,
            classes: [{ standardId: input.standardId, className: 'Class 9', count: 1 }],
          },
        })
      )
    );
    const { tree } = mount();
    render(tree('admin', administratorGrants));
    const link = await screen.findByRole('link', { name: /overdue lesson plans for Class 9/ });
    expect(link).toHaveAttribute('href', expect.stringContaining(`divisionId=${input.divisionId}`));
    expect(screen.getByText('No issues in the available daily checks.')).toBeVisible();
    expect(screen.getByText('Uncovered periods could not be checked in this scope.')).toBeVisible();
    expect(screen.getByText('11 Dec 2026')).toHaveAttribute('datetime', date);
  });

  it('distinguishes recorded zero from an unavailable check and retries transport failures', async () => {
    let state = 'unavailable';
    mswServer.use(
      http.get(endpoint, () => {
        if (state === 'error')
          return HttpResponse.json({ error: 'Internal failure' }, { status: 500 });
        return HttpResponse.json(
          state === 'unavailable'
            ? { date, status: state, items: [] }
            : { date, status: state, items: [{ key: 'uncoveredPeriods', count: 0 }] }
        );
      })
    );
    const { store, tree } = mount();
    render(tree('admin', administratorGrants));
    expect(
      await screen.findByText('Academic attention counts are unavailable for this scope.')
    ).toBeVisible();
    state = 'error';
    act(() => {
      store.dispatch(api.util.invalidateTags(['TimetableManagement']));
    });
    expect(await screen.findByText('Could not load academic attention counts.')).toBeVisible();
    expect(screen.queryByText('Internal failure')).not.toBeInTheDocument();
    state = 'ready';
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(
      await screen.findByText('No issues need attention for the available checks.')
    ).toBeVisible();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('refreshes the matching lesson-log date and isolates a new account key', async () => {
    let requests = 0;
    mswServer.use(
      http.get(endpoint, () => {
        requests += 1;
        return HttpResponse.json({
          ...ready,
          items: [{ key: 'missingLessonLogs', count: requests }],
        });
      })
    );
    const { store, tree } = mount();
    const { rerender } = render(tree('admin', administratorGrants));
    expect(await screen.findByText('1')).toBeVisible();
    act(() => {
      store.dispatch(
        api.util.invalidateTags([{ type: 'LessonLogPeriods', id: `year-a:medium-a:${date}` }])
      );
    });
    expect(await screen.findByText('2')).toBeVisible();
    rerender(tree('admin', administratorGrants, { ...input, accessKey: 'tenant-a:user-b:1' }));
    expect(screen.queryByText('2')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('3')).toBeVisible());
    expect(requests).toBe(3);
  });

  it('fetches with Marks View alone and opens the preview subjects in their exam months', async () => {
    const requests = vi.fn(() =>
      HttpResponse.json({
        date,
        status: 'unavailable',
        items: [],
        marksReview: { count: 7, items: [submittedMarks, underVerificationMarks] },
      })
    );
    mswServer.use(http.get(endpoint, requests));
    const { tree } = mount();
    render(tree('exam', marksGrants));

    const review = within(await screen.findByRole('region', { name: 'Marks Awaiting Review' }));
    expect(review.getByText('7')).toBeVisible();
    expect(review.getByText('Submitted')).toBeVisible();
    expect(review.getByText('Under Verification')).toBeVisible();
    expect(review.getByText(/Class 9 \/ A · Mathematics/)).toBeVisible();
    expect(review.getByText('Showing 2 of 7')).toBeVisible();
    const maths = new URL(
      review.getByRole('link', { name: /Term assessment.*Mathematics/ }).getAttribute('href')!,
      'http://localhost'
    );
    expect(maths.pathname).toBe('/academic/gradeEntry');
    expect(Object.fromEntries(maths.searchParams)).toEqual({
      academicYearId: 'year-a',
      academicMediumId: 'medium-a',
      classId: 'class-a',
      divisionId: 'division-a',
      subjectId: 'math',
      examId: 'exam-a',
      month: '2026-10',
    });
    expect(review.getByRole('link', { name: /Unit assessment.*English/ })).toHaveAttribute(
      'href',
      expect.stringContaining('month=2026-11')
    );
    expect(
      screen.queryByText('Academic attention counts are unavailable for this scope.')
    ).not.toBeInTheDocument();
    expect(requests).toHaveBeenCalledOnce();
  });

  it.each([
    { marksReview: undefined, countStatus: 'Unavailable' },
    { marksReview: { count: 0, items: [] }, countStatus: '0' },
  ])(
    'distinguishes omitted marks review from a zero count while preserving daily checks',
    async ({ marksReview, countStatus }) => {
      mswServer.use(
        http.get(endpoint, () =>
          HttpResponse.json({
            ...ready,
            items: [{ key: 'uncoveredPeriods', count: 0 }],
            marksReview,
          })
        )
      );
      const { tree } = mount();
      render(tree('exam', [...marksGrants, ...timetableGrants]));
      const review = within(await screen.findByRole('region', { name: 'Marks Awaiting Review' }));
      expect(await review.findByText(countStatus)).toBeVisible();
      expect(Boolean(review.queryByText('0'))).toBe(Boolean(marksReview));
      expect(screen.getByText('No issues in the available daily checks.')).toBeVisible();
    }
  );

  it('removes previously returned review data when the action grant is revoked', async () => {
    mswServer.use(
      http.get(endpoint, () =>
        HttpResponse.json({
          ...ready,
          marksReview: { count: 1, items: [submittedMarks] },
        })
      )
    );
    const { tree } = mount();
    const { rerender } = render(tree('exam', [...marksGrants, ...timetableGrants]));
    expect(await screen.findByRole('link', { name: /Term assessment.*Mathematics/ })).toBeVisible();
    rerender(
      tree('exam', [
        ...timetableGrants,
        grant(academicPermissions.examination.root),
        grant(academicPermissions.examination.recordMarks),
      ])
    );
    expect(screen.queryByRole('region', { name: 'Marks Awaiting Review' })).not.toBeInTheDocument();
    expect(screen.queryByText('Term assessment')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Uncovered periods 3' })).toBeVisible();
  });

  it('refreshes marks reviews after marks, exam schedule, and settings changes and isolates scope', async () => {
    let requests = 0;
    mswServer.use(
      http.get(endpoint, () => {
        requests += 1;
        return HttpResponse.json({
          date,
          status: 'ready',
          items: [],
          marksReview: { count: requests, items: [submittedMarks] },
        });
      })
    );
    const { store, tree } = mount();
    const { rerender } = render(tree('exam', marksGrants));
    expect(await screen.findByText('1')).toBeVisible();
    act(() => {
      store.dispatch(api.util.invalidateTags(['RecordMarks']));
    });
    expect(await screen.findByText('2')).toBeVisible();
    act(() => {
      store.dispatch(api.util.invalidateTags(['Exam']));
    });
    expect(await screen.findByText('3')).toBeVisible();
    act(() => {
      store.dispatch(api.util.invalidateTags(['ExaminationType']));
    });
    expect(await screen.findByText('4')).toBeVisible();

    rerender(
      tree('exam', marksGrants, {
        ...input,
        academicYearId: 'year-b',
        educationMediumId: 'medium-b',
      })
    );
    expect(screen.queryByText('4')).not.toBeInTheDocument();
    expect(await screen.findByText('5')).toBeVisible();
    const href = screen
      .getByRole('link', { name: /Term assessment.*Mathematics/ })
      .getAttribute('href');
    expect(href).toContain('academicYearId=year-b&academicMediumId=medium-b');
  });
});

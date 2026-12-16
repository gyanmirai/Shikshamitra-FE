import type { ReportCardTemplate } from 'src/redux/academicAPI/ExaminationApi/examSetting/reportCardTemplateApi';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import userEvent from '@testing-library/user-event';
import { createTheme } from 'src/theme/create-theme';
import { ThemeProvider } from '@mui/material/styles';
import { it, vi, expect, afterEach, beforeEach } from 'vitest';
import { clearCachedAuthSession } from 'src/redux/session-cache';
import { defaultSettings } from 'src/components/settings/config-settings';
import confirmPopupReducer from 'src/redux/confirmPopup/confirmPopupSlice';
import { within, render, screen, waitFor, fireEvent } from '@testing-library/react';

import ReportCardTemplates from './index';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});
vi.setConfig({ testTimeout: 20_000 });
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const view = 'Academics.Examination.Settings.ReportCardTemplates.View';
const manage = 'Academics.Examination.Settings.ReportCardTemplates.Manage';
const url = '*/api/academics/report-card-templates/:classId';
const theme = createTheme(defaultSettings);
const globalState = {
  currentYear: { id: 'year' },
  currentBoard: { id: 'board' },
  currentMedium: {
    id: 'medium',
    educationMediumStages: [
      { id: 'stage-a', name: 'Morning', standards: [{ id: 'class-a', name: 'Class 9' }] },
      { id: 'stage-b', name: 'Evening', standards: [{ id: 'class-b', name: 'Class 9' }] },
    ],
  },
};
const subjects = [
  { id: 'p', name: 'Physics', color: '#234567' },
  { id: 'b', name: 'Biology', color: '#346752' },
];
const group = { label: 'Science', subjectIds: ['p', 'b'] };
const template = (standardId = 'class-a'): ReportCardTemplate => ({
  standardId,
  concurrencyStamp: 'stamp-1',
  hasUnactivatedChanges: true,
  draftGroups: [group],
  activeRevision: null,
  availableSubjects: subjects,
  canManage: true,
});

function setup(permissions = [view, manage]) {
  const store = configureStore({
    reducer: {
      [api.reducerPath]: api.reducer,
      auth: () => ({ permissions: permissions.map((name) => ({ name, isGranted: true })) }),
      globalState: () => globalState,
      confirmPopup: confirmPopupReducer,
    },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  return render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <ReportCardTemplates />
      </ThemeProvider>
    </Provider>
  );
}

async function chooseClass(label = 'Class 9 (Morning)') {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Class' }));
  fireEvent.click(await screen.findByRole('option', { name: label }));
}

async function openEditor(title: 'Add Subject Group' | 'Edit Subject Group') {
  const name = title === 'Add Subject Group' ? 'Add group' : 'Edit Science';
  fireEvent.click(await screen.findByRole('button', { name }));
  const dialog = await screen.findByRole('dialog', { name: title });
  return within(dialog);
}

function changeName(editor: ReturnType<typeof within>, value: string) {
  fireEvent.change(editor.getByRole('textbox', { name: /group name/i }), { target: { value } });
}

beforeEach(() => mswServer.use(http.get('*/api/auth/session', () => HttpResponse.json(null))));
afterEach(clearCachedAuthSession);

it('automatically loads the first class and shows only Add group in the filter bar', async () => {
  const reads: string[] = [];
  mswServer.use(
    http.get(url, ({ params }) => {
      const standardId = String(params.classId);
      reads.push(standardId);
      return HttpResponse.json({
        ...template(standardId),
        draftGroups: [group, { label: 'Languages', subjectIds: ['e', 'h'] }],
        availableSubjects: [
          ...subjects,
          { id: 'e', name: 'English', color: '#2563EB' },
          { id: 'h', name: 'Hindi', color: '#DB2777' },
        ],
      });
    })
  );
  setup();
  const filters = within(screen.getByRole('region', { name: 'Class filter' }));
  expect(filters.getByRole('combobox', { name: 'Class' })).toHaveTextContent('Class 9 (Morning)');
  expect(await screen.findByRole('rowheader', { name: 'Science' })).toBeVisible();
  const table = within(screen.getByRole('table', { name: 'Subject Groups table' }));
  expect(table.getByRole('columnheader', { name: 'Status' })).toBeVisible();
  expect(table.getAllByText('Draft')).toHaveLength(2);
  const actions = within(table.getByRole('row', { name: /Science/ }));
  expect(actions.getByRole('button', { name: 'Publish template' })).toBeEnabled();
  expect(table.getAllByRole('button', { name: 'Publish template' })).toHaveLength(1);
  expect(screen.queryByRole('rowheader', { name: 'Class template' })).not.toBeInTheDocument();
  expect(filters.getAllByRole('button')).toEqual([
    filters.getByRole('button', { name: 'Add group' }),
  ]);
  expect(reads).toEqual(['class-a']);
  await chooseClass('Class 9 (Evening)');
  expect(await screen.findByRole('rowheader', { name: 'Science' })).toBeVisible();
  expect(reads).toEqual(['class-a', 'class-b']);
});

it('loads the current server revision when returning to a class with a cached template', async () => {
  let returnToFirstClass = false;
  let releaseFetch!: () => void;
  const delayedFetch = new Promise<void>((resolve) => {
    releaseFetch = resolve;
  });
  mswServer.use(
    http.get(url, async ({ params }) => {
      const current = template(String(params.classId));
      if (params.classId !== 'class-a' || !returnToFirstClass) return HttpResponse.json(current);
      await delayedFetch;
      return HttpResponse.json({
        ...current,
        concurrencyStamp: 'stamp-2',
        hasUnactivatedChanges: false,
        draftGroups: [{ ...group, label: 'Updated Science' }],
        activeRevision: {
          id: 'revision-2',
          number: 2,
          activatedAt: '2026-12-11T08:00:00Z',
          activatedById: 'staff',
          groups: [{ ...group, label: 'Updated Science' }],
        },
      });
    })
  );
  setup();
  expect(await screen.findByRole('rowheader', { name: 'Science' })).toBeVisible();
  await chooseClass('Class 9 (Evening)');
  expect(await screen.findByRole('rowheader', { name: 'Science' })).toBeVisible();
  returnToFirstClass = true;
  try {
    await chooseClass();
    expect(
      await screen.findByRole('status', { name: 'Loading report card template' })
    ).toBeVisible();
    const loadingTable = screen.getByRole('table', { name: 'Subject Groups table' });
    expect(loadingTable).toHaveAttribute('aria-busy', 'true');
    expect(within(loadingTable).getByRole('columnheader', { name: 'Details' })).toBeVisible();
    expect(screen.queryByRole('rowheader', { name: 'Science' })).not.toBeInTheDocument();
  } finally {
    releaseFetch();
  }
  expect(await screen.findByRole('rowheader', { name: 'Updated Science' })).toBeVisible();
  expect(screen.getByRole('row', { name: /Updated Science/ })).toHaveTextContent('Published');
  expect(screen.queryByRole('button', { name: 'Publish template' })).not.toBeInTheDocument();
});

it('preserves conflicting edits in the dialog until reloading is confirmed', async () => {
  let current = template();
  mswServer.use(
    http.get(url, () => HttpResponse.json(current)),
    http.put(`${url}/draft`, () => {
      current = { ...current, draftGroups: [{ ...group, label: 'Remote draft' }] };
      return new HttpResponse(null, { status: 409 });
    })
  );
  setup();
  const editor = await openEditor('Edit Subject Group');
  changeName(editor, 'Local edit');
  fireEvent.click(editor.getByRole('button', { name: 'Submit' }));
  expect(await editor.findByText(/changed in another session/)).toBeVisible();
  expect(editor.getByRole('textbox', { name: /group name/i })).toHaveValue('Local edit');
  fireEvent.click(editor.getByRole('button', { name: 'Reload template' }));
  const confirmation = await screen.findByRole('dialog', { name: /discard unsaved changes/i });
  fireEvent.click(within(confirmation).getByRole('button', { name: 'Discard changes' }));
  expect(await screen.findByRole('rowheader', { name: 'Remote draft' })).toBeVisible();
});

it('shows published subject groups and their configured colors for a view-only user', async () => {
  mswServer.use(
    http.get(url, () =>
      HttpResponse.json({
        ...template(),
        activeRevision: {
          id: 'active',
          number: 1,
          activatedAt: '2026-12-11T08:00:00Z',
          activatedById: 'staff',
          groups: [{ ...group, label: 'Active Science' }],
        },
      })
    )
  );
  setup([view]);
  expect(await screen.findByRole('rowheader', { name: 'Active Science' })).toBeVisible();
  const subjectList = within(screen.getByRole('list', { name: 'Subjects in Active Science' }));
  expect(subjectList.getByText('Physics').previousElementSibling).toHaveStyle({
    backgroundColor: '#234567',
  });
  expect(subjectList.getByText('Biology').previousElementSibling).toHaveStyle({
    backgroundColor: '#346752',
  });
  expect(screen.queryByRole('button', { name: 'Edit Active Science' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Add group' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Publish template' })).not.toBeInTheDocument();
  expect(screen.getByRole('row', { name: /Active Science/ })).toHaveTextContent('Published');
});

it('uses saved Subject Allocation colors when the template API omits colors and leaves unknown colors unmarked', async () => {
  const assignmentReads: string[] = [];
  mswServer.use(
    http.get(url, () =>
      HttpResponse.json({
        ...template(),
        draftGroups: [{ ...group, subjectIds: ['p', 'b', 'c'] }],
        availableSubjects: [
          { id: 'p', name: 'Physics' },
          subjects[1],
          { id: 'c', name: 'Chemistry' },
        ],
      })
    ),
    http.get('*/api/academics/curriculum/:classId/subject-assignments', ({ params }) => {
      assignmentReads.push(String(params.classId));
      return HttpResponse.json({
        data: {
          items: [
            {
              subjects: [
                { subjectId: 'p', subject: { color: '#9F1239' } },
                { subjectId: 'b', color: '#000000' },
              ],
            },
          ],
        },
      });
    })
  );
  setup([view]);
  const list = within(await screen.findByRole('list', { name: 'Subjects in Science' }));
  await waitFor(() =>
    expect(list.getByText('Physics').previousElementSibling).toHaveStyle({
      backgroundColor: '#9F1239',
    })
  );
  expect(list.getByText('Biology').previousElementSibling).toHaveStyle({
    backgroundColor: '#346752',
  });
  expect(list.getByText('Chemistry').previousElementSibling).toBeNull();
  expect(assignmentReads).toEqual(['class-a']);
});

it('shows the group prerequisite inside the add dialog and allows publishing an empty template', async () => {
  const subjectAllocationView = 'Academics.CurriculumManagement.SubjectAssignment.View';
  const emptyTemplate = {
    ...template(),
    concurrencyStamp: null,
    hasUnactivatedChanges: false,
    draftGroups: [],
    availableSubjects: [],
  };
  const draftWrites: unknown[] = [];
  const publications: unknown[] = [];
  mswServer.use(
    http.get(url, () => HttpResponse.json(emptyTemplate)),
    http.put(`${url}/draft`, async ({ request }) => {
      draftWrites.push(await request.json());
      return HttpResponse.json({
        ...emptyTemplate,
        concurrencyStamp: 'empty-draft',
        hasUnactivatedChanges: true,
      });
    }),
    http.post(`${url}/activate`, async ({ request }) => {
      publications.push(await request.json());
      return HttpResponse.json({
        ...emptyTemplate,
        concurrencyStamp: 'empty-published',
        activeRevision: {
          id: 'empty-revision',
          number: 1,
          activatedAt: '2026-12-11T08:00:00Z',
          activatedById: 'staff',
          groups: [],
        },
      });
    })
  );
  const editor = setup([view, manage, subjectAllocationView]);
  const dialog = await openEditor('Add Subject Group');
  expect(dialog.getByText(/at least two subjects/)).toBeVisible();
  expect(dialog.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
  expect(dialog.queryByRole('button', { name: /publish/i })).not.toBeInTheDocument();
  expect(dialog.getByRole('link', { name: 'Open Subject Allocation' })).toHaveAttribute(
    'href',
    '/academic/curriculumSubjects'
  );
  fireEvent.click(dialog.getByRole('button', { name: 'Close' }));
  const emptyRow = within(await screen.findByRole('row', { name: /No subject groups/ }));
  expect(emptyRow.getByText('Default')).toBeVisible();
  fireEvent.click(emptyRow.getByRole('button', { name: 'Publish without groups' }));
  const confirmation = within(await screen.findByRole('dialog', { name: 'Publish Template?' }));
  expect(draftWrites).toEqual([]);
  fireEvent.click(confirmation.getByRole('button', { name: 'Publish template' }));
  expect(await screen.findByText('Published', { exact: true })).toBeVisible();
  expect(draftWrites).toEqual([{ concurrencyStamp: null, groups: [] }]);
  expect(publications).toEqual([{ concurrencyStamp: 'empty-draft' }]);
  editor.unmount();
  setup();
  const noLinkDialog = await openEditor('Add Subject Group');
  expect(
    noLinkDialog.queryByRole('link', { name: 'Open Subject Allocation' })
  ).not.toBeInTheDocument();
});

it('keeps unsaved dialog changes when cancelling the discard confirmation and makes no write on discard', async () => {
  const save = vi.fn();
  mswServer.use(
    http.get(url, () => HttpResponse.json(template())),
    http.put(`${url}/draft`, () => {
      save();
      return HttpResponse.json(template());
    })
  );
  setup();
  const editor = await openEditor('Edit Subject Group');
  changeName(editor, 'Local edit');
  fireEvent.click(editor.getByRole('button', { name: 'Cancel' }));
  const confirmation = await screen.findByRole('dialog', { name: /discard unsaved changes/i });
  fireEvent.click(within(confirmation).getByRole('button', { name: 'Keep editing' }));
  expect(editor.getByRole('textbox', { name: /group name/i })).toHaveValue('Local edit');
  fireEvent.click(editor.getByRole('button', { name: 'Cancel' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Discard changes' }));
  expect(await screen.findByRole('rowheader', { name: 'Science' })).toBeVisible();
  expect(save).not.toHaveBeenCalled();
});

it('validates and saves a new group from the dialog Submit button', async () => {
  const user = userEvent.setup();
  const requests: unknown[] = [];
  mswServer.use(
    http.get(url, () =>
      HttpResponse.json({
        ...template(),
        draftGroups: [],
        concurrencyStamp: null,
        hasUnactivatedChanges: false,
      })
    ),
    http.put(`${url}/draft`, async ({ request }) => {
      const body = (await request.json()) as { groups: ReportCardTemplate['draftGroups'] };
      requests.push(body);
      return HttpResponse.json({ ...template(), draftGroups: body.groups });
    })
  );
  setup();
  const dialog = await openEditor('Add Subject Group');
  await user.click(dialog.getByRole('button', { name: 'Submit' }));
  expect(await dialog.findByText('Enter a group name.')).toBeVisible();
  expect(dialog.getByRole('textbox', { name: /group name/i })).toHaveFocus();
  await user.type(dialog.getByRole('textbox', { name: /group name/i }), 'Science');
  await user.click(dialog.getByRole('combobox', { name: /subjects/i }));
  await user.click(await screen.findByRole('option', { name: 'Physics' }));
  await user.click(screen.getByRole('option', { name: 'Biology' }));
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
  expect(requests).toEqual([]);
  await user.click(dialog.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByRole('rowheader', { name: 'Science' })).toBeVisible();
  expect(requests).toEqual([{ concurrencyStamp: null, groups: [group] }]);
  expect(screen.queryByRole('dialog', { name: 'Add Subject Group' })).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: /save draft|cancel edits/i })
  ).not.toBeInTheDocument();
});

it('keeps the existing group published when adding a group to the class draft', async () => {
  const user = userEvent.setup();
  const languages = { label: 'Languages', subjectIds: ['e', 'h'] };
  let current: ReportCardTemplate = {
    ...template(),
    hasUnactivatedChanges: false,
    availableSubjects: [
      ...subjects,
      { id: 'e', name: 'English', color: '#2563EB' },
      { id: 'h', name: 'Hindi', color: '#DB2777' },
    ],
    activeRevision: {
      id: 'previous',
      number: 1,
      activatedAt: '2026-12-11T08:00:00Z',
      activatedById: 'staff',
      groups: [group],
    },
  };
  mswServer.use(
    http.get(url, () => HttpResponse.json(current)),
    http.put(`${url}/draft`, async ({ request }) => {
      const body = (await request.json()) as { groups: ReportCardTemplate['draftGroups'] };
      current = {
        ...current,
        draftGroups: body.groups,
        hasUnactivatedChanges: true,
        concurrencyStamp: 'stamp-2',
      };
      return HttpResponse.json(current);
    })
  );

  setup();
  expect(await screen.findByRole('row', { name: /Science/ })).toHaveTextContent('Published');
  const dialog = await openEditor('Add Subject Group');
  changeName(dialog, languages.label);
  await user.click(dialog.getByRole('combobox', { name: /subjects/i }));
  await user.click(await screen.findByRole('option', { name: 'English' }));
  await user.click(screen.getByRole('option', { name: 'Hindi' }));
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
  await user.click(dialog.getByRole('button', { name: 'Submit' }));

  const draftRow = await screen.findByRole('row', { name: /Languages/ });
  expect(draftRow).toHaveTextContent('Draft');
  expect(screen.getByRole('row', { name: /Science/ })).toHaveTextContent('Published');
  expect(within(draftRow).getByRole('button', { name: 'Publish template' })).toBeEnabled();
  expect(screen.getAllByRole('button', { name: 'Publish template' })).toHaveLength(1);
  expect(current.draftGroups).toEqual([group, languages]);
  expect(current.activeRevision?.groups).toEqual([group]);
});

it('confirms removal and saves an empty draft immediately', async () => {
  let current = template();
  const writes: unknown[] = [];
  mswServer.use(
    http.get(url, () => HttpResponse.json(current)),
    http.put(`${url}/draft`, async ({ request }) => {
      const body = (await request.json()) as { groups: ReportCardTemplate['draftGroups'] };
      writes.push(body);
      current = { ...current, draftGroups: body.groups };
      return HttpResponse.json(current);
    })
  );
  setup();
  fireEvent.click(await screen.findByRole('button', { name: 'Remove Science' }));
  const confirmation = within(await screen.findByRole('dialog', { name: 'Remove Subject Group?' }));
  expect(writes).toEqual([]);
  fireEvent.click(confirmation.getByRole('button', { name: 'Remove group' }));
  expect(await screen.findByText('No subject groups for this class.')).toBeVisible();
  expect(await screen.findByRole('button', { name: 'Publish without groups' })).toBeEnabled();
  expect(writes).toEqual([{ concurrencyStamp: 'stamp-1', groups: [] }]);
});

it('keeps the dialog open on save failure and publishes only the saved changes after confirmation', async () => {
  const user = userEvent.setup();
  let current: ReportCardTemplate = {
    ...template(),
    activeRevision: {
      id: 'previous',
      number: 1,
      activatedAt: '2026-12-11T08:00:00Z',
      activatedById: 'staff',
      groups: [group],
    },
  };
  const writes: unknown[] = [];
  const publications: unknown[] = [];
  mswServer.use(
    http.get(url, () => HttpResponse.json(current)),
    http.put(`${url}/draft`, async ({ request }) => {
      const body = (await request.json()) as { groups: ReportCardTemplate['draftGroups'] };
      writes.push(body);
      if (writes.length === 1)
        return HttpResponse.json({ detail: 'Draft save failed.' }, { status: 500 });
      current = { ...current, draftGroups: body.groups, concurrencyStamp: 'stamp-2' };
      return HttpResponse.json(current);
    }),
    http.post(`${url}/activate`, async ({ request }) => {
      publications.push(await request.json());
      current = {
        ...current,
        hasUnactivatedChanges: false,
        activeRevision: {
          id: 'active',
          number: 2,
          activatedAt: '2026-12-11T08:00:00Z',
          activatedById: 'staff',
          groups: current.draftGroups,
        },
      };
      return HttpResponse.json(current);
    })
  );
  setup();
  const editor = await openEditor('Edit Subject Group');
  const up = editor.getByRole('button', { name: 'Move Biology up' });
  up.focus();
  await user.keyboard('{Enter}');
  expect(editor.queryByRole('button', { name: /publish/i })).not.toBeInTheDocument();
  await user.click(editor.getByRole('button', { name: 'Submit' }));
  expect(await editor.findByText('Draft save failed.')).toBeVisible();
  expect(
    within(editor.getByRole('list', { name: 'Subject order for Science' })).getAllByRole(
      'listitem'
    )[0]
  ).toHaveTextContent('Biology');
  await user.click(editor.getByRole('button', { name: 'Submit' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Edit Subject Group' })).not.toBeInTheDocument()
  );
  expect(writes).toEqual(
    Array.from({ length: 2 }, () => ({
      concurrencyStamp: 'stamp-1',
      groups: [{ label: 'Science', subjectIds: ['b', 'p'] }],
    }))
  );

  expect(screen.getByRole('row', { name: /Science/ })).toHaveTextContent('Changes pending');
  await user.click(screen.getByRole('button', { name: 'Publish template' }));
  const confirmation = within(await screen.findByRole('dialog', { name: 'Publish Template?' }));
  expect(publications).toEqual([]);
  await user.click(confirmation.getByRole('button', { name: 'Publish template' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Publish Template?' })).not.toBeInTheDocument()
  );
  expect(publications).toEqual([{ concurrencyStamp: 'stamp-2' }]);
  expect(screen.getByRole('row', { name: /Science/ })).toHaveTextContent('Published');
  expect(screen.queryByRole('button', { name: 'Publish template' })).not.toBeInTheDocument();
  expect(current.activeRevision?.groups).toEqual([{ label: 'Science', subjectIds: ['b', 'p'] }]);
});

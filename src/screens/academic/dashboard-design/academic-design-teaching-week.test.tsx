import type { GrantedPermission } from 'src/utils/permissions';

import { Provider } from 'react-redux';
import { api } from 'src/redux/service';
import { http, HttpResponse } from 'msw';
import { mswServer } from 'src/test/mswServer';
import { configureStore } from '@reduxjs/toolkit';
import { createTheme } from 'src/theme/create-theme';
import { ThemeProvider } from '@mui/material/styles';
import { vi, it, expect, describe, beforeEach } from 'vitest';
import { academicPermissions } from 'src/constants/academic-menu';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, within, render, screen, fireEvent } from '@testing-library/react';

import { AcademicDesignTeachingWeek } from './academic-design-teaching-week';
import { useAcademicDesignTeachingWeek } from './use-academic-design-teaching-week';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000';
});

const scope = {
  academicYearId: 'year-a',
  boardId: 'board-a',
  educationMediumId: 'medium-a',
  accessKey: 'tenant:admin:1',
};
const permissionNames = [
  academicPermissions.root,
  academicPermissions.curriculum.root,
  `${academicPermissions.curriculum.lessonPlan}.View`,
];
const monday = '2026-12-07';
const sample = {
  weekStart: monday,
  weekEnd: '2026-12-13',
  logDate: '2026-12-11',
  previousWeek: '2026-11-30',
  nextWeek: '2026-12-14',
  classes: [
    {
      standardId: 'class-eight',
      className: 'Class 8',
      days: [{ date: monday, planned: 3, taught: 1 }],
    },
    {
      standardId: 'class-nine',
      className: 'Class 9',
      days: [{ date: monday, planned: 2, taught: 4 }],
    },
  ],
};

function Fixture({ admin }: { admin: boolean }) {
  const grants: GrantedPermission[] = permissionNames.map((name) => ({
    name,
    isGranted: true,
    grantedByBuiltInAdmin: admin ? true : undefined,
  }));
  const week = useAcademicDesignTeachingWeek({
    scope,
    permissions: grants,
    enabled: true,
    role: admin ? 'admin' : 'teacher',
  });
  return <AcademicDesignTeachingWeek week={week} scope={scope} permissions={grants} />;
}

function mount(admin = true) {
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  render(
    <Provider store={store}>
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <Fixture admin={admin} />
      </ThemeProvider>
    </Provider>
  );
  return store;
}

describe('weekly teaching on the academic dashboard', () => {
  beforeEach(() => mswServer.use(http.get('*/api/auth/session', () => HttpResponse.json(null))));

  it('changes class without refetching and links to its plans and dated log heatmap', async () => {
    const requests = vi.fn(() => HttpResponse.json(sample));
    mswServer.use(http.get('*/api/academic/dashboard/insights/teaching-week', requests));
    mount();
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: /class/i }));
    fireEvent.click(await screen.findByRole('option', { name: 'Class 9' }));
    const plans = new URL(
      screen.getByRole('link', { name: 'View lesson plans' }).getAttribute('href')!,
      'http://localhost'
    );
    const logs = new URL(
      screen.getByRole('link', { name: 'View lesson logs' }).getAttribute('href')!,
      'http://localhost'
    );
    expect(plans.searchParams.get('standardId')).toBe('class-nine');
    expect(plans.searchParams.get('weekOf')).toBe(monday);
    expect(plans.searchParams.get('view')).toBe('lessonList');
    expect(logs.searchParams.get('standardId')).toBe('class-nine');
    expect(logs.searchParams.get('logDate')).toBe(monday);
    expect(logs.searchParams.get('view')).toBe('lessonLogHeatmap');
    expect(screen.getByRole('row', { name: /Monday.*2.*4/ })).toBeVisible();
    expect(requests).toHaveBeenCalledOnce();
  });

  it('refetches after a log saves and loads the previous school week on request', async () => {
    let finishPreviousWeek!: () => void;
    const previousWeekResponse = new Promise<void>((resolve) => {
      finishPreviousWeek = resolve;
    });
    const requests = vi.fn(async ({ request }) => {
      const weekOf = new URL(request.url).searchParams.get('weekOf');
      if (weekOf) await previousWeekResponse;
      return HttpResponse.json({ ...sample, weekStart: weekOf ?? monday });
    });
    mswServer.use(http.get('*/api/academic/dashboard/insights/teaching-week', requests));
    const store = mount();
    await screen.findByRole('link', { name: 'View lesson plans' });
    act(() => {
      store.dispatch(
        api.util.invalidateTags([{ type: 'LessonLogPeriods', id: `year-a:medium-a:${monday}` }])
      );
    });
    await vi.waitFor(() => expect(requests).toHaveBeenCalledTimes(2));
    const previousWeek = screen.getByRole('button', { name: 'Previous week' });
    previousWeek.focus();
    fireEvent.click(previousWeek);
    try {
      expect(
        await screen.findByRole('status', { name: 'Loading weekly teaching activity' })
      ).toBeVisible();
      expect(screen.getByRole('button', { name: 'Previous week' })).toBe(previousWeek);
      expect(previousWeek).toHaveAttribute('aria-disabled', 'true');
      expect(previousWeek).toHaveFocus();
      fireEvent.click(previousWeek);
      expect(requests).toHaveBeenCalledTimes(3);
      expect(screen.getByRole('combobox', { name: 'Class' })).toHaveAttribute(
        'aria-disabled',
        'true'
      );
      expect(screen.queryByRole('link', { name: 'View lesson plans' })).not.toBeInTheDocument();
    } finally {
      finishPreviousWeek();
    }
    const link = await screen.findByRole('link', { name: 'View lesson plans' });
    expect(link).toHaveAttribute('href', expect.stringContaining('weekOf=2026-11-30'));
    expect(previousWeek).toHaveFocus();
  });

  it('shows zero totals without repeating empty rows and retains the selected class shortcuts', async () => {
    mswServer.use(
      http.get('*/api/academic/dashboard/insights/teaching-week', () =>
        HttpResponse.json({
          ...sample,
          classes: [{ ...sample.classes[0], days: [{ date: monday, planned: 0, taught: 0 }] }],
        })
      )
    );
    mount();
    expect(
      await screen.findByText(
        'No lesson plans or taught periods recorded for this class this week.'
      )
    ).toBeVisible();
    const totals = screen.getByLabelText('Week totals');
    expect(within(totals).getAllByText('0')).toHaveLength(2);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View lesson logs' })).toHaveAttribute(
      'href',
      expect.stringContaining('standardId=class-eight')
    );
  });

  it('keeps staff-wide teaching data out of the teacher dashboard', () => {
    const requests = vi.fn(() => HttpResponse.json(sample));
    mswServer.use(http.get('*/api/academic/dashboard/insights/teaching-week', requests));
    mount(false);
    expect(screen.queryByText('Weekly Planned vs Taught')).not.toBeInTheDocument();
    expect(requests).not.toHaveBeenCalled();
  });
});

import type { ReactNode } from 'react';

import { vi, it, expect } from 'vitest';
import { extendTheme, ThemeProvider } from '@mui/material/styles';
import { render, screen, fireEvent } from '@testing-library/react';

import StudentAcademic360Screen from './index';

import type { Academic360StudentRow } from './types';

const drawerLoad = vi.hoisted(() => vi.fn());
const student: Academic360StudentRow = { studentId: 'student-1', studentName: 'Test Student' };

vi.mock('react-redux', () => ({
  useSelector: (select: (state: unknown) => unknown) =>
    select({ globalState: { currentYear: { id: 'year' } } }),
}));

vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ heading }: { heading: string }) => <h1>{heading}</h1>,
}));

vi.mock('src/screens/academic/components/AcademicContextContent', () => ({
  AcademicContextContent: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('./hooks/useStudentAcademic360List', () => ({
  useStudentAcademic360List: () => ({
    data: { items: [student], totalCount: 1 },
    page: 0,
    rowsPerPage: 10,
    activeFilter: 'all',
  }),
}));

vi.mock('./components/StudentAcademic360Filters', () => ({
  StudentAcademic360Filters: () => null,
}));

vi.mock('./components/StudentAcademic360Table', () => ({
  StudentAcademic360Table: ({ onOpenStudent }: {
    onOpenStudent: (student: Academic360StudentRow) => void;
  }) => <button type="button" onClick={() => onOpenStudent(student)}>Open student</button>,
}));

vi.mock('./components/StudentAcademic360Drawer', async () => {
  drawerLoad();
  const { useState } = await import('react');

  return {
    StudentAcademic360Drawer: function MockDrawer({ open, onClose }: {
      open: boolean;
      onClose: () => void;
    }) {
      const [tab, setTab] = useState('Overview');
      return open ? (
        <section role="dialog" aria-label="Student details">
          <div>{tab}</div>
          <button type="button" onClick={() => setTab('Exams')}>Switch tab</button>
          <button type="button" onClick={onClose}>Close student</button>
        </section>
      ) : null;
    },
  };
});

it('loads student details on first open and retains the mounted drawer on reopen', async () => {
  render(<ThemeProvider theme={extendTheme()}><StudentAcademic360Screen /></ThemeProvider>);

  const open = screen.getByRole('button', { name: 'Open student' });
  expect(drawerLoad).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  fireEvent.click(open);
  await screen.findByRole('dialog', { name: 'Student details' });
  expect(drawerLoad).toHaveBeenCalledOnce();
  expect(screen.getByText('Overview')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Switch tab' }));
  fireEvent.click(screen.getByRole('button', { name: 'Close student' }));
  expect(screen.queryByRole('dialog', { name: 'Student details' })).not.toBeInTheDocument();

  fireEvent.click(open);
  expect(await screen.findByText('Exams')).toBeInTheDocument();
  expect(drawerLoad).toHaveBeenCalledOnce();
});

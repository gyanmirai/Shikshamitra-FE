import type { ReactNode } from 'react';

import { vi, it, expect } from 'vitest';
import { extendTheme, ThemeProvider } from '@mui/material/styles';
import { render, screen, fireEvent } from '@testing-library/react';

import QuestionPaperScreen from './QuestionPaperScreen';

const wizardLoad = vi.hoisted(() => vi.fn());

vi.mock('react-redux', () => ({
  useSelector: (select: (state: unknown) => unknown) =>
    select({ globalState: { currentYear: { id: 'year' } } }),
}));

vi.mock('./hooks/useQuestionPaperPermissions', () => ({
  useQuestionPaperPermissions: () => ({ canView: true, canAdd: true, canDelete: true }),
}));

vi.mock('src/redux/academicAPI/ExaminationApi/QuestionPaperApi/question-paper-api', () => ({
  useGetPaperPreviewQuery: 'preview',
  useGetQuestionPapersQuery: 'papers',
  useGetQuestionPaperByIdQuery: 'paper',
  useDeleteQuestionPaperMutation: 'delete',
  useArchiveQuestionPaperMutation: 'archive',
  useGetQuestionPaperSettingsQuery: 'settings',
  useGetQuestionPaperDashboardQuery: 'dashboard',
  useSaveQuestionPaperSettingsMutation: 'save',
}));

vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ type }: { type: string }) =>
    type === 'mutation' ? [vi.fn(), { isLoading: false }] : {},
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { error: vi.fn() } }));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ heading, action }: { heading: string; action: ReactNode }) => (
    <>{heading}{action}</>
  ),
}));
vi.mock('src/components/customizabaleTable', () => ({ default: () => null }));
vi.mock('src/components/empty-content', () => ({ EmptyContent: () => null }));
vi.mock('src/components/confirm-dialog', () => ({ ConfirmDialog: () => null }));
vi.mock('src/screens/academic/components/AcademicArchiveDialog', () => ({
  AcademicArchiveDialog: () => null,
}));
vi.mock('./components/QuestionPaperPreviewDrawer', () => ({ default: () => null }));
vi.mock('src/components/customDialog', () => ({
  default: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open ? <div>{children}</div> : null,
  DialogScrollContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock('./components/CreatePaperWizard', async () => {
  wizardLoad();
  const { useState } = await import('react');
  return {
    default: function MockWizard({ open, onClose }: { open: boolean; onClose: () => void }) {
      const [draft, setDraft] = useState('');
      return open ? (
        <section role="dialog" aria-label="Question paper wizard">
          <input aria-label="Draft" value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button type="button" onClick={onClose}>Close wizard</button>
        </section>
      ) : null;
    },
  };
});

it('loads the wizard only after the create action and keeps its mounted session on reopen', async () => {
  render(<ThemeProvider theme={extendTheme()}><QuestionPaperScreen /></ThemeProvider>);
  const create = screen.getByRole('button', { name: 'Create Question Paper' });
  expect(create).toBeEnabled();
  expect(wizardLoad).not.toHaveBeenCalled();

  fireEvent.click(create);
  await screen.findByRole('dialog', { name: 'Question paper wizard' });
  expect(wizardLoad).toHaveBeenCalledOnce();
  fireEvent.change(screen.getByRole('textbox', { name: 'Draft' }), { target: { value: 'draft' } });
  fireEvent.click(screen.getByRole('button', { name: 'Close wizard' }));
  expect(screen.queryByRole('dialog', { name: 'Question paper wizard' })).not.toBeInTheDocument();

  fireEvent.click(create);
  expect(screen.getByRole('textbox', { name: 'Draft' })).toHaveValue('draft');
  expect(wizardLoad).toHaveBeenCalledOnce();
});

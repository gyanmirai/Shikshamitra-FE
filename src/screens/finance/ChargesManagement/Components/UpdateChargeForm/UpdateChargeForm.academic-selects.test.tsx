import React from 'react';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import UpdateChargeForm from './UpdateChargeForm';

import type { IUpdateChargeFormValues } from './types';

const state = vi.hoisted(() => ({
  trigger: vi.fn(),
  prefill: undefined as IUpdateChargeFormValues | undefined,
  year: {
    id: 'year',
    boards: [{ id: 'board', name: 'CBSE', educationMediums: [{ id: 'medium', name: 'English' }] }],
  },
  categories: {
    currentData: { items: [{ id: 'category', name: 'General', isActive: true }] },
    refetch: vi.fn(),
  },
  students: { students: [], candidateStudentIds: [], hasFetched: false },
  classes: [
    { id: 'one', name: 'Class 1', divisions: [{ id: 'a', name: 'A' }] },
    { id: 'two', name: 'Class 2', divisions: [{ id: 'b', name: 'B' }] },
  ],
}));

vi.mock('react-redux', () => ({
  useSelector: () => ({ currentYear: state.year }),
  useDispatch: () => state.trigger,
}));
vi.mock('next-auth/react', () => ({ useSession: () => ({ data: null, status: 'authenticated' }) }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/redux/customQueryAndMutation', () => ({
  default: ({ currentQueryAndMutation }: any) => currentQueryAndMutation(),
}));
vi.mock('framer-motion', () => ({
  motion: { div: ({ children }: React.PropsWithChildren) => <div>{children}</div> },
}));
vi.mock('src/components/back-popup-check/BackPopUpCheck', () => ({
  BackPopUpChecked: ({ children }: React.PropsWithChildren) => children,
}));
vi.mock('src/components/customDialog', () => ({
  default: () => null,
  DialogScrollContent: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
}));
vi.mock('@mui/x-date-pickers', () => ({ DatePicker: () => null }));
vi.mock('src/redux/finance/chargeCategory', () => ({
  useGetChargeCategoriesQuery: () => state.categories,
}));
vi.mock('src/redux/finance/ChargeManagement/chargeApi', () => ({
  usePostChargeMutation: () => [state.trigger, {}],
  useUpdateChargeMutation: () => [state.trigger, {}],
}));
vi.mock('../../useChargePermissions', () => ({
  useChargePermissions: () => ({ isReady: true, canAdd: true, canEdit: true }),
}));
vi.mock('./useChargeDetails', () => ({
  useChargeDetails: () => ({
    prefillValues: state.prefill,
    restrictions: { canChangeBoardId: true, canChangeEducationMediumId: true },
  }),
  useDirtyState: () => false,
}));
vi.mock('./useChargeAcademicStructure', () => ({
  useChargeAcademicStructure: (_medium: string, selected: string[]) => ({
    classes: state.classes,
    divisions:
      selected.length === 1
        ? (state.classes.find((item) => item.id === selected[0])?.divisions ?? [])
        : [],
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock('./useStudentsInScope', () => ({ useStudentsInScope: () => state.students }));
vi.mock('./StudentSelectionLayout', () => ({ StudentSelectionLayout: () => null }));
vi.mock('./SelectedStudentsPanel', () => ({ SelectedStudentsPanel: () => null }));

async function show(prefill?: Partial<IUpdateChargeFormValues>) {
  if (prefill) {
    state.prefill = {
      chargeId: '',
      chargeName: '',
      chargeCategoryId: '',
      chargeCategoryName: '',
      purposeDescription: '',
      amount: '',
      dueDate: null,
      boardId: 'board',
      educationMediumId: 'medium',
      standardId: [],
      divisionIds: [],
      studentIds: [],
      selectedStudents: [],
      selectionMode: 'selected',
      ...prefill,
    };
  }
  await act(async () => {
    render(<UpdateChargeForm open={{ value: true } as any} onClose={vi.fn()} />);
  });
}

async function choose(label: string, option: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
  const menu = screen.queryByRole('listbox');
  if (menu) fireEvent.keyDown(menu, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
}

describe('charge academic dropdowns', () => {
  beforeEach(() => {
    state.prefill = undefined;
    state.trigger.mockClear();
  });

  it('renders both dropdowns and disables Division before a class is selected', async () => {
    await show();
    expect(screen.getByRole('combobox', { name: 'Class' })).toBeEnabled();
    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
  });

  it('enables Division for one class and offers that class’s divisions', async () => {
    await show();
    await choose('Class', 'Class 1');
    const division = screen.getByRole('combobox', { name: 'Division' });
    expect(division).not.toHaveAttribute('aria-disabled', 'true');
    await choose('Division', 'A');
    expect(within(division).getByText('A')).toBeVisible();
  });

  it('clears divisions and disables the dropdown for multiple or zero classes', async () => {
    await show({ standardId: ['one'], divisionIds: ['a'] });
    await choose('Class', 'Class 2');
    let division = screen.getByRole('combobox', { name: 'Division' });
    expect(division).toHaveAttribute('aria-disabled', 'true');
    expect(within(division).queryByText('A')).not.toBeInTheDocument();
    await choose('Class', 'Class 2');
    division = screen.getByRole('combobox', { name: 'Division' });
    expect(division).not.toHaveAttribute('aria-disabled', 'true');
    expect(within(division).queryByText('A')).not.toBeInTheDocument();
    await choose('Class', 'Class 1');
    expect(screen.getByRole('combobox', { name: 'Division' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
  });

  it('confirms class removal when students are selected and Cancel preserves the scope', async () => {
    await show({
      standardId: ['one'],
      divisionIds: ['a'],
      studentIds: ['student'],
      selectedStudents: [{ id: 'student', label: 'Student' }],
    });
    await choose('Class', 'Class 1');
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' })
    );
    expect(
      within(await screen.findByRole('combobox', { name: 'Class' })).getByText(
        'Class 1'
      )
    ).toBeVisible();
    expect(
      within(screen.getByRole('combobox', { name: 'Division' })).getByText('A')
    ).toBeVisible();
    await choose('Class', 'Class 1');
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Continue' })
    );
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Division' })).toHaveAttribute(
        'aria-disabled',
        'true'
      )
    );
  });

  it('preserves selected divisions on Cancel and applies removal only after confirmation', async () => {
    await show({
      standardId: ['one'],
      divisionIds: ['a'],
      studentIds: ['student'],
      selectedStudents: [{ id: 'student', label: 'Student' }],
    });
    await choose('Division', 'A');
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' })
    );
    expect(
      within(await screen.findByRole('combobox', { name: 'Division' })).getByText('A')
    ).toBeVisible();
    await choose('Division', 'A');
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Continue' })
    );
    await waitFor(() => {
      const division = screen.getByRole('combobox', { name: 'Division' });
      expect(division).not.toHaveAttribute('aria-disabled', 'true');
      expect(within(division).queryByText('A')).not.toBeInTheDocument();
    });
  });
});

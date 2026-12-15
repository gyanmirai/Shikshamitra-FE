import type { AdmissionCycle } from 'src/redux/student/admissions/admission-cycles-api';

import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen } from '@testing-library/react';
import { vi, it, expect, describe, afterEach } from 'vitest';
import { defaultSettings } from 'src/components/settings/config-settings';

import { AdmissionOfferingFilters } from './admission-offering-filters';

import type { AdmissionOfferingFilters as FilterValues } from './use-admission-offering-filters';

const hierarchy = vi.hoisted(() => ({
  currentData: {
    items: [
      {
        id: 'stage-1',
        label: 'Primary',
        boardId: 'board-1',
        boardName: 'CBSE',
        mediumId: 'medium-1',
        mediumName: 'English',
      },
    ],
  },
  isFetching: false,
  isError: false,
  refetch: vi.fn(),
}));
const hierarchyQuery = vi.hoisted(() => ({ result: {} as Partial<typeof hierarchy> }));
vi.mock('src/redux/academicOrganizationOptions/academicOrganizationOptionsApi', () => ({
  useGetAcademicOrganizationOptionsQuery: () => ({ ...hierarchy, ...hierarchyQuery.result }),
}));

vi.mock('src/redux/class/classApi', () => ({
  useGetClassByMediumQuery: () => ({
    currentData: [
      { id: 'class-5', name: 'Class 5', educationMediumStageId: 'stage-1' },
      { id: 'class-10', name: 'Class 10', educationMediumStageId: 'stage-2' },
    ],
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

const cycle = { id: 'cycle-1', academicYearId: 'year-1' } as AdmissionCycle;
const values: FilterValues = {
  admissionCycleId: 'cycle-1',
  campusId: '',
  boardId: '',
  mediumId: '',
  standardId: '',
  isActive: '',
  availabilityStatus: '',
  configurationStatus: '',
  search: '',
  sorting: '',
  page: 0,
  rowsPerPage: 10,
};

const renderFilters = (filters: FilterValues, scope?: { cycle: AdmissionCycle | null; cyclesLoading?: boolean }) => {
  const onChange = vi.fn();
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionOfferingFilters
        cycle={scope ? scope.cycle : cycle}
        cyclesLoading={scope?.cyclesLoading}
        values={filters}
        onChange={onChange}
        filterAction={<button type="button">Filters</button>}
      />
    </ThemeProvider>
  );
  return onChange;
};

describe('Admission Offering primary filters', () => {
  afterEach(() => {
    hierarchyQuery.result = {};
  });

  it.each(['cycle', 'hierarchy'])('shows Board and Medium skeletons while the %s loads', (phase) => {
    if (phase === 'cycle') {
      renderFilters(values, { cycle: null, cyclesLoading: true });
    } else {
      hierarchyQuery.result = { isFetching: true, currentData: undefined };
      renderFilters(values);
    }
    expect(screen.queryByRole('combobox', { name: 'Board' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Medium' })).not.toBeInTheDocument();
    expect(document.querySelectorAll('.MuiSkeleton-root')).toHaveLength(phase === 'cycle' ? 3 : 2);
    expect(screen.getByRole('button', { name: 'Filters' })).toBeVisible();
  });

  it('keeps loaded Board and Medium visible during a background refresh', () => {
    hierarchyQuery.result = { isFetching: true };
    renderFilters({ ...values, boardId: 'board-1', mediumId: 'medium-1' });
    expect(screen.getByRole('combobox', { name: 'Board' })).toHaveTextContent('CBSE');
    expect(screen.getByRole('combobox', { name: 'Medium' })).toHaveTextContent('English');
  });

  it('shows Board, Medium, and Class outside advanced filters and resets descendants on Board change', async () => {
    const user = userEvent.setup();
    const onChange = renderFilters(values);

    expect(screen.getByRole('combobox', { name: 'Board' })).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Medium' })).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Class' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Filters' })).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Admission Cycle' })).toBeVisible();

    await user.click(screen.getByRole('combobox', { name: 'Board' }));
    await user.click(screen.getByRole('option', { name: 'CBSE' }));
    expect(onChange).toHaveBeenCalledWith({
      boardId: 'board-1',
      mediumId: '',
      standardId: '',
    });
  });

  it('allows choosing Class without first selecting the advanced School level', async () => {
    const user = userEvent.setup();
    const onChange = renderFilters({ ...values, boardId: 'board-1', mediumId: 'medium-1' });

    await user.click(screen.getByRole('combobox', { name: 'Class' }));
    await user.click(screen.getByRole('option', { name: 'Class 5' }));
    expect(onChange).toHaveBeenCalledWith({ standardId: 'class-5' });
  });

  it('keeps the closed Class control compact and selects all available classes from its menu', async () => {
    const user = userEvent.setup();
    const onChange = renderFilters({ ...values, boardId: 'board-1', mediumId: 'medium-1' });
    const field = screen.getByRole('combobox', { name: 'Class' });

    expect(field).toHaveTextContent('All classes (2)');
    expect(field.querySelector('.MuiChip-root')).toBeNull();
    expect(document.getElementById(field.getAttribute('aria-labelledby')!)).toHaveAttribute(
      'data-shrink',
      'true'
    );
    await user.click(field);
    const listbox = screen.getByRole('listbox', { name: 'Class' });
    expect(listbox).toHaveAttribute('aria-multiselectable', 'true');
    expect(listbox).not.toHaveStyle({ display: 'grid' });
    await user.click(screen.getByRole('option', { name: 'Select All' }));
    expect(onChange).toHaveBeenCalledWith({ standardId: 'class-5,class-10' });
  });

  it('summarizes partial selection and keeps its IDs when the menu is dismissed', async () => {
    const user = userEvent.setup();
    const onChange = renderFilters({
      ...values,
      boardId: 'board-1',
      mediumId: 'medium-1',
      standardId: 'class-5',
    });
    const field = screen.getByRole('combobox', { name: 'Class' });
    expect(field).toHaveTextContent('1 selected');
    onChange.mockClear();
    await user.click(field);
    await user.keyboard('{Escape}');
    expect(field).toHaveTextContent('1 selected');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('allows deselecting all explicit classes without changing academic context', async () => {
    const user = userEvent.setup();
    const onChange = renderFilters({
      ...values,
      boardId: 'board-1',
      mediumId: 'medium-1',
      standardId: 'class-5,class-10',
    });
    const field = screen.getByRole('combobox', { name: 'Class' });
    expect(field).toHaveTextContent('All classes (2)');
    await user.click(field);
    await user.click(screen.getByRole('option', { name: 'Deselect All' }));
    expect(onChange).toHaveBeenCalledWith({ standardId: '' });
  });
});

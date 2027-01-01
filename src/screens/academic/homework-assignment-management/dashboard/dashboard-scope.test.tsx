import { vi, it, expect } from 'vitest';
import { renderWithProviders } from 'src/test/test-utils';
import { screen, fireEvent } from '@testing-library/react';

import Dashboard from './dashboard';

const subjectQuery = vi.hoisted(() => vi.fn(({ standardId }: { standardId: string }) => ({
  currentData: { data: { items: [{
    id: `assignment-${standardId}`,
    subjects: [{ subjectId: `subject-${standardId}`, subjectName: `Subject ${standardId}` }],
  }] } },
})));

vi.mock('src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/subject-assignment-api', () => ({
  useGetSubjectAssignmentsQuery: subjectQuery,
}));
vi.mock('src/components/custom-breadcrumbs', () => ({ CustomBreadcrumbs: () => null }));
vi.mock('src/components/dashboard-quick-action', () => ({ default: () => null }));
vi.mock('./component/dashboardCards', () => ({ default: () => null }));
vi.mock('./component/homeworkAssignmentCards', () => ({
  default: ({ standardId, divisionId, subjectId }: {
    standardId: string;
    divisionId: string;
    subjectId: string;
  }) => <output data-testid="scope">{`${standardId}:${divisionId}:${subjectId}`}</output>,
}));
vi.mock('src/components/custom-select', () => ({
  default: ({ label, options, value, onChange, labelKey = 'label', valueKey = 'value' }: {
    label: string;
    options: Record<string, string>[];
    value: string;
    onChange: (value: string) => void;
    labelKey?: string;
    valueKey?: string;
  }) => (
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="" />
      {options.map((option) => (
        <option key={option[valueKey]} value={option[valueKey]}>{option[labelKey]}</option>
      ))}
    </select>
  ),
}));

it('uses the selected medium and real assigned subjects on the direct Homework dashboard route', () => {
  renderWithProviders(<Dashboard />, {
    preloadedState: {
      globalState: {
        currentMedium: {
          id: 'medium-a',
          educationMediumStages: [{ standards: [
            { id: 'class-a', name: 'Class A', divisions: [{ id: 'division-a', name: 'A' }] },
            { id: 'class-b', name: 'Class B', divisions: [{ id: 'division-b', name: 'B' }] },
          ] }],
        },
      },
    },
  });
  expect(screen.getByRole('combobox', { name: 'Class' })).toHaveValue('class-a');
  expect(subjectQuery).toHaveBeenLastCalledWith({ standardId: 'class-a', divisionId: 'division-a' }, { skip: false });
  expect(screen.getByTestId('scope')).toHaveTextContent('class-a:division-a:');
  fireEvent.change(screen.getByRole('combobox', { name: 'Subject' }), {
    target: { value: 'assignment-class-a::subject-class-a' },
  });
  expect(screen.getByTestId('scope')).toHaveTextContent('class-a:division-a:subject-class-a');

  fireEvent.change(screen.getByRole('combobox', { name: 'Class' }), { target: { value: 'class-b' } });
  expect(subjectQuery).toHaveBeenLastCalledWith({ standardId: 'class-b', divisionId: 'division-b' }, { skip: false });
  expect(screen.getByTestId('scope')).toHaveTextContent('class-b:division-b:');
  expect(screen.getByRole('combobox', { name: 'Subject' })).toHaveValue('');
});

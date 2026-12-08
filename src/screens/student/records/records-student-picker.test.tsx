import type { StudentDirectoryInput } from 'src/redux/student/records/student-records-types';

import { useState } from 'react';
import { vi, it, expect } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import RecordsStudentPicker from './records-student-picker';

const query = vi.hoisted(() => vi.fn());

vi.mock('src/redux/student/records/student-records-api', () => ({
  useGetStudentRecordsDirectoryQuery: (input: StudentDirectoryInput, options?: { skip?: boolean }) => {
    query(input, options);
    return {
      currentData: {
        items:
          !options?.skip && (input.studentId === 'ravi' || input.search === 'Ravi')
            ? [
                {
                  studentId: 'ravi',
                  firstName: 'Ravi',
                  lastName: 'Shah',
                  grNumber: 'GR-1043',
                  standardName: 'Class 5',
                  divisionName: 'A',
                },
              ]
            : [],
      },
      isFetching: false,
      isUninitialized: Boolean(options?.skip),
      isError: false,
      refetch: vi.fn(),
    };
  },
}));

function SearchHost() {
  const [selectedId, setSelectedId] = useState('ravi');
  return (
    <RecordsStudentPicker
      size="small"
      selectedId={selectedId}
      onSearchInput={() => setSelectedId('')}
      onSelect={(student) => setSelectedId(student?.studentId ?? '')}
    />
  );
}

it('preserves the newly typed name when searching clears the previous student selection', async () => {
  render(<SearchHost />);
  const input = screen.getByRole('combobox', { name: 'Student' });
  await waitFor(() => expect(input).toHaveValue('Ravi Shah · GR-1043'));
  fireEvent.change(input, { target: { value: 'Asha' } });
  await waitFor(() => expect(input).toHaveValue('Asha'));
});
it('searches only after typing in the selected report scope and clears a selection when typing again', async () => {
  query.mockClear();
  const onSelect = vi.fn();
  render(
    <RecordsStudentPicker
      searchOnly
      requireEnrollment
      academicYearId="year"
      placementScope={{ standardId: 'class', divisionId: 'division' }}
      onSelect={onSelect}
    />
  );
  const input = screen.getByRole('combobox', { name: 'Student' });
  fireEvent.focus(input);
  expect(query.mock.calls.every(([, options]) => options?.skip)).toBe(true);
  fireEvent.change(input, { target: { value: 'Ravi' } });
  fireEvent.click(await screen.findByRole('option', { name: /Ravi Shah/ }));
  expect(query).toHaveBeenCalledWith(
    {
      search: 'Ravi',
      population: 'All',
      includeActiveStudentList: false,
      requireEnrollment: true,
      academicYearId: 'year',
      standardId: 'class',
      divisionId: 'division',
      maxResultCount: 25,
    },
    { skip: false }
  );
  expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ studentId: 'ravi' }));
  fireEvent.change(input, { target: { value: 'Asha' } });
  expect(onSelect).toHaveBeenLastCalledWith(null);
  expect(input).toHaveValue('Asha');
  expect(screen.queryByRole('option', { name: /Ravi Shah/ })).not.toBeInTheDocument();
});

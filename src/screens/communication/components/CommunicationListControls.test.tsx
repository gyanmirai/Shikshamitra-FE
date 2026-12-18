import type { CommunicationAcademicScope } from 'src/redux/communication/communicationTypes';

import { useState } from 'react';
import { it, vi, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { CommunicationAcademicFilters } from './CommunicationListControls';

vi.mock('src/redux/board/boardApi', () => ({
  useGetAcademicHierarchyQuery: () => ({
    currentData: {
      items: [
        {
          id: 'cbse',
          name: 'CBSE',
          educationMediums: [
            {
              id: 'english',
              name: 'English',
              educationMediumStages: [
                {
                  standards: [
                    {
                      id: 'class-1',
                      name: 'Class 1',
                      divisions: [{ id: 'division-a', name: 'A' }],
                    },
                  ],
                },
              ],
            },
          ],
        },
        { id: 'gseb', name: 'GSEB', educationMediums: [{ id: 'gujarati', name: 'Gujarati' }] },
      ],
    },
  }),
}));

it('shows All options and clears each selected scope level and its descendants', async () => {
  const onScopeChange = vi.fn();
  function Filters() {
    const [scope, setScope] = useState<CommunicationAcademicScope>({});
    return (
      <CommunicationAcademicFilters
        academicYearId="year"
        scope={scope}
        onChange={(value) => {
          setScope(value);
          onScopeChange(value);
        }}
      />
    );
  }
  render(<Filters />);

  const select = async (label: RegExp, name: string) => {
    fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
    fireEvent.click(await screen.findByRole('option', { name }));
  };

  expect(screen.getByRole('combobox', { name: /^Board/ })).toHaveTextContent('All boards');

  await select(/^Board/, 'CBSE');
  await select(/^Medium/, 'English');
  await select(/^Class/, 'Class 1');
  await select(/^Division/, 'A');
  expect(onScopeChange).toHaveBeenLastCalledWith({
    boardId: 'cbse',
    mediumId: 'english',
    classId: 'class-1',
    divisionId: 'division-a',
  });

  await select(/^Division/, 'All divisions');
  expect(screen.getByRole('combobox', { name: /^Division/ })).toHaveTextContent('All divisions');
  expect(onScopeChange).toHaveBeenLastCalledWith({
    boardId: 'cbse',
    mediumId: 'english',
    classId: 'class-1',
  });

  await select(/^Division/, 'A');
  await select(/^Class/, 'All classes');
  expect(screen.getByRole('combobox', { name: /^Class/ })).toHaveTextContent('All classes');
  expect(onScopeChange).toHaveBeenLastCalledWith({ boardId: 'cbse', mediumId: 'english' });

  await select(/^Class/, 'Class 1');
  await select(/^Medium/, 'All mediums');
  expect(screen.getByRole('combobox', { name: /^Medium/ })).toHaveTextContent('All mediums');
  expect(onScopeChange).toHaveBeenLastCalledWith({ boardId: 'cbse' });

  await select(/^Medium/, 'English');
  await select(/^Board/, 'All boards');
  expect(onScopeChange).toHaveBeenLastCalledWith({});
  expect(screen.getByRole('combobox', { name: /^Medium/ })).toHaveAttribute('aria-disabled', 'true');

  await select(/^Board/, 'CBSE');
  await select(/^Medium/, 'English');
  await select(/^Board/, 'GSEB');
  expect(onScopeChange).toHaveBeenLastCalledWith({ boardId: 'gseb' });
  expect(screen.getByRole('combobox', { name: /^Class/ })).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByRole('combobox', { name: /^Division/ })).toHaveAttribute(
    'aria-disabled',
    'true'
  );
});

import { it, vi, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import FinanceDashboardScopeFields from './FinanceDashboardScopeFields';

const classes = [
  {
    classId: 'class-1',
    className: 'Class 1',
    boardId: 'cbse',
    mediumId: 'english',
    boardName: 'CBSE',
    mediumName: 'English',
    boardMedium: 'CBSE / English',
  },
  {
    classId: 'class-2',
    className: 'Class 2',
    boardId: 'gseb',
    mediumId: 'gujarati',
    boardName: 'GSEB',
    mediumName: 'Gujarati',
    boardMedium: 'GSEB / Gujarati',
  },
];

it('selects a permitted board and medium together and clears dependent filters', () => {
  const setScope = vi.fn();
  render(
    <FinanceDashboardScopeFields
      classes={classes}
      divisions={[]}
      scope={{ boardId: 'cbse', classId: 'class-1' }}
      setScope={setScope}
    />
  );

  const boardMedium = screen.getByRole('combobox', { name: /^board and medium/i });
  expect(boardMedium).toHaveTextContent('CBSE / All mediums');
  expect(screen.getByRole('combobox', { name: /^class/i })).toHaveTextContent('Class 1');

  fireEvent.mouseDown(boardMedium);
  expect(screen.getByRole('option', { name: 'CBSE / English' })).toBeVisible();
  fireEvent.click(screen.getByRole('option', { name: 'GSEB / Gujarati' }));
  expect(setScope).toHaveBeenLastCalledWith({ boardId: 'gseb', mediumId: 'gujarati' });

  fireEvent.mouseDown(boardMedium);
  fireEvent.click(screen.getByRole('option', { name: 'All boards and mediums' }));
  expect(setScope).toHaveBeenLastCalledWith({});
});

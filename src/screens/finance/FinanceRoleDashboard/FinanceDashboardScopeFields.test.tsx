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

it('lists only mediums for the selected permitted board and clears child selections', () => {
  const setScope = vi.fn();
  render(
    <FinanceDashboardScopeFields
      classes={classes}
      divisions={[]}
      scope={{ boardId: 'cbse', classId: 'class-1' }}
      setScope={setScope}
    />
  );

  fireEvent.mouseDown(screen.getByRole('combobox', { name: /^medium/i }));
  expect(screen.queryByRole('option', { name: 'Gujarati' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('option', { name: 'English' }));
  expect(setScope).toHaveBeenLastCalledWith({ boardId: 'cbse', mediumId: 'english' });

  fireEvent.mouseDown(screen.getByRole('combobox', { name: /^board/i }));
  fireEvent.click(screen.getByRole('option', { name: 'GSEB' }));
  expect(setScope).toHaveBeenLastCalledWith({ boardId: 'gseb' });
});

import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import { StudentSelectionLayout } from './StudentSelectionLayout';

const students = [{ id: 'one', label: 'Aarav Shah', grNumber: '101', divisionName: 'A' }];

describe('charge student selection controls', () => {
  it('keeps student names readable while selection is disabled', () => {
    const onSelectionChange = vi.fn();
    const { container } = render(
      <StudentSelectionLayout
        students={students}
        selectedStudentIds={['one']}
        onSelectionChange={onSelectionChange}
        disabled
      />
    );

    expect(screen.getByRole('checkbox', { name: /Aarav Shah/ })).toBeDisabled();
    expect(screen.getByText('Aarav Shah')).toBeVisible();
    expect(container.querySelector('.MuiListItemButton-root.Mui-disabled')).toBeNull();
    fireEvent.click(screen.getByText('Aarav Shah'));
    expect(onSelectionChange).not.toHaveBeenCalled();
  });

  it('selects students through their label and exposes named checkboxes', () => {
    const onSelectionChange = vi.fn();
    render(
      <StudentSelectionLayout
        students={students}
        selectedStudentIds={[]}
        onSelectionChange={onSelectionChange}
      />
    );

    fireEvent.click(screen.getByText('Aarav Shah'));
    expect(onSelectionChange).toHaveBeenCalledWith(['one']);
    expect(screen.getByRole('checkbox', { name: /Aarav Shah/ })).toBeEnabled();
  });
  it('selects all server-matching students, including students on other pages', () => {
    const onSelectionChange = vi.fn();
    render(
      <StudentSelectionLayout
        students={students}
        matchingStudentIds={['one', 'two']}
        totalCount={2}
        page={0}
        onPageChange={vi.fn()}
        selectedStudentIds={[]}
        onSelectionChange={onSelectionChange}
      />
    );
    const selectAll = screen.getByRole('checkbox', { name: 'Select all results' });
    expect(selectAll).toHaveAccessibleDescription('2 matching results');
    fireEvent.click(selectAll);
    expect(onSelectionChange).toHaveBeenCalledWith(['one', 'two']);
  });
});

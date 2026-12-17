import type { IData } from 'src/components/customizabaleTable/types';

import { isValidElement } from 'react';
import { vi, it, expect, describe } from 'vitest';

import { getElectiveAssignmentColumns } from './electiveAssignmentColumns';

import type { StudentElectiveRow } from '../types';

const students: StudentElectiveRow[] = [
  {
    studentId: 'student-one',
    studentName: 'Student One',
    rollNo: '1',
    selectedSubjectId: 'pt',
    selectableSubjects: [{ subjectId: 'pt', subjectName: 'PT' }],
  },
];

const createColumns = (
  isLocked: boolean,
  rows = students,
  onCorrectLocked?: (student: StudentElectiveRow) => void
) =>
  getElectiveAssignmentColumns({
    isLocked,
    students: rows,
    selectedRowIds: new Set(),
    studentSelections: { 'student-one': 'pt' },
    onToggleRow: vi.fn(),
    onToggleAllRows: vi.fn(),
    onToggleSubject: vi.fn(),
    getPreferenceMatch: () => 'noPreference',
    getRowStatus: () => 'assigned',
    onCorrectLocked,
  });

describe('elective assignment columns', () => {
  it('shows Actions for authorized locked rows and leaves unlocked rows editable in place', () => {
    const onCorrectLocked = vi.fn();
    const lockedStudent = { ...students[0], studentId: 'student-locked', isLocked: true };
    const mixedRoster = [...students, lockedStudent];
    const actions = createColumns(false, mixedRoster, onCorrectLocked)
      .find((column) => column.id === 'lockedCorrection');

    expect(actions?.label).toBe('Actions');
    expect(isValidElement(actions?.render?.(undefined, lockedStudent as IData))).toBe(true);
    expect(actions?.render?.(undefined, students[0] as IData)).toBeNull();
    expect(createColumns(false, mixedRoster).some((column) => column.id === 'lockedCorrection'))
      .toBe(false);
  });

  it('omits Actions when the roster has no locked rows to correct', () => {
    const columns = createColumns(false, students, vi.fn());
    expect(columns.some((column) => column.id === 'lockedCorrection')).toBe(false);
  });
  it('lets pinned identity, selection, and status columns scroll away on phones', () => {
    expect(createColumns(false).filter((column) => column.sticky)
      .every((column) => column.stickyOnMobile === false)).toBe(true);
  });
  it('disables subject controls only for locked rows in a mixed roster', () => {
    const subjectColumn = createColumns(false).find((column) => column.id === 'electiveSubjects');
    const lockedControl = subjectColumn?.render?.(undefined, {
      ...students[0],
      isLocked: true,
    } as IData);
    const newControl = subjectColumn?.render?.(undefined, {
      ...students[0],
      isLocked: false,
    } as IData);
    expect(
      isValidElement<{ disabled?: boolean }>(lockedControl) && lockedControl.props.disabled
    ).toBe(true);
    expect(isValidElement<{ disabled?: boolean }>(newControl) && newControl.props.disabled).toBe(
      false
    );
  });

  it('removes selection and duplicate row status columns after locking', () => {
    expect(createColumns(true).map((column) => column.id)).toEqual([
      'studentName',
      'rollNo',
      'preference',
      'electiveSubjects',
    ]);
  });

  it('keeps selection and assignment status controls while editing', () => {
    const columns = createColumns(false);

    expect(columns.map((column) => column.id)).toEqual([
      'rowSelect',
      'studentName',
      'rollNo',
      'preference',
      'electiveSubjects',
      'status',
    ]);
    expect(columns.find((column) => column.id === 'electiveSubjects')?.label).toBe(
      'Choose elective subject'
    );
  });
});

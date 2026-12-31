import { it, expect } from 'vitest';

import { getHomeworkValidationSchema } from './homeworkTypeReports/HomeworkTypeReportValidation';
import { getAssignmentValidationSchema } from './assignmentTypeReports/AssignmentTypeReportValidation';

const year = { startDate: '2026-04-01', endDate: '2027-03-31' };

it('applies the assignment selection requirement only to assignment reports', () => {
  const fields = ['assignments'];
  expect(getAssignmentValidationSchema(fields, fields, year).isValidSync({ assignments: [] })).toBe(
    false
  );
  expect(getHomeworkValidationSchema(fields, fields, year).isValidSync({ assignments: [] })).toBe(
    true
  );
});

it.each([getHomeworkValidationSchema, getAssignmentValidationSchema])(
  'validates visible fields and ignores hidden requirements',
  (build) => {
    const schema = build(['organization', 'teachers'], ['teachers', 'students'], year);
    expect(schema.isValidSync({ organization: 'school', teachers: ['t'] })).toBe(true);
    expect(schema.isValidSync({ organization: 'school', teachers: [] })).toBe(false);
    expect(schema.isValidSync({ teachers: ['t'] })).toBe(false);
  }
);

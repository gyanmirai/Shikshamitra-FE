import { it, expect } from 'vitest';

import { formatPayslipIssueDate } from './payslip-issue-date';

it('uses the same Indian calendar date for the list and document history as the official PDF', () => {
  expect(formatPayslipIssueDate('2026-11-28T18:29:59Z')).toBe('28 Nov 2026');
  expect(formatPayslipIssueDate('2026-11-28T18:30:00Z')).toBe('29 Nov 2026');
  expect(formatPayslipIssueDate('2026-11-28T10:30:00-08:00', true)).toBe('29 Nov 2026 00:00');
});

it('shows a placeholder for absent or invalid issue timestamps', () => {
  expect(formatPayslipIssueDate(null)).toBe('-');
  expect(formatPayslipIssueDate('invalid')).toBe('-');
});

import { it, expect } from 'vitest';

import { reportCsv } from './report-csv';

it('exports aggregate results with Gujarati labels and prevents spreadsheet formulas', () => {
  const summary = {
    name: 'ગુજરાતી',
    total: 4,
    completed: 3,
    overdue: 1,
    disputed: 1,
    average: 4.5,
  };
  const result = reportCsv([
    {
      year: '2026',
      summary,
      departments: [{ ...summary, name: ' =SUM(1,1)' }],
      cycles: [{ ...summary, name: '"Term"' }],
      competencies: [{ name: '@input', reviews: 3, average: 4 }],
      plans: 1,
      completedPlans: 0,
      verifiedCpdMinutes: null,
    },
  ]);
  expect(result).toContain('"ગુજરાતી","4","3","1","1","4.5"');
  expect(result).toContain("' =SUM(1,1)");
  expect(result).toContain('"""Term"""');
  expect(result).toContain("'@input");
  expect(result).not.toContain('null');
});

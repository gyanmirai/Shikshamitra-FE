import type { Breakdown, AppraisalYearReport } from 'src/redux/hr/appraisal-insights-api';

function quote(value: string | number | null | undefined) {
  const text = String(value ?? '');
  const safe = /^[\s]*[=+@\-＝＋－＠]/u.test(text) ? `'${  text}` : text;
  return `"${  safe.replaceAll('"', '""')  }"`;
}

export function reportCsv(reports: AppraisalYearReport[]) {
  const rows = reports.flatMap((year) => {
    const group = (type: string, value: Breakdown) => [
      year.year,
      type,
      value.name,
      value.total,
      value.completed,
      value.overdue,
      value.disputed,
      value.average,
    ];
    return [
      [...group('Year', year.summary), year.plans, year.completedPlans, year.verifiedCpdMinutes],
      ...year.departments.map((item) => group('Department', item)),
      ...year.cycles.map((item) => group('Cycle', item)),
      ...year.competencies.map((item) => [
        year.year,
        'Competency',
        item.name,
        '',
        item.reviews,
        '',
        '',
        item.average,
      ]),
    ];
  });
  const header = [
    'Academic year',
    'Group',
    'Name',
    'Reviews',
    'Completed',
    'Overdue',
    'Disputed',
    'Mean score',
    'Plans',
    'Plans completed',
    'Verified school CPD minutes',
  ];
  const content = [header, ...rows]
    .map((row) => header.map((_, i) => quote(row[i])).join(','))
    .join('\r\n');
  return `\uFEFF${content}`;
}

export function downloadReport(reports: AppraisalYearReport[]) {
  const url = URL.createObjectURL(
    new Blob([reportCsv(reports)], { type: 'text/csv;charset=utf-8' })
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'appraisal-report.csv';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

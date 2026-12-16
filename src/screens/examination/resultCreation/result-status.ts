export function getResultStatus(status?: string) {
  switch (status?.toLowerCase()) {
    case 'pass':
      return { label: 'Passed', color: 'success' } as const;
    case 'fail':
      return { label: 'Failed', color: 'error' } as const;
    case 'compartment':
      return { label: 'Compartment', color: 'warning' } as const;
    case 'withheld':
      return { label: 'Withheld', color: 'warning' } as const;
    case 'absent':
      return { label: 'Absent', color: 'default' } as const;
    default:
      return { label: status || '—', color: 'default' } as const;
  }
}

export function getSubjectResultLabel(marks?: string | number | null, isPassed?: boolean | null) {
  const value = String(marks ?? '')
    .trim()
    .toLowerCase();
  if (value === 'ab' || value === 'absent') return 'Absent';
  if (!value || value === '—') return 'Not recorded';
  if (isPassed == null) return '—';
  return isPassed ? 'Pass' : 'Fail';
}

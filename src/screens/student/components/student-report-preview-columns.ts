const numericColumns = new Set([
  'active students', 'total students', 'age (years)', 'roll number', 'roll no.', 'serial no.', 'sr. no.',
  'students', 'capacity', 'occupied seats', 'available seats', 'occupancy %', 'percentage',
  'male', 'female', 'other', 'not recorded', 'total', 'issue count', 'days waiting', 'follow-up count',
  'inquiries', 'applications', 'started', 'submitted', 'approved', 'rejected', 'waitlisted', 'finalized', 'activated',
  'expected days', 'recorded days', 'present days', 'absent days', 'unmarked days', 'eligible student-days',
  'present', 'absent', 'approved leave', 'unmarked', 'present credit', 'denominator credit', 'attendance %',
  'opening strength', 'closing strength', 'net change', 'strength',
]);

const wrappedColumns = new Set([
  'student', 'board', 'medium', 'class', 'division', 'address', 'local address', 'permanent address',
  'value', 'issues', 'missing details', 'document', 'next action', 'next step', 'last handled by',
  'latest follow-up by', 'pending with', 'exit reason', 'reason', 'remarks',
]);

export function studentReportPreviewColumn(label: string) {
  const key = label.toLowerCase();
  return { id: label, label, align: numericColumns.has(key) ? 'right' as const : undefined, wrap: wrappedColumns.has(key) };
}

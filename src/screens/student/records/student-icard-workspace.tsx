'use client';

import { useSearchParams } from 'next/navigation';

import StudentICardAssignment from './student-icard-assignment';
import StudentIssuedCardHistory from './student-issued-card-history';

export default function StudentICardWorkspace() {
  const params = useSearchParams();

  return params.get('view') === 'issued' ? (
    <StudentIssuedCardHistory />
  ) : (
    <StudentICardAssignment />
  );
}

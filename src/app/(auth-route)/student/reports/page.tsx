import { Suspense } from 'react';
import StudentReportsScreen from 'src/screens/student/reports';

export default function StudentReports() {
  return (
    <Suspense>
      <StudentReportsScreen />
    </Suspense>
  );
}

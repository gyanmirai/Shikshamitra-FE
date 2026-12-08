import { Suspense } from 'react';
import AdmissionReports from 'src/screens/student/admissions/reports';

export default function Page() {
  return (
    <Suspense>
      <AdmissionReports />
    </Suspense>
  );
}

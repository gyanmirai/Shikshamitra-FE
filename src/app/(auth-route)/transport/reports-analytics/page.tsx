import { Suspense } from 'react';
import TransportReportWorkspace from 'src/screens/transport/reports/workspace';

export default function TransportReportsPage() {
  return (
    <Suspense>
      <TransportReportWorkspace />
    </Suspense>
  );
}

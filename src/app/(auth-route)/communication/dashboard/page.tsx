import { Suspense } from 'react';
import LinearProgress from '@mui/material/LinearProgress';
import CommunicationDashboard from 'src/screens/communication/dashboard';

const CommunicationDashboardScreen = () => (
  <Suspense fallback={<LinearProgress aria-label="Loading communication dashboard" />}>
    <CommunicationDashboard />
  </Suspense>
);

export default CommunicationDashboardScreen;

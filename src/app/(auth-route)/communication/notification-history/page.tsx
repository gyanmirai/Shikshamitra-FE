import React, { Suspense } from 'react';
import LinearProgress from '@mui/material/LinearProgress';
import NotificationHistory from 'src/screens/communication/NotificationHistory';

const NotificationPage = () => (
  <Suspense fallback={<LinearProgress aria-label="Loading notification history" />}>
    <NotificationHistory />
  </Suspense>
);

export default NotificationPage;

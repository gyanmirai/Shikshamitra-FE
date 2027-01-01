import '@fontsource/public-sans/400.css';
import '@fontsource/public-sans/600.css';
import '@fontsource/public-sans/700.css';
import 'simplebar-react/dist/simplebar.min.css';

import type { ScheduleDeliveryStatus } from 'src/redux/communication/schoolScheduleApi';
import type { ISchoolWiseAnnouncement } from 'src/screens/communication/announcement/type';

import dayjs from 'dayjs';
import { useState } from 'react';
import { Toaster } from 'sonner';
import utc from 'dayjs/plugin/utc';
import { Provider } from 'react-redux';
import timezone from 'dayjs/plugin/timezone';
import { api } from 'src/redux/service';
import { createRoot } from 'react-dom/client';
import { configureStore } from '@reduxjs/toolkit';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { Box, Button, Stack, Alert, CssBaseline, Typography } from '@mui/material';
import { defaultSettings } from 'src/components/settings/config-settings';
import ScheduleDeliveryDialog from 'src/screens/communication/meetings/ScheduleDeliveryDialog';
import AnnouncementDeliveryDialog from 'src/screens/communication/announcement/components/AnnouncementDeliveryDialog';
import { ChannelFormatPanel } from 'src/screens/communication/announcement/components/form/ChannelFormats';
import { useGetSchoolSchedulesQuery } from 'src/redux/communication/schoolScheduleApi';

dayjs.extend(utc);
dayjs.extend(timezone);

const store = configureStore({
  reducer: {
    confirmPopup: () => ({ isChanges: false }),
    auth: () => ({ permissions: [] }),
    [api.reducerPath]: api.reducer,
  },
  middleware: (defaults) => defaults({ serializableCheck: false }).concat(api.middleware),
});

function Fixture() {
  const [status, setStatus] = useState<ScheduleDeliveryStatus>();
  const [kind, setKind] = useState<'Meeting' | 'Event' | 'Announcement'>('Meeting');
  const [showPreview, setShowPreview] = useState(false);
  const { data } = useGetSchoolSchedulesQuery(
    { academicYearId: 'qa-year', status: 'Completed', skipCount: 0, maxResultCount: 10 },
    { pollingInterval: 1000 }
  );
  const item = data?.items[0];
  return (
    <Box sx={{ p: 3 }}>
      <Alert severity="info">
        Isolated delivery UI verification with synthetic recipients and a mock delivery service.
      </Alert>
      <Typography variant="h5" sx={{ mt: 3, mb: 2 }}>
        Communication deliveries — QA
      </Typography>
      <Stack direction="row" spacing={1}>
        {(['Meeting', 'Event', 'Announcement'] as const).map((type) => (
          <Button key={type} variant={kind === type ? 'contained' : 'outlined'} onClick={() => { setStatus(undefined); setKind(type); }}>{type}</Button>
        ))}
        <Button onClick={() => setShowPreview((value) => !value)}>Email preview</Button>
      </Stack>
      {showPreview && (
        <ChannelFormatPanel channels={['Email']} formats={[]} title="Sports day" description="<p>Bring your sports kit.</p>"
          link="" documentNames={['Sports Schedule.pdf', 'Consent & Details.pdf']} startDate={null} endDate={null}
          schedule={kind !== 'Announcement'} onFormatChange={() => undefined} />
      )}
      {item && (
        <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
          <Typography>{item.title}</Typography>
          <Button onClick={() => setStatus('Sending')} color="warning">
            Sending {item.sendingCount}
          </Button>
          <Button onClick={() => setStatus('Sent')} color="success">
            Sent {item.sentCount}
          </Button>
          <Button onClick={() => setStatus('Failed')} color="error">
            Failed {item.failedCount}
          </Button>
        </Stack>
      )}
      {item && status && kind !== 'Announcement' && (
        <ScheduleDeliveryDialog
          key={status}
          academicYearId="qa-year"
          selection={{ schedule: { ...item, kind }, status }}
          onClose={() => setStatus(undefined)}
        />
      )}
      {item && status && kind === 'Announcement' && (
        <AnnouncementDeliveryDialog
          key={status}
          academicYearId="qa-year"
          selection={{ announcement: { ...item, id: 'qa-announcement' } as unknown as ISchoolWiseAnnouncement, status }}
          canPublish
          onClose={() => setStatus(undefined)}
        />
      )}
      <Toaster />
    </Box>
  );
}

createRoot(document.getElementById('root')!).render(
  <Provider store={store}>
    <ThemeProvider
      theme={createTheme(defaultSettings)}
      defaultMode="light"
      modeStorageKey="qa-schedule-delivery-mode"
    >
      <CssBaseline />
      <Fixture />
    </ThemeProvider>
  </Provider>
);

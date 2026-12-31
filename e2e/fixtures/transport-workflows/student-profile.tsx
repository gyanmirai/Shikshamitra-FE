import { Box, Stack, Typography } from '@mui/material';
import StudentTransportProfile from 'src/screens/student/studentProfile/transport';

import { fixtureStudent, type ProfileState } from './student-profile-data';

export function StudentTransportProfilePreview() {
  const query = new URLSearchParams(window.location.search);
  const state = query.get('state');
  const selected: ProfileState =
    state === 'active' || state === 'pending' || state === 'mismatch' ? state : 'empty';
  const student = fixtureStudent(selected);
  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: 'background.default', p: { xs: 1, md: 2 } }}>
      <Stack spacing={2} sx={{ maxWidth: 1200, mx: 'auto' }}>
        <Typography variant="h6">Student Profile · Transport (synthetic test fixture)</Typography>
        <StudentTransportProfile student={student} />
      </Stack>
    </Box>
  );
}

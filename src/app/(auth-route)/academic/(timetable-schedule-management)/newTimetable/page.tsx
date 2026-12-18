import { Suspense } from 'react';
import LinearProgress from '@mui/material/LinearProgress';
import { TimetableManagementWorkspace } from 'src/screens/academic/timetable-schedule-management/timeTable/TimetableManagementWorkspace';

const NewTimetable = () => (
  <Suspense fallback={<LinearProgress aria-label="Loading timetable" />}>
    <TimetableManagementWorkspace />
  </Suspense>
);

export default NewTimetable;

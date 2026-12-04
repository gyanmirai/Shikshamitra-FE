import type { AcademicTimetablePeriod } from 'src/redux/student/records/student-profile-academic-api';

import { useMemo } from 'react';
import { useTheme } from '@mui/material/styles';
import { Scrollbar } from 'src/components/scrollbar';
import { EmptyContent } from 'src/components/empty-content';
import TimeTableView from 'src/screens/academic/timetable-schedule-management/timeTable/component/timeTableView';

import { studentTimetableSlots } from './academic-panel-model';

const noPeriods: AcademicTimetablePeriod[] = [];

export function StudentAcademicTimetable({
  periods = noPeriods,
}: {
  periods?: AcademicTimetablePeriod[];
}) {
  const theme = useTheme();
  const subjectColor = theme.palette.primary.main;
  const slots = useMemo(
    () => studentTimetableSlots(periods, subjectColor),
    [periods, subjectColor]
  );

  if (!slots.length) {
    return <EmptyContent sx={{ py: 3 }} title="No periods in the published timetable." />;
  }

  return (
    <Scrollbar
      sx={{
        minWidth: 0,
        '& .MuiTableContainer-root': { overflow: 'visible' },
        '& .MuiTable-root': { minWidth: 140 * (slots[0].dayData.length + 1) },
      }}
    >
      <TimeTableView
        isClassVisible={false}
        isDivisionVisible={false}
        isDrag={false}
        isRoomVisible
        isTeacherVisible
        timeTableData={slots}
        showThreeDots={false}
        showCreateSlots={false}
      />
    </Scrollbar>
  );
}

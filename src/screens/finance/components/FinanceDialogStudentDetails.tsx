import { GlobalIcons } from 'src/utils/icons';
import { Box } from '@mui/material';

import { DetailField, DetailSection } from './detail-view';

export interface FinanceDialogStudent {
  studentName?: string;
  grNumber?: string | number;
  rollNumber?: string | number;
  standardName?: string;
  divisionName?: string;
}

export default function FinanceDialogStudentDetails({
  student,
  collapsible,
}: {
  student: FinanceDialogStudent;
  collapsible?: boolean;
}) {
  const classDivision = [student.standardName, student.divisionName].filter(Boolean).join(' / ');

  return (
    <DetailSection
      title="Student Details"
      collapsible={collapsible}
      icon={GlobalIcons.assigned}
      helpText="The student and academic details associated with this request."
    >
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
        <DetailField label="Student name" value={student.studentName} />
        <DetailField label="Roll no." value={student.rollNumber} />
        <DetailField label="GR no." value={student.grNumber} />
        <DetailField label="Class / Division" value={classDivision} />
      </Box>
    </DetailSection>
  );
}

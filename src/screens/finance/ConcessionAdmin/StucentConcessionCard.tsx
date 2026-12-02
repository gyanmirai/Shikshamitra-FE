import { Skeleton } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { DetailGrid, DetailField, DetailSection } from 'src/screens/finance/components/detail-view';

type StudentInformation = {
  name?: string;
  studentName?: string;
  grNumber?: string | number;
  rollNo?: string;
  standardName?: string;
  divisionName?: string;
  boardName?: string;
  educationMediumName?: string;
  boardMedium?: string;
};

export default function StudentInformationAccordion({
  student,
  loading = false,
}: {
  student: StudentInformation | null;
  loading?: boolean;
}) {
  const boardMedium =
    student?.boardName || student?.educationMediumName
      ? `${student.boardName || '—'} / ${student.educationMediumName || '—'}`
      : student?.boardMedium;
  const fields = [
    { label: 'Student name', value: student?.name || student?.studentName },
    { label: 'GR number', value: student?.grNumber },
    { label: 'Roll number', value: student?.rollNo },
    { label: 'Class', value: student?.standardName },
    { label: 'Division', value: student?.divisionName },
    { label: 'Board / medium', value: boardMedium },
  ];
  return (
    <DetailSection
      title="Student Information"
      icon={GlobalIcons.assigned}
      helpText="Student identity and academic placement, including the assigned board and education medium."
    >
      <DetailGrid desktopColumns={6}>
        {fields.map((field) => (
          <DetailField
            key={field.label}
            label={field.label}
            value={loading ? <Skeleton variant="text" width="65%" aria-hidden /> : field.value}
          />
        ))}
      </DetailGrid>
    </DetailSection>
  );
}

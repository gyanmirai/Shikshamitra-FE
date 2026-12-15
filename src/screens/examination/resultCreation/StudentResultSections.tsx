import type { ReactNode } from 'react';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  StudentResultDetails,
  StudentResultSubject,
} from 'src/redux/academicAPI/ExaminationApi/ResultApi/resultApi';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Stack, Skeleton, LinearProgress } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';

import { getResultStatus, getSubjectResultLabel } from './result-status';

const subjectColumns: IColumn[] = [
  { id: 'subjectName', label: 'Subject', minWidth: 135, rowHeader: true },
  { id: 'maxMarks', label: 'Max marks', minWidth: 95, filterType: 'number' },
  {
    id: 'marksObtained',
    label: 'Score and progress',
    minWidth: 155,
    filterType: 'number',
    render: (value: string, row) => {
      const subject = row as StudentResultSubject;
      const score = Number.parseFloat(value);
      const max = Number.parseFloat(subject.maxMarks);
      if (!Number.isFinite(score) || !(max > 0)) return value || '—';

      return (
        <Stack direction="row" alignItems="center" spacing={1}>
          <LinearProgress
            variant="determinate"
            value={Math.max(0, Math.min(100, (score / max) * 100))}
            aria-label={`${subject.subjectName} score`}
            aria-valuetext={`${score} out of ${max}`}
            color={subject.isPassed === false ? 'error' : 'primary'}
            sx={{ flex: 1, height: 6, borderRadius: 1 }}
          />
          <span>{value}</span>
        </Stack>
      );
    },
  },
  { id: 'grade', label: 'Grade' },
  { id: 'remarks', label: 'Remark', minWidth: 90 },
  {
    id: 'isPassed',
    label: 'Status',
    minWidth: 115,
    isSort: false,
    isFilter: false,
    exportValue: (_, subject) => getSubjectResultLabel(subject.marksObtained, subject.isPassed),
    render: (value: boolean | null, row) => {
      const label = getSubjectResultLabel(row.marksObtained, value);
      return (
        <Label variant="soft" color={getResultStatus(label).color}>
          {label}
        </Label>
      );
    },
  },
];

export default function StudentResultSections({ data }: { data?: StudentResultDetails }) {
  const classAndDivision =
    data && [data.className, data.divisionName].filter((name) => name && name !== '—').join(' – ');
  const status = getResultStatus(data?.status);
  const rank = data?.rank ? `${data.rank} of ${data.totalStudentsInClass}` : '—';
  const fields = (items: [string, ReactNode][]) =>
    items.map(([label, value]) => (
      <DetailField
        key={label}
        label={label}
        labelAppearance="standard"
        value={data ? value || '—' : <Skeleton width={label === 'Student name' ? '75%' : 64} />}
      />
    ));

  return (
    <Stack spacing={2} aria-busy={!data || undefined}>
      <DetailSection
        title="Student Information"
        icon={GlobalIcons.studentProfile}
        helpText="Class, division and register details identify the student for this result."
      >
        <DetailGrid desktopColumns={4} desktopMinWidth={700}>
          {fields([
            ['Student name', data?.studentName],
            ['Class and division', classAndDivision],
            ['GR number', data?.grNo],
            ['Roll number', data?.rollNo],
          ])}
        </DetailGrid>
      </DetailSection>
      <DetailSection
        title="Result Summary"
        icon="mdi:chart-box-outline"
        helpText="Marks and percentage come from the saved result. Class rank and attendance appear when available."
      >
        <DetailGrid desktopColumns={3}>
          {fields([
            ['Marks', data && `${data.obtainedMarks} / ${data.totalMarks}`],
            ['Grade', data?.grade],
            ['Class rank', rank],
            ['Attendance', data?.attendancePercentage],
            ['Percentage', data?.percentage],
            [
              'Status',
              <Label variant="soft" color={status.color}>
                {status.label}
              </Label>,
            ],
          ])}
        </DetailGrid>
      </DetailSection>
      <DetailSection
        title="Subject Marks"
        icon="mdi:format-list-bulleted"
        helpText="The table shows marks, grades and status for each subject the student takes in this exam."
      >
        <CustomizableTable
          tableTitle="Student Subject Results"
          tableId="student-subject-results-table"
          variant="embedded"
          defaultRowsPerPage={5}
          rowsPerPageOptions={[5, 10, 25]}
          isLoading={!data}
          noDataText="No subject marks are available for this result."
          columns={subjectColumns}
          data={data?.subjects ?? []}
        />
      </DetailSection>
    </Stack>
  );
}

import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  AcademicExam,
  AcademicLearningTask,
  StudentAcademicContext,
  StudentAcademicDetailSection,
} from 'src/redux/student/records/student-profile-academic-api';

import { GlobalIcons } from 'src/utils/icons';
import { fPercent } from 'src/utils/format-number';
import { sanitizeHtml } from 'src/utils/sanitize-html';
import { fDate, formatStr } from 'src/utils/format-time';
import { Box, Alert, Stack, Button } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';
import { formatLearningTaskDateTime } from 'src/utils/learning-task-date-time';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';
import { useGetStudentProfileAcademicDetailQuery } from 'src/redux/student/records/student-profile-academic-api';

import { academicMarks, AcademicStatusLabel } from './academic-record-presenters';
import {
  formatAcademicClock,
  isAcademicAccessDenied,
  matchesAcademicContext,
} from './academic-panel-model';
import {
  AcademicLoading,
  AcademicLoadError,
  AcademicAccessNotice,
  AcademicAvailabilityNotice,
} from './academic-panel-feedback';

export type AcademicDetailSelection = {
  id: string;
  title: string;
  section: StudentAcademicDetailSection;
};

const examScheduleColumns: IColumn[] = [
  { id: 'subjectName', label: 'Subject', rowHeader: true, minWidth: 140 },
  {
    id: 'examDate',
    label: 'Date',
    minWidth: 104,
    render: (date) => (date ? fDate(date, formatStr.split.date) : '—'),
  },
  {
    id: 'startTime',
    label: 'Time',
    minWidth: 130,
    render: (start, row) =>
      start && row.endTime
        ? `${formatAcademicClock(start)} – ${formatAcademicClock(row.endTime)}`
        : formatAcademicClock(start),
  },
];

const marksColumn: IColumn = {
  id: 'marksObtained',
  label: 'Marks',
  minWidth: 90,
  render: (earned, row) => (row.isAbsent ? 'Absent' : academicMarks(earned, row.totalMarks)),
};

function TaskDetails({ item }: { item: AcademicLearningTask }) {
  return (
    <Stack spacing={1.5}>
      <DetailSection
        title="Task Details"
        icon={GlobalIcons.notebook}
        helpText="Task information published for this student’s class and subject."
      >
        <DetailGrid>
          <DetailField
            label="Type"
            value={item.type === 'homework' ? 'Homework' : 'Assignment'}
            labelAppearance="standard"
          />
          <DetailField label="Subject" value={item.subjectName} labelAppearance="standard" />
          <DetailField
            label="Assigned"
            value={formatLearningTaskDateTime(item.assignedDate, formatStr.split.dateTime)}
            labelAppearance="standard"
          />
          <DetailField
            label="Due"
            value={formatLearningTaskDateTime(item.dueDate, formatStr.split.dateTime)}
            labelAppearance="standard"
          />
          {item.description && (
            <DetailField
              label="Instructions"
              value={
                <Box
                  sx={{ '& p:first-of-type': { mt: 0 }, overflowWrap: 'anywhere' }}
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(item.description) }}
                />
              }
              labelAppearance="standard"
              fullWidth
            />
          )}
        </DetailGrid>
      </DetailSection>
      <DetailSection
        title="Submission"
        icon={GlobalIcons.documentIcon}
        helpText="The recorded submission status and any published feedback for this student."
      >
        <DetailGrid>
          <DetailField
            label="Status"
            value={<AcademicStatusLabel status={item.status} type="task" />}
            labelAppearance="standard"
          />
          {item.submittedAt && (
            <DetailField
              label="Submitted"
              value={formatLearningTaskDateTime(item.submittedAt, formatStr.split.dateTime)}
              labelAppearance="standard"
            />
          )}
          {item.marksObtained != null && (
            <DetailField
              label="Marks"
              value={academicMarks(item.marksObtained, item.totalMarks)}
              labelAppearance="standard"
            />
          )}
          {item.feedback && (
            <DetailField
              label="Feedback"
              value={item.feedback}
              labelAppearance="standard"
              fullWidth
            />
          )}
        </DetailGrid>
      </DetailSection>
    </Stack>
  );
}

function ExamDetails({ item, canViewResults }: { item: AcademicExam; canViewResults: boolean }) {
  const showMarks = canViewResults && item.resultStatus === 'published';
  return (
    <Stack spacing={1.5}>
      <DetailSection
        title="Exam Summary"
        icon={GlobalIcons.notebook}
        helpText="The exam and publication statuses for the selected student."
      >
        <DetailGrid>
          <DetailField
            label="Exam status"
            value={<AcademicStatusLabel status={item.status} type="exam" />}
            labelAppearance="standard"
          />
          <DetailField
            label="Result status"
            value={<AcademicStatusLabel status={item.resultStatus} type="result" />}
            labelAppearance="standard"
          />
          {showMarks && item.overallObtained != null && (
            <DetailField
              label="Total marks"
              value={academicMarks(item.overallObtained, item.overallTotal)}
              labelAppearance="standard"
            />
          )}
          {showMarks && item.percentage != null && (
            <DetailField
              label="Percentage"
              value={fPercent(item.percentage)}
              labelAppearance="standard"
            />
          )}
          {showMarks && item.grade && (
            <DetailField label="Grade" value={item.grade} labelAppearance="standard" />
          )}
        </DetailGrid>
      </DetailSection>
      <DetailSection
        title="Exam Papers"
        icon={GlobalIcons.documentIcon}
        helpText="Papers scheduled for the student’s subjects. Released marks are shown where permitted."
      >
        <CustomizableTable
          tableId="student-profile-academic-exam-papers"
          tableTitle="Exam papers"
          variant="embedded"
          columns={showMarks ? [...examScheduleColumns, marksColumn] : examScheduleColumns}
          data={item.papers ?? []}
          showToolbar={false}
          isPagination={false}
          isFilter={false}
          isShowedDense={false}
          noDataText="No eligible exam papers."
          getRowKey={(row) => row.id}
        />
      </DetailSection>
    </Stack>
  );
}

export function StudentAcademicDetail({
  context,
  selection,
  onClose,
  canViewResults,
}: {
  context: StudentAcademicContext;
  selection: AcademicDetailSelection;
  onClose: () => void;
  canViewResults: boolean;
}) {
  const query = useGetStudentProfileAcademicDetailQuery({
    ...context,
    section: selection.section,
    recordId: selection.id,
  });
  const detail = query.currentData;
  const data = matchesAcademicContext(detail, context) ? detail : undefined;
  const item = data?.item?.id === selection.id ? data.item : undefined;
  const isLoading = query.isLoading || (query.isFetching && !data);
  const inaccessible = query.isError && isAcademicAccessDenied(query.error);
  const gone =
    query.isError && query.error && 'status' in query.error && query.error.status === 404;

  return (
    <CustomDialog
      open
      hasForm={false}
      guardUnsavedChanges={false}
      maxWidth="md"
      title={selection.title}
      titleInfo="Details for this student in the selected academic year."
      handleClose={onClose}
    >
      <DialogScrollContent>
        {isLoading ? (
          <AcademicLoading label="Loading academic details" />
        ) : inaccessible ? (
          <AcademicAccessNotice />
        ) : gone ? (
          <Alert severity="info">This record is no longer available.</Alert>
        ) : query.isError || !data ? (
          <AcademicLoadError onRetry={query.refetch} />
        ) : data.availability !== 'available' ? (
          <AcademicAvailabilityNotice availability={data.availability} />
        ) : item ? (
          'type' in item ? (
            <TaskDetails item={item} />
          ) : (
            <ExamDetails item={item} canViewResults={canViewResults} />
          )
        ) : (
          <Alert severity="info">This record is no longer available.</Alert>
        )}
      </DialogScrollContent>
      <Stack
        direction="row"
        justifyContent="flex-end"
        sx={{ borderTop: 1, borderColor: 'divider', p: 2 }}
      >
        <Button size="small" variant="outlined" color="inherit" onClick={onClose}>
          Close
        </Button>
      </Stack>
    </CustomDialog>
  );
}

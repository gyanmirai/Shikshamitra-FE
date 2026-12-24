import { Label } from 'src/components/label';
import { Box, Tab, Tabs, Button } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import { StudentFeedback } from 'src/components/student-feedback';

import { AdmissionQueryError } from '../admission-query-error';
import { formatAssessmentSchedule } from './assessment-date-time';
import { AdmissionAcademicFilters } from '../admission-academic-filters';

import type { useAssessmentWorkspaceData } from './use-assessment-workspace-data';

const ALL = '__all__';
export const assessmentWorkspaceQueues = [
  { value: 'all', label: 'All', color: 'default' },
  { value: 'pending', label: 'Pending', color: 'warning' },
  { value: 'ongoing', label: 'Ongoing', color: 'info' },
  { value: 'complete', label: 'Complete', color: 'success' },
] as const;

export function AssessmentWorkspaceControls({
  data,
}: {
  data: ReturnType<typeof useAssessmentWorkspaceData>;
}) {
  const {
    state,
    academic,
    sessions,
    sessionChoices,
    selectedSession,
    updateWorkbench,
    invalidScope,
    invalidSession,
    setScope,
  } = data;
  return (
    <>
      <AdmissionAcademicFilters
        boardId={academic.boardId}
        mediumId={academic.mediumId}
        standardId={academic.standardId}
        onChange={academic.update}
        additionalFilters={
          <CustomSelect
            fullWidth
            label="Slot"
            isSearch
            value={state.sessionId || ALL}
            isLoading={sessions.isLoading}
            options={[
              { value: ALL, label: 'All slots' },
              ...sessionChoices.map((session) => ({
                value: session.id,
                label: [
                  session.name,
                  formatAssessmentSchedule(session.startsAt)?.date,
                  session.location,
                  session.isCancelled ? 'Cancelled' : '',
                ]
                  .filter(Boolean)
                  .join(' · '),
              })),
            ]}
            onChange={(value) =>
              updateWorkbench({
                assessmentSession: value === ALL ? undefined : String(value),
                assessmentPage: 0,
              })
            }
          />
        }
      />
      {sessions.isError && <AdmissionQueryError onRetry={sessions.refetch} />}
      {invalidScope && (
        <StudentFeedback
          notificationKey="STU-0286"
          presentation="persistent"
          severity="warning"
          action={
            <Button size="small" onClick={() => setScope('')}>
              Clear filter
            </Button>
          }
        >
          This assessment is unavailable in the selected academic context.
        </StudentFeedback>
      )}
      {invalidSession && (
        <StudentFeedback
          notificationKey="STU-0287"
          presentation="persistent"
          severity="warning"
          action={
            <Button
              size="small"
              onClick={() => updateWorkbench({ assessmentSession: undefined, assessmentPage: 0 })}
            >
              Clear slot
            </Button>
          }
        >
          This slot is unavailable in the selected academic context.
          {selectedSession.isError && <Button onClick={selectedSession.refetch}>Retry</Button>}
        </StudentFeedback>
      )}
      {selectedSession.currentData?.roomReservationStatus === 2 && (
        <StudentFeedback notificationKey="STU-0288" presentation="persistent" severity="info">
          Room approval is pending. Bookings are held until approval.
        </StudentFeedback>
      )}
    </>
  );
}

export function AssessmentStatusFilter({
  data: { state, statusCounts, updateWorkbench },
}: {
  data: Pick<
    ReturnType<typeof useAssessmentWorkspaceData>,
    'state' | 'statusCounts' | 'updateWorkbench'
  >;
}) {
  return (
    <Tabs
      variant="scrollable"
      value={state.status}
      aria-label="Assessment Status Filter"
      onChange={(_, value: (typeof assessmentWorkspaceQueues)[number]['value']) =>
        updateWorkbench({
          assessmentStatus: value === 'all' ? undefined : value,
          assessmentQueue: undefined,
          assessmentPage: 0,
        })
      }
      sx={{
        '& .MuiTabs-flexContainer': { gap: 2 },
        flex: { xs: '1 1 100%', md: '1 1 0%' },
        minWidth: 0,
        px: 1,
      }}
    >
      {assessmentWorkspaceQueues.map((tab) => (
        <Tab
          key={tab.value}
          value={tab.value}
          sx={{ fontSize: '12px' }}
          label={
            <Box display="flex" justifyContent="center" gap={1} alignItems="center">
              {tab.label}
              <Label
                color={tab.color}
                aria-hidden={statusCounts?.[tab.value] === undefined || undefined}
              >
                {statusCounts?.[tab.value] ?? '—'}
              </Label>
            </Box>
          }
        />
      ))}
    </Tabs>
  );
}

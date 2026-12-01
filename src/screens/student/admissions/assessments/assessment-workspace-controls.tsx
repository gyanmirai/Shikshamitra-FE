import { Label } from 'src/components/label';
import { Stack, Button } from '@mui/material';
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
  { value: 'complete', label: 'Complete', color: 'success' },
  { value: 'ongoing', label: 'Ongoing', color: 'info' },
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
    <Stack
      direction="row"
      role="group"
      aria-label="Assessment Status Filter"
      sx={{ flexWrap: 'wrap', gap: 2, maxWidth: '100%', minWidth: 0, py: 0.5 }}
    >
      {assessmentWorkspaceQueues.map((tab) => (
        <Button
          key={tab.value}
          size="small"
          variant="text"
          aria-pressed={state.status === tab.value}
          sx={{
            minHeight: 44,
            borderRadius: 0,
            flexShrink: 0,
            whiteSpace: 'nowrap',
            px: 1.5,
            color: state.status === tab.value ? 'text.primary' : 'text.secondary',
            borderBottom: 2,
            borderColor: state.status === tab.value ? 'text.primary' : 'transparent',
          }}
          onClick={() =>
            updateWorkbench({
              assessmentStatus: tab.value === 'all' ? undefined : tab.value,
              assessmentQueue: undefined,
              assessmentPage: 0,
            })
          }
        >
          {tab.label}
          <Label
            color={tab.color}
            aria-hidden={statusCounts?.[tab.value] === undefined || undefined}
            sx={{ ml: 1, minWidth: 28, fontVariantNumeric: 'tabular-nums' }}
          >
            {statusCounts?.[tab.value] ?? '—'}
          </Label>
        </Button>
      ))}
    </Stack>
  );
}

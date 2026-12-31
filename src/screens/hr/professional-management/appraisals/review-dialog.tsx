import type { RootState } from 'src/redux/store';
import type { Year, Staff, Detail, ImprovementPlan } from 'src/redux/hr/appraisals-api';

import dayjs from 'dayjs';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useSelector } from 'react-redux';
import { hasGrantedPermission } from 'src/utils/permissions';
import { hrAppraisalPermissions } from 'src/constants/hr-menus';
import { FormSectionCard } from 'src/components/form-section-card';
import { useAppraisalDetailQuery, useChangeAppraisalMutation } from 'src/redux/hr/appraisals-api';
import {
  Alert,
  Button,
  MenuItem,
  Checkbox,
  TextField,
  Typography,
  LinearProgress,
  FormControlLabel,
} from '@mui/material';

import { statusLabel } from './fields';
import { PrintAppraisal } from './print-appraisal';
import { StaffPicker, ActionDialog } from './dialog';
import { PlanFields, ReviewProgress } from './review-progress';
import { PilotFacts, PilotQueryError, freshPilotQuery } from '../pilot/teacher-pilot-ui';

type Props = { owner: string; year: Year; close: () => void };
const CycleDialog = dynamic(() => import('./cycle-dialog'), {
  loading: () => <LinearProgress aria-label="Loading assignments" />,
});
const labels = {
  approve: 'Approve level',
  contribute: 'Submit feedback',
  'follow-up': 'Record follow-up',
  reflect: 'Submit reflection',
  review: 'Submit review',
  publish: 'Publish',
  respond: 'Acknowledge',
  resolve: 'Resolve',
  reassign: 'Reassign reviewer',
};

function Review({
  owner,
  year,
  close,
  record,
  addStaff,
}: Props & { record: Detail; addStaff?: () => void }) {
  const grants = useSelector((s: RootState) => s.auth.permissions);
  const has = (key: keyof typeof hrAppraisalPermissions) =>
    hasGrantedPermission(grants, hrAppraisalPermissions[key]);
  const [change] = useChangeAppraisalMutation();
  const [note, setNote] = useState('');
  const [plan, setPlan] = useState('');
  const [improvement, setImprovement] = useState<ImprovementPlan>();
  const [suggestions, setSuggestions] = useState('');
  const [completed, setCompleted] = useState(false);
  const [nextDate, setNextDate] = useState('');
  const tomorrow = dayjs(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
  )
    .add(1, 'day')
    .format('YYYY-MM-DD');
  const [dispute, setDispute] = useState(false);
  const [correct, setCorrect] = useState(false);
  const [reviewer, setReviewer] = useState<Staff | null>(null);
  const [ratings, setRatings] = useState(
    () => record.ratings ?? record.criteria.map(() => ({ score: 0, evidence: '' }))
  );
  const getAction = () => {
    if (record.isHistorical) return undefined;
    if (record.canContribute && has('review')) return 'contribute';
    if (record.canApprove && has('manage')) return 'approve';
    if (record.canFollowUp && (has('manage') || has('review'))) return 'follow-up';
    if (record.canReflect && has('self')) return 'reflect';
    if (record.canReview && has('review')) return 'review';
    if (record.canRespond && has('self')) return 'respond';
    if (record.canPublish && has('manage')) return 'publish';
    if (record.canResolve && has('resolve')) return 'resolve';
    if (record.canReassign && has('manage')) return 'reassign';
    return undefined;
  };
  const action = getAction();
  const rating = action === 'review' || (action === 'resolve' && correct);
  const noteLabel =
    action && action !== 'publish'
      ? {
          contribute: 'Strengths',
          approve: 'Approval note',
          'follow-up': 'Progress note',
          reflect: 'Reflection',
          review: 'Feedback',
          respond: 'Response',
          resolve: 'Resolution',
          reassign: 'Reason',
        }[action]
      : '';
  const needsNote = action && action !== 'publish' && (action !== 'respond' || dispute);
  const validate = () => {
    if (action === 'contribute' && !suggestions.trim()) return 'Enter suggestions for development.';
    if (
      action === 'follow-up' &&
      !completed &&
      (!nextDate || nextDate < tomorrow || nextDate.length !== 10)
    )
      return 'Choose a future check-in date (India time).';
    if (
      improvement &&
      (!improvement.objective.trim() ||
        !improvement.successMeasure.trim() ||
        !improvement.support.trim() ||
        improvement.dueDate.length !== 10 ||
        improvement.dueDate < record.startsOn)
    )
      return 'Complete all improvement plan fields and choose a target date on or after the cycle start.';
    if (
      action === 'reassign' &&
      (!reviewer || [record.employeeId, record.reviewerId].includes(reviewer.id))
    )
      return 'Choose a new reviewer who is not the staff member.';
    if (rating && ratings.some((item) => !item.score || !item.evidence.trim()))
      return 'Rate every criterion and give evidence for each score.';
    if (needsNote && !note.trim()) return `Enter ${noteLabel.toLowerCase()}.`;
    if (action === 'review' && !plan.trim()) return 'Enter a development plan.';
    return undefined;
  };
  const validation = validate();
  const submit = async () => {
    const base = { owner, id: record.id, expectedRevision: record.revision };
    switch (action) {
      case 'contribute':
        return change({ ...base, action, body: { strengths: note, suggestions } }).unwrap();
      case 'approve':
        return change({ ...base, action, body: { note } }).unwrap();
      case 'follow-up':
        return change({
          ...base,
          action,
          body: { note, completed, nextDate: completed ? undefined : nextDate },
        }).unwrap();
      case 'reflect':
        return change({ ...base, action, body: { reflection: note } }).unwrap();
      case 'review':
        return change({
          ...base,
          action,
          body: { ratings, feedback: note, developmentPlan: plan, improvementPlan: improvement },
        }).unwrap();
      case 'publish':
        return change({ ...base, action, body: {} }).unwrap();
      case 'respond':
        return change({ ...base, action, body: { response: note, dispute } }).unwrap();
      case 'resolve':
        return change({
          ...base,
          action,
          body: { resolution: note, ratings: correct ? ratings : undefined },
        }).unwrap();
      case 'reassign': {
        if (!reviewer) throw new Error('Select a reviewer.');
        return change({
          ...base,
          action,
          body: { reviewerId: reviewer.id, reason: note },
        }).unwrap();
      }
      default:
        throw new Error('No action available.');
    }
  };
  const update = (i: number, patch: Partial<(typeof ratings)[number]>) =>
    setRatings(ratings.map((item, index) => (index === i ? { ...item, ...patch } : item)));
  const dirty = !!(
    suggestions ||
    improvement ||
    nextDate ||
    completed ||
    note ||
    plan ||
    reviewer ||
    dispute ||
    correct ||
    (action === 'review' && ratings.some((item) => item.score || item.evidence))
  );
  return (
    <ActionDialog
      title={record.employeeName}
      info="Only information available for your role and the current review stage appears here."
      dirty={dirty}
      close={close}
      submit={submit}
      action={action && (dispute ? 'Dispute' : labels[action])}
      validation={validation}
      confirmation={
        action === 'publish'
          ? 'The staff member will see the ratings, evidence, feedback and development plan.'
          : action === 'contribute'
            ? 'Submit your feedback to the review team? You cannot edit it after submission.'
            : action === 'follow-up' && completed
              ? 'Close this improvement plan and record the final note?'
              : action === 'review' && record.invitedCount > (record.contributions?.length ?? 0)
                ? 'Submitting closes outstanding feedback invitations. Continue?'
                : `Confirm this decision for ${record.employeeName} in ${record.cycleName}. This action is recorded in the review history.`
      }
    >
      <FormSectionCard
        title={record.cycleName}
        descriptionTooltip="The review period and assessment criteria were fixed at launch."
      >
        {record.isHistorical && (
          <Alert severity="info">
            This staff member has left the school. This review is read-only.
          </Alert>
        )}
        {addStaff && (
          <Button
            size="small"
            variant="outlined"
            sx={{ alignSelf: 'flex-start' }}
            disabled={dirty}
            onClick={addStaff}
          >
            Add staff to cycle
          </Button>
        )}
        <PilotFacts
          items={[
            { label: 'Status', value: statusLabel(record.status) },
            { label: 'Reviewer', value: record.reviewerName },
            {
              label: 'Period',
              value: `${dayjs(record.startsOn).format('DD MMM YYYY')} to ${dayjs(record.endsOn).format('DD MMM YYYY')}`,
            },
            { label: 'Reflection', value: record.reflection },
            {
              label: 'Weighted score',
              value: record.weightedScore == null ? undefined : `${record.weightedScore} / 5`,
            },
            { label: 'Feedback', value: record.feedback },
            { label: 'Development plan', value: record.developmentPlan },
            { label: 'Response', value: record.response },
            { label: 'Resolution', value: record.resolution },
          ]}
        />
      </FormSectionCard>
      {!record.isContributorOnly && (
        <>
          {record.ratings?.length &&
          ['Published', 'Acknowledged', 'Disputed', 'Resolved'].includes(record.status) ? (
            <PrintAppraisal review={record} />
          ) : null}
          <ReviewProgress record={record} />
        </>
      )}
      {action === 'resolve' && (
        <FormControlLabel
          label="Correct ratings"
          control={<Checkbox checked={correct} onChange={(_, checked) => setCorrect(checked)} />}
        />
      )}
      {record.criteria.map((item, i) => {
        const score = record.ratings?.[i];
        const original = record.originalRatings?.[i];
        return (
          <FormSectionCard
            key={item.name}
            title={`${item.name} · ${item.weight}%`}
            descriptionTooltip="The weight determines this criterion’s contribution to the overall score."
          >
            <PilotFacts
              items={[
                { label: 'Guidance', value: item.guidance },
                {
                  label: 'Original rating',
                  value: original && `${original.score} / 5 · ${original.evidence}`,
                },
                { label: 'Rating', value: score && `${score.score} / 5 · ${score.evidence}` },
              ]}
            />
            {rating && (
              <>
                <TextField
                  select
                  size="small"
                  required
                  label="Score"
                  value={ratings[i].score || ''}
                  onChange={(e) => update(i, { score: Number(e.target.value) })}
                >
                  {[1, 2, 3, 4, 5].map((value) => (
                    <MenuItem key={value} value={value}>
                      {value} / 5
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  size="small"
                  label="Evidence"
                  multiline
                  required
                  minRows={2}
                  value={ratings[i].evidence}
                  slotProps={{ htmlInput: { maxLength: 1000 } }}
                  onChange={(e) => update(i, { evidence: e.target.value })}
                />
              </>
            )}
          </FormSectionCard>
        );
      })}
      {action && action !== 'publish' && (
        <FormSectionCard
          title={dispute ? 'Dispute Appraisal' : labels[action]}
          descriptionTooltip="Use factual examples without identifying students or copying private coaching notes."
        >
          {action === 'contribute' && (
            <Typography variant="body2">
              Your comments go to the review team. Avoid names and identifying details.
            </Typography>
          )}
          {action === 'respond' && (
            <FormControlLabel
              label="Dispute this appraisal"
              control={
                <Checkbox checked={dispute} onChange={(_, checked) => setDispute(checked)} />
              }
            />
          )}
          {action === 'reassign' && (
            <StaffPicker
              owner={owner}
              academicYearId={year.id}
              label="New reviewer"
              value={reviewer}
              onChange={setReviewer}
            />
          )}
          <TextField
            size="small"
            label={noteLabel}
            multiline
            minRows={3}
            required={!!needsNote}
            value={note}
            slotProps={{ htmlInput: { maxLength: 2000 } }}
            onChange={(e) => setNote(e.target.value)}
          />
          {action === 'contribute' && (
            <TextField
              size="small"
              required
              label="Suggestions"
              multiline
              minRows={3}
              value={suggestions}
              slotProps={{ htmlInput: { maxLength: 2000 } }}
              onChange={(e) => setSuggestions(e.target.value)}
            />
          )}
          {action === 'follow-up' && (
            <>
              <FormControlLabel
                label="Mark improvement plan complete"
                control={
                  <Checkbox checked={completed} onChange={(_, checked) => setCompleted(checked)} />
                }
              />
              {!completed && (
                <TextField
                  size="small"
                  label="Next check-in"
                  required
                  type="date"
                  value={nextDate}
                  slotProps={{
                    inputLabel: { shrink: true },
                    htmlInput: { min: tomorrow, max: '9999-12-31' },
                  }}
                  onChange={(e) => setNextDate(e.target.value)}
                />
              )}
            </>
          )}
          {action === 'review' && (
            <TextField
              size="small"
              label="Development plan"
              required
              multiline
              minRows={3}
              value={plan}
              slotProps={{ htmlInput: { maxLength: 2000 } }}
              onChange={(e) => setPlan(e.target.value)}
            />
          )}
          {action === 'review' && (
            <PlanFields value={improvement} startsOn={record.startsOn} onChange={setImprovement} />
          )}
        </FormSectionCard>
      )}
      {!record.isContributorOnly && (
        <FormSectionCard
          title="Review History"
          descriptionTooltip="Timestamps use your local time zone."
        >
          <PilotFacts
            items={record.history.map((event, i) => ({
              label: `${i + 1}. ${statusLabel(event.action)}`,
              value: dayjs(event.at).format('DD MMM YYYY, h:mm A'),
            }))}
          />
        </FormSectionCard>
      )}
    </ActionDialog>
  );
}

export default function ReviewDialog({ id, ...props }: Props & { id: string }) {
  const query = useAppraisalDetailQuery({ id, owner: props.owner }, freshPilotQuery);
  const [cycleId, setCycleId] = useState<string>();
  const manage = useSelector((s: RootState) =>
    hasGrantedPermission(s.auth.permissions, hrAppraisalPermissions.manage)
  );
  const record = query.currentData;
  if (record && !query.isError) {
    const canAdd = manage && record.canAddAssignments;
    // The assignment draft belongs to the cycle, independent of this review's revision.
    if (canAdd && cycleId && cycleId === record.cycleId)
      return <CycleDialog key={cycleId} {...props} cycle={record} />;
    return (
      <Review
        key={record.revision}
        {...props}
        record={record}
        addStaff={canAdd ? () => setCycleId(record.cycleId) : undefined}
      />
    );
  }
  return (
    <ActionDialog
      close={props.close}
      title="Staff Appraisal"
      info="Review details depend on current access."
      submit={async () => undefined}
      dirty={false}
    >
      {query.isError ? (
        <PilotQueryError error={query.error} retry={query.refetch} />
      ) : (
        <LinearProgress aria-label="Loading review" />
      )}
    </ActionDialog>
  );
}

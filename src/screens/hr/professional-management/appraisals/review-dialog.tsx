import type { RootState } from 'src/redux/store';
import type { Year, Staff, Detail } from 'src/redux/hr/appraisals-api';

import dayjs from 'dayjs';
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { hasGrantedPermission } from 'src/utils/permissions';
import { hrAppraisalPermissions } from 'src/constants/hr-menus';
import { FormSectionCard } from 'src/components/form-section-card';
import { MenuItem, Checkbox, TextField, LinearProgress, FormControlLabel } from '@mui/material';
import { useAppraisalDetailQuery, useChangeAppraisalMutation } from 'src/redux/hr/appraisals-api';

import { statusLabel } from './fields';
import { StaffPicker, ActionDialog } from './dialog';
import { PilotFacts, PilotQueryError, freshPilotQuery } from '../pilot/teacher-pilot-ui';

type Props = { owner: string; year: Year; close: () => void };
const labels = {
  reflect: 'Submit reflection',
  review: 'Submit review',
  publish: 'Publish',
  respond: 'Acknowledge',
  resolve: 'Resolve',
  reassign: 'Reassign reviewer',
};

function Review({ owner, year, close, record }: Props & { record: Detail }) {
  const grants = useSelector((s: RootState) => s.auth.permissions);
  const has = (key: keyof typeof hrAppraisalPermissions) =>
    hasGrantedPermission(grants, hrAppraisalPermissions[key]);
  const [change] = useChangeAppraisalMutation();
  const [note, setNote] = useState('');
  const [plan, setPlan] = useState('');
  const [dispute, setDispute] = useState(false);
  const [correct, setCorrect] = useState(false);
  const [reviewer, setReviewer] = useState<Staff | null>(null);
  const [ratings, setRatings] = useState(
    () => record.ratings ?? record.criteria.map(() => ({ score: 0, evidence: '' }))
  );
  const action =
    record.canReflect && has('self')
      ? 'reflect'
      : record.canReview && has('review')
        ? 'review'
        : record.canRespond && has('self')
          ? 'respond'
          : record.canPublish && has('manage')
            ? 'publish'
            : record.canResolve && has('resolve')
              ? 'resolve'
              : record.canReassign && has('manage')
                ? 'reassign'
                : undefined;
  const rating = action === 'review' || (action === 'resolve' && correct);
  const noteLabel =
    action === 'reflect'
      ? 'Reflection'
      : action === 'review'
        ? 'Feedback'
        : action === 'respond'
          ? 'Response'
          : action === 'resolve'
            ? 'Resolution'
            : 'Reason';
  const needsNote = action && action !== 'publish' && (action !== 'respond' || dispute);
  const validation =
    action === 'reassign' &&
    (!reviewer || [record.employeeId, record.reviewerId].includes(reviewer.id))
      ? 'Choose a new reviewer who is not the staff member.'
      : rating && ratings.some((item) => !item.score || !item.evidence.trim())
        ? 'Rate every criterion and give evidence for each score.'
        : needsNote && !note.trim()
          ? `Enter a ${noteLabel.toLowerCase()}.`
          : action === 'review' && !plan.trim()
            ? 'Enter a development plan.'
            : undefined;
  const submit = async () => {
    const base = { owner, id: record.id, expectedRevision: record.revision };
    switch (action) {
      case 'reflect':
        return change({ ...base, action, body: { reflection: note } }).unwrap();
      case 'review':
        return change({
          ...base,
          action,
          body: { ratings, feedback: note, developmentPlan: plan },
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
  return (
    <ActionDialog
      title={record.employeeName}
      info="Only information available for your role and the current review stage appears here."
      dirty={
        !!(
          note ||
          plan ||
          reviewer ||
          dispute ||
          correct ||
          (action === 'review' && ratings.some((item) => item.score || item.evidence))
        )
      }
      close={close}
      submit={submit}
      action={action && (dispute ? 'Dispute' : labels[action])}
      validation={validation}
      confirmation={
        action === 'publish'
          ? 'The staff member will see the ratings, evidence, feedback and development plan.'
          : `Confirm this decision for ${record.employeeName} in ${record.cycleName}. This action is recorded in the review history.`
      }
    >
      <FormSectionCard
        title={record.cycleName}
        descriptionTooltip="The review period and assessment criteria were fixed at launch."
      >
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
        </FormSectionCard>
      )}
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
    </ActionDialog>
  );
}

export default function ReviewDialog({ id, ...props }: Props & { id: string }) {
  const query = useAppraisalDetailQuery({ id, owner: props.owner }, freshPilotQuery);
  if (query.currentData && !query.isError)
    return <Review key={query.currentData.revision} {...props} record={query.currentData} />;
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

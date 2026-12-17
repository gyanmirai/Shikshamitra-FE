import type { Detail, ImprovementPlan } from 'src/redux/hr/appraisals-api';

import dayjs from 'dayjs';
import { FormSectionCard } from 'src/components/form-section-card';
import { Checkbox, TextField, Typography, FormControlLabel } from '@mui/material';

import { relationships } from './fields';
import { PilotFacts } from '../pilot/teacher-pilot-ui';

const fields = {
  objective: 'Objective',
  successMeasure: 'Success measure',
  support: 'School support',
};
const keys = Object.keys(fields) as (keyof typeof fields)[];
const date = (value: string) => dayjs(value).format('DD MMM YYYY');
export function PlanFields({
  value,
  onChange,
  startsOn,
}: {
  value?: ImprovementPlan;
  onChange: (plan?: ImprovementPlan) => void;
  startsOn: string;
}) {
  return (
    <>
      <FormControlLabel
        label="Track an improvement plan"
        control={
          <Checkbox
            checked={!!value}
            onChange={(_, checked) =>
              onChange(
                checked
                  ? { objective: '', successMeasure: '', support: '', dueDate: '' }
                  : undefined
              )
            }
          />
        }
      />
      {value && (
        <>
          {keys.map((key) => (
            <TextField
              key={key}
              required
              label={fields[key]}
              size="small"
              multiline
              minRows={2}
              value={value[key]}
              slotProps={{ htmlInput: { maxLength: 2000 } }}
              onChange={(e) => onChange({ ...value, [key]: e.target.value })}
            />
          ))}
          <TextField
            label="Target date"
            required
            type="date"
            size="small"
            value={value.dueDate}
            slotProps={{
              inputLabel: { shrink: true },
              htmlInput: { min: startsOn, max: '9999-12-31' },
            }}
            onChange={(e) => onChange({ ...value, dueDate: e.target.value })}
          />
        </>
      )}
    </>
  );
}
export function ReviewProgress({ record }: { record: Detail }) {
  const plan = record.improvementPlan;
  return (
    <>
      {!!record.invitedCount && (
        <FormSectionCard
          title="360° Feedback"
          descriptionTooltip="Feedback informs the assessment without changing the weighted score."
        >
          <Typography variant="body2">
            {record.contributions.length} of {record.invitedCount} responses
            {record.canReview && record.contributions.length < record.invitedCount
              ? '. Submitting the review closes the remaining invitations.'
              : ''}
          </Typography>
          {record.contributions.map((item, i) => (
            <PilotFacts
              key={i}
              items={[
                { label: `Contributor ${i + 1}`, value: relationships[item.relationship] },
                { label: 'Strengths', value: item.strengths },
                { label: 'Suggestions', value: item.suggestions },
              ]}
            />
          ))}
        </FormSectionCard>
      )}
      {record.approvalLevels > 1 && (
        <FormSectionCard
          title="Approval Progress"
          descriptionTooltip="Each level requires a different manager. Publication is the final level."
        >
          <Typography variant="body2">
            {record.approvalsCompleted} of {record.approvalLevels} levels completed
          </Typography>
          <PilotFacts
            items={record.approvals.map((item, i) => ({
              label: `Level ${i + 1} · ${date(item.at)}`,
              value: item.note,
            }))}
          />
        </FormSectionCard>
      )}
      {plan && (
        <FormSectionCard
          title="Improvement Plan"
          descriptionTooltip="The review team records follow-ups after publication."
        >
          <PilotFacts
            items={[
              ...keys.map((key) => ({ label: fields[key], value: plan[key] })),
              { label: 'Target date', value: date(plan.dueDate) },
            ]}
          />
          {record.followUps.map((item, i) => (
            <PilotFacts
              key={i}
              items={[
                { label: `Follow-up ${i + 1} · ${date(item.at)}`, value: item.note },
                {
                  label: item.completed ? 'Plan status' : 'Next check-in',
                  value: item.completed ? 'Completed' : item.nextDate && date(item.nextDate),
                },
              ]}
            />
          ))}
        </FormSectionCard>
      )}
    </>
  );
}

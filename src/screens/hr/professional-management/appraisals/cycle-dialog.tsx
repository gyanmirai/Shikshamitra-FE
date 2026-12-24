import type { Year, Staff, Review, Criterion } from 'src/redux/hr/appraisals-api';

import * as Yup from 'yup';
import { useState } from 'react';
import { useFormik } from 'formik';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import { Stack, Button, Divider, MenuItem, TextField, Typography } from '@mui/material';
import {
  useLaunchAppraisalsMutation,
  useAddAppraisalAssignmentsMutation,
} from 'src/redux/hr/appraisals-api';

import { rubrics } from './rubrics';
import { SchoolRubrics } from './school-rubrics';
import { cycleError, assignmentError } from './fields';
import { staffLabel, StaffPicker, ActionDialog } from './dialog';
import { assignments, Contributors, BulkAssignments } from './assignments';

import type { Pair } from './assignments';

const empty = { name: '', weight: 100, guidance: '' };
const nameRule = Yup.string().trim().required().max(160);

export default function CycleDialog({
  owner,
  year,
  cycle,
  close,
}: {
  owner: string;
  year: Year;
  cycle?: Pick<Review, 'cycleId' | 'cycleName'>;
  close: () => void;
}) {
  const [bulk, setBulk] = useState(false);
  const [launch] = useLaunchAppraisalsMutation();
  const [addStaff] = useAddAppraisalAssignmentsMutation();
  const [employee, setEmployee] = useState<Staff | null>(null);
  const [reviewer, setReviewer] = useState<Staff | null>(null);
  const form = useFormik({
    initialValues: {
      name: '',
      approvalLevels: 1,
      startsOn: year.startsOn,
      endsOn: year.endsOn,
      criteria: [] as Criterion[],
      pairs: [] as Pair[],
    },
    onSubmit: ({ pairs, ...values }) => {
      const batch = assignments(pairs);
      if (cycle) return addStaff({ owner, cycleId: cycle.cycleId, assignments: batch }).unwrap();
      return launch({
        owner,
        body: {
          ...values,
          academicYearId: year.id,
          assignments: batch,
        },
      }).unwrap();
    },
  });
  const { criteria, pairs, startsOn, endsOn, name } = form.values;
  const duplicate = employee && pairs.some((pair) => pair.employee.id === employee.id);
  const self = employee && reviewer && employee.userId === reviewer.userId;
  const update = (index: number, patch: Partial<Criterion>) =>
    form.setFieldValue(
      'criteria',
      criteria.map((item, i) => (i === index ? { ...item, ...patch } : item))
    );
  const validate = () => {
    if (!cycle) {
      if (!nameRule.isValidSync(name)) return 'Enter a cycle name.';
      if (
        !startsOn ||
        !endsOn ||
        startsOn < year.startsOn ||
        endsOn > year.endsOn ||
        startsOn > endsOn
      )
        return 'Choose dates in order within the academic year.';
    }
    if (duplicate) return 'This staff member is already assigned.';
    if (self) return 'Choose a different reviewer.';
    if (employee) return 'Add or clear the pending staff assignment.';
    const batch = assignments(pairs);
    return cycle ? assignmentError(batch) : cycleError({ criteria, assignments: batch });
  };

  return (
    <ActionDialog
      cycleAction={cycle ? 'append' : 'launch'}
      title={cycle ? 'Add Staff to Cycle' : 'New Appraisal Cycle'}
      info="Create one review for each assigned staff member."
      close={close}
      dirty={form.dirty || !!employee || !!reviewer}
      action={cycle ? 'Add staff' : 'Launch cycle'}
      submit={form.submitForm}
      validation={validate()}
      confirmation={
        cycle
          ? `Add ${pairs.length} staff to ${cycle.cycleName}? Existing reviews will stay unchanged.`
          : `Launch ${name} for ${pairs.length} staff? The dates, criteria and weights will be fixed.`
      }
    >
      {cycle ? (
        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
          {cycle.cycleName} · {year.name}. New reviews use the same dates, criteria and approval
          levels.
        </Typography>
      ) : (
        <>
          <FormSectionCard
            title={year.name}
            descriptionTooltip="Use the period covered by these reviews."
          >
            <ShakingTextField error={form.touched.name && !nameRule.isValidSync(name)}>
              <TextField
                label="Cycle name"
                required
                fullWidth
                size="small"
                {...form.getFieldProps('name')}
                slotProps={{ htmlInput: { maxLength: 160 } }}
              />
            </ShakingTextField>
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={2}>
              {(['startsOn', 'endsOn'] as const).map((field) => (
                <TextField
                  key={field}
                  fullWidth
                  size="small"
                  type="date"
                  label={field === 'startsOn' ? 'Start date' : 'End date'}
                  required
                  {...form.getFieldProps(field)}
                  slotProps={{
                    inputLabel: { shrink: true },
                    htmlInput: { min: year.startsOn, max: year.endsOn },
                  }}
                />
              ))}
            </Stack>
            <TextField
              size="small"
              select
              label="Approval levels"
              {...form.getFieldProps('approvalLevels')}
              helperText="Each level needs a different manager outside the review pair. The final manager publishes the review."
            >
              {[1, 2, 3, 4].map((n) => (
                <MenuItem key={n} value={n}>
                  {n === 1 ? 'Publish directly' : `${n} levels including publication`}
                </MenuItem>
              ))}
            </TextField>
          </FormSectionCard>
          <FormSectionCard
            title="Assessment Criteria"
            descriptionTooltip="Use an editable example or add school-defined criteria. The examples are not board requirements."
          >
            <SchoolRubrics
              owner={owner}
              criteria={criteria}
              apply={(items) => form.setFieldValue('criteria', items)}
            />
            {!criteria.length && (
              <TextField
                select
                size="small"
                label="Starter rubric"
                value=""
                helperText="Editable examples only. Adapt them to your school’s policy."
                onChange={(e) =>
                  form.setFieldValue('criteria', rubrics[Number(e.target.value)].criteria)
                }
              >
                {rubrics.map((item, i) => (
                  <MenuItem key={item.name} value={i}>
                    {item.name}
                  </MenuItem>
                ))}
              </TextField>
            )}
            {criteria.map((item, i) => (
              <Stack key={i} spacing={1.5}>
                <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5}>
                  <TextField
                    size="small"
                    required
                    fullWidth
                    label={`Criterion ${i + 1}`}
                    value={item.name}
                    slotProps={{ htmlInput: { maxLength: 160 } }}
                    onChange={(e) => update(i, { name: e.target.value })}
                  />
                  <NumericFormatCustom
                    size="small"
                    label="Weight (%)"
                    required
                    value={item.weight || ''}
                    prefix=""
                    suffix="%"
                    decimalScale={0}
                    sx={{ minWidth: 140 }}
                    isAllowed={({ floatValue }) => floatValue === undefined || floatValue <= 100}
                    onValueChange={({ floatValue }, source) => {
                      if (source.source === 'event') update(i, { weight: floatValue ?? 0 });
                    }}
                  />
                  <Button
                    size="small"
                    color="error"
                    aria-label={`Remove criterion ${i + 1}`}
                    onClick={() =>
                      form.setFieldValue(
                        'criteria',
                        criteria.filter((_, k) => k !== i)
                      )
                    }
                  >
                    Remove
                  </Button>
                </Stack>
                <TextField
                  label="Evidence guidance"
                  size="small"
                  multiline
                  value={item.guidance}
                  slotProps={{ htmlInput: { maxLength: 500 } }}
                  onChange={(e) => update(i, { guidance: e.target.value })}
                />
                <Divider />
              </Stack>
            ))}
            <Stack direction="row" alignItems="center" justifyContent="space-between">
              <Button
                size="small"
                disabled={criteria.length >= 20}
                onClick={() =>
                  form.setFieldValue('criteria', [
                    ...criteria,
                    { ...empty, weight: criteria.length ? 0 : 100 },
                  ])
                }
              >
                Add criterion
              </Button>
              <Typography variant="subtitle2" aria-live="polite">
                Total weight {criteria.reduce((sum, c) => sum + c.weight, 0)}%
              </Typography>
            </Stack>
          </FormSectionCard>
        </>
      )}
      <FormSectionCard
        title={`Staff Assignments (${pairs.length}/100)`}
        descriptionTooltip="Staff need Self access. Reviewers need Review access and scope for the staff member. A separate manager publishes the review."
      >
        <Typography variant="body2">
          Add up to 100 staff per batch. Open a review in this cycle to add another batch.
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={2}>
          {!bulk && (
            <StaffPicker
              owner={owner}
              academicYearId={year.id}
              excludeCycleId={cycle?.cycleId}
              label="Staff member"
              value={employee}
              onChange={setEmployee}
            />
          )}
          <StaffPicker
            owner={owner}
            academicYearId={year.id}
            label="Reviewer"
            value={reviewer}
            onChange={setReviewer}
          />
        </Stack>
        <Button size="small" disabled={!!employee} onClick={() => setBulk(!bulk)}>
          {bulk ? 'Assign one at a time' : 'Assign in bulk'}
        </Button>
        {bulk ? (
          reviewer ? (
            <BulkAssignments
              owner={owner}
              academicYearId={year.id}
              excludeCycleId={cycle?.cycleId}
              reviewer={reviewer}
              pairs={pairs}
              update={(items) => form.setFieldValue('pairs', items)}
            />
          ) : (
            <Typography variant="body2">
              Choose a reviewer to start assigning staff in bulk.
            </Typography>
          )
        ) : (
          <Button
            size="small"
            variant="outlined"
            disabled={!employee || !reviewer || !!duplicate || !!self || pairs.length >= 100}
            onClick={() => {
              if (employee && reviewer) {
                form.setFieldValue('pairs', [...pairs, { employee, reviewer }]);
                setEmployee(null);
              }
            }}
          >
            Add assignment
          </Button>
        )}
        {pairs.map((pair) => (
          <Stack key={pair.employee.id} spacing={1}>
            <Divider />
            <Stack direction="row" alignItems="center" gap={1}>
              <Typography variant="body2" sx={{ flex: 1 }}>
                {staffLabel(pair.employee)} · Reviewed by {staffLabel(pair.reviewer)}
              </Typography>
              <Button
                color="error"
                size="small"
                aria-label={`Remove ${pair.employee.name}`}
                onClick={() =>
                  form.setFieldValue(
                    'pairs',
                    pairs.filter((item) => item !== pair)
                  )
                }
              >
                Remove
              </Button>
            </Stack>
            <Contributors
              owner={owner}
              academicYearId={year.id}
              pair={pair}
              update={(contributors) =>
                form.setFieldValue(
                  'pairs',
                  pairs.map((item) => (item === pair ? { ...pair, contributors } : item))
                )
              }
            />
          </Stack>
        ))}
      </FormSectionCard>
    </ActionDialog>
  );
}

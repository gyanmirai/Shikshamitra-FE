import type { Staff, Cycle, Relationship } from 'src/redux/hr/appraisals-api';

import { useState } from 'react';
import { useDebounceEffect } from 'src/hooks/use-debounce';
import { useAppraisalStaffQuery } from 'src/redux/hr/appraisals-api';
import {
  Alert,
  Stack,
  Button,
  MenuItem,
  TextField,
  Typography,
  LinearProgress,
} from '@mui/material';

import { relationships } from './fields';
import { staffLabel, StaffPicker } from './dialog';

type Contributor = { person: Staff; relationship: Relationship };
export type Pair = { employee: Staff; reviewer: Staff; contributors?: Contributor[] };
type Lookup = { owner: string; academicYearId: string };
export function assignments(pairs: Pair[]): Cycle['assignments'] {
  return pairs.map(({ employee, reviewer, contributors }) => ({
    employeeId: employee.id,
    reviewerId: reviewer.id,
    contributors: contributors?.map(({ person, relationship }) => ({
      employeeId: person.id,
      relationship,
    })),
  }));
}
export function eligibleStaff(staff: Staff[], reviewer: Staff, pairs: Pair[]) {
  const excluded = new Set([reviewer.userId, ...pairs.map((pair) => pair.employee.userId)]);
  return staff.filter((person) => {
    if (excluded.has(person.userId)) return false;
    excluded.add(person.userId);
    return true;
  });
}
export function BulkAssignments({
  owner,
  academicYearId,
  excludeCycleId,
  pairs,
  reviewer,
  update,
}: Lookup & {
  excludeCycleId?: string;
  pairs: Pair[];
  reviewer: Staff;
  update: (items: Pair[]) => void;
}) {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [skip, setSkip] = useState(0);
  useDebounceEffect(
    () => {
      setSearch(input.trim());
      setSkip(0);
    },
    300,
    [input]
  );
  const waiting = search !== input.trim();
  const query = useAppraisalStaffQuery(
    { owner, academicYearId, search, skipCount: skip, excludeCycleId },
    { skip: waiting }
  );
  const page = query.currentData;
  const eligible = eligibleStaff(page?.items ?? [], reviewer, pairs);
  const full = eligible.length + pairs.length > 100;
  return (
    <Stack spacing={1.5}>
      <TextField
        size="small"
        label="Find staff by name or code"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 160 } }}
        helperText={`Assign each eligible staff member on this page to ${staffLabel(reviewer)}. Assigned staff and the reviewer are excluded.`}
      />
      {waiting || query.isFetching ? (
        <LinearProgress aria-label="Loading staff" />
      ) : query.isError ? (
        <Alert
          severity="error"
          action={
            <Button size="small" onClick={() => query.refetch()}>
              Retry
            </Button>
          }
        >
          Could not load staff.
        </Alert>
      ) : (
        page && (
          <>
            <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
              {eligible.length
                ? eligible.map(staffLabel).join(' · ')
                : 'No eligible staff on this page.'}
            </Typography>
            {full && (
              <Alert severity="info">
                Narrow the search to fit the {100 - pairs.length} remaining places.
              </Alert>
            )}
            <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
              <Button size="small" disabled={!skip} onClick={() => setSkip(skip - 25)}>
                Previous
              </Button>
              <Typography variant="caption">
                Page {skip / 25 + 1} of {Math.max(1, Math.ceil(page.totalCount / 25))}
              </Typography>
              <Button
                size="small"
                disabled={page.totalCount <= skip + 25}
                onClick={() => setSkip(skip + 25)}
              >
                Next
              </Button>
              <Button
                size="small"
                variant="outlined"
                disabled={!eligible.length || full}
                onClick={() =>
                  update([...pairs, ...eligible.map((employee) => ({ employee, reviewer }))])
                }
              >
                Add {eligible.length} staff
              </Button>
            </Stack>
          </>
        )
      )}
    </Stack>
  );
}

export function Contributors({
  owner,
  academicYearId,
  pair,
  update,
}: Lookup & { pair: Pair; update: (items: Contributor[]) => void }) {
  const [open, setOpen] = useState(false);
  const [relationship, setRelationship] = useState<Relationship>('Peer');
  const list = pair.contributors ?? [];
  const [error, setError] = useState(false);
  const invite = (person: Staff | null) => {
    if (!person) return;
    const duplicate = [pair.employee, pair.reviewer, ...list.map((i) => i.person)].some(
      (item) => item.userId === person.userId
    );
    setError(duplicate);
    if (!duplicate && list.length < 8) update([...list, { person, relationship }]);
  };
  return (
    <Stack spacing={1}>
      <Button
        size="small"
        aria-expanded={open}
        aria-label={`Feedback contributors for ${pair.employee.name} (${list.length})`}
        onClick={() => setOpen(!open)}
      >
        360° feedback ({list.length}/8)
      </Button>
      {open && (
        <>
          <Typography variant="caption">
            Choose a relationship and select a colleague to invite. Contributors need review access.
            Feedback closes when the reviewer submits.
          </Typography>
          {list.length < 8 && (
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
              <TextField
                select
                size="small"
                label="Relationship"
                sx={{ minWidth: 160 }}
                value={relationship}
                onChange={(e) => setRelationship(e.target.value as Relationship)}
              >
                {Object.entries(relationships).map(([key, label]) => (
                  <MenuItem key={key} value={key}>
                    {label}
                  </MenuItem>
                ))}
              </TextField>
              <StaffPicker
                key={list.length}
                owner={owner}
                academicYearId={academicYearId}
                label="Add contributor"
                value={null}
                onChange={invite}
              />
            </Stack>
          )}
          {error && (
            <Alert severity="warning">
              Pick someone outside the review pair who has not been invited yet.
            </Alert>
          )}
          {list.map((item) => (
            <Stack key={item.person.id} direction="row" gap={1} alignItems="center">
              <Typography variant="body2" sx={{ flex: 1, overflowWrap: 'anywhere' }}>
                {staffLabel(item.person)} · {relationships[item.relationship]}
              </Typography>
              <Button
                size="small"
                color="error"
                aria-label={`Remove contributor ${item.person.name}`}
                onClick={() => {
                  setError(false);
                  update(list.filter((i) => i !== item));
                }}
              >
                Remove
              </Button>
            </Stack>
          ))}
        </>
      )}
    </Stack>
  );
}

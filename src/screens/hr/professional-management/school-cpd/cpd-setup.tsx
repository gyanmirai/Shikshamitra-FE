'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';
import type { CpdPeriod, CpdParticipant, CpdPopulationOutcome } from 'src/redux/hr/school-cpd-api';

import { useState } from 'react';
import { Alert, Stack, Button, TextField, Typography, LinearProgress } from '@mui/material';
import {
  useSaveSchoolCpdMutation, useGetSchoolCpdBoardsQuery,
  useFindSchoolCpdEmployeesQuery, useGetSchoolCpdParticipantsQuery,
} from 'src/redux/hr/school-cpd-api';

import { booleanOptions } from './cpd-fields';
import { PilotTable, firstPilotPage, PilotFormDialog, PilotQueryError } from '../pilot/teacher-pilot-ui';

const populationColumns: IColumn[] = [
  { id: 'name', label: 'Staff member', rowHeader: true },
  { id: 'code', label: 'Staff code' },
  { id: 'startsOn', label: 'Eligible from' },
  { id: 'endsOn', label: 'Eligible through' },
];
const dateFields = [
  { name: 'startsOn', label: 'Eligible from', type: 'date', required: true },
  { name: 'endsOn', label: 'Eligible through', type: 'date', required: true },
] as const;

export function CpdSetup({ owner, period }: { owner: string; period?: CpdPeriod }) {
  const [panel, setPanel] = useState<'period' | 'staff' | 'bulk' | 'dates'>();
  const [page, setPage] = useState(firstPilotPage);
  const [selected, setSelected] = useState<CpdParticipant>();
  const [bulkResult, setBulkResult] = useState<CpdPopulationOutcome[]>([]);
  const [search, setSearch] = useState('');
  const [save] = useSaveSchoolCpdMutation();
  const boards = useGetSchoolCpdBoardsQuery(owner, { skip: panel !== 'period' });
  const employees = useFindSchoolCpdEmployeesQuery(
    { owner, search: search.trim() }, { skip: panel !== 'staff' || search.trim().length < 2 }
  );
  const population = useGetSchoolCpdParticipantsQuery(
    { owner, periodId: period?.id ?? '' }, { skip: !period }
  );
  const close = () => {
    setPanel(undefined);
    setSearch('');
    setSelected(undefined);
  };
  const staff = population.currentData ?? [];

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
        <Button variant="outlined" onClick={() => setPanel('period')}>Add reporting period</Button>
        <Button variant="outlined" disabled={!period} onClick={() => setPanel('staff')}>Add eligible staff</Button>
        <Button variant="outlined" disabled={!period} onClick={() => setPanel('bulk')}>Add staff by code</Button>
      </Stack>
      {population.isError && <PilotQueryError error={population.error} retry={population.refetch} />}
      {population.isFetching && <LinearProgress aria-label="Loading eligible staff" />}
      {period && population.currentData && (
        <>
          <Typography color="text.secondary">{staff.length} eligible staff assignments in this period</Typography>
          <PilotTable id="school-cpd-population" columns={populationColumns}
            rows={staff.slice(page.skipCount, page.skipCount + page.maxResultCount)} total={staff.length}
            page={page} setPage={setPage} loading={population.isFetching && !population.currentData}
            empty="No staff are enrolled for this period."
            onRow={(row) => { setSelected(row); setPanel('dates'); }} />
        </>
      )}
      {!!bulkResult.length && (
        <Alert severity={bulkResult.some((item) => item.status === 'CheckStaffCodeOrDates') ? 'warning' : 'success'} onClose={() => setBulkResult([])}>
          {bulkResult.filter((item) => item.status === 'Assigned').length} added.{' '}
          {bulkResult.filter((item) => item.status === 'AlreadyAssigned').length} already assigned.{' '}
          {bulkResult.filter((item) => item.status === 'CheckStaffCodeOrDates').map((item) => item.code).join(', ')}
        </Alert>
      )}
      {panel === 'period' && (
        <PilotFormDialog
          title="Add reporting period"
          fields={[
            { name: 'boardId', label: 'School board and year', required: true,
              options: (boards.currentData ?? []).map((item) => ({ value: item.id, label: item.label })) },
            { name: 'startsOn', label: 'Start date', type: 'date', required: true },
            { name: 'endsOn', label: 'End date', type: 'date', required: true },
            { name: 'policyReference', label: 'School policy reference', required: true, maxLength: 160 },
            { name: 'acceptSignedRoster', label: 'Accept signed rosters', required: true, options: booleanOptions },
            { name: 'allowOwnClaims', label: 'Allow staff to submit outside training', required: true, options: booleanOptions },
          ]}
          initial={{ acceptSignedRoster: 'true', allowOwnClaims: 'true' }}
          submit={(values) => save({ owner, path: 'periods', body: {
            ...values, acceptSignedRoster: values.acceptSignedRoster === 'true', allowOwnClaims: values.allowOwnClaims === 'true',
          } }).unwrap()}
          refreshAfterSave={async () => undefined}
          close={close}
        >
          {boards.isFetching && <LinearProgress aria-label="Loading school boards" />}
          {boards.isError && <PilotQueryError error={boards.error} retry={boards.refetch} />}
        </PilotFormDialog>
      )}
      {panel === 'staff' && period && (
        <PilotFormDialog
          title="Add eligible staff"
          fields={[
            { name: 'employeeId', label: 'Staff member', required: true,
              options: (employees.currentData ?? []).map((item) => ({ value: item.id, label: `${item.name} · ${item.code}` })) },
            ...dateFields,
          ]}
          initial={{ startsOn: period.startsOn, endsOn: period.endsOn }}
          submit={(values) => save({ owner, path: `periods/${period.id}/participants`, body: values }).unwrap()}
          refreshAfterSave={async () => undefined}
          close={close}
        >
          <TextField label="Find staff by name or code" value={search} onChange={(event) => setSearch(event.target.value)} />
          {employees.isFetching && <LinearProgress aria-label="Searching staff" />}
          {employees.isError && <PilotQueryError error={employees.error} retry={employees.refetch} />}
          {employees.currentData?.length === 0 && <Alert severity="info">No matching staff member.</Alert>}
        </PilotFormDialog>
      )}
      {panel === 'bulk' && period && (
        <PilotFormDialog title="Add eligible staff by code"
          fields={[
            { name: 'codes', label: 'Staff codes, one per line', required: true, multiline: true, maxLength: 25000 },
            ...dateFields,
          ]}
          initial={{ startsOn: period.startsOn, endsOn: period.endsOn }}
          submit={async (values) => {
            const codes = [...new Set(values.codes.split(/[\n,;\t]+/).map((code) => code.trim()).filter(Boolean))];
            const result = await save({ owner, path: `periods/${period.id}/participants/bulk`,
              body: { startsOn: values.startsOn, endsOn: values.endsOn, codes },
            }).unwrap();
            setBulkResult(result as CpdPopulationOutcome[]);
          }}
          refreshAfterSave={async () => undefined} close={close} />
      )}
      {panel === 'dates' && period && selected && (
        <PilotFormDialog title="Correct eligible staff dates"
          fields={[...dateFields]}
          initial={{ startsOn: selected.startsOn, endsOn: selected.endsOn }}
          submit={(values) => save({ owner, path: `periods/${period.id}/participants/${selected.id}`,
            body: { ...values, expectedRevision: selected.revision },
          }).unwrap()}
          refreshAfterSave={async () => undefined} close={close} />
      )}
    </Stack>
  );
}

'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';
import type { PilotCohort, PilotMember } from 'src/redux/hr/teacher-performance-pilot-api';

import { useState } from 'react';
import { skipToken } from '@reduxjs/toolkit/query';
import { Card, Alert, Stack, Button, TextField, Typography, CardContent, LinearProgress } from '@mui/material';
import {
  useGetTeacherPilotStaffQuery, useGetTeacherPilotYearsQuery, useWriteTeacherPilotMutation,
  useGetTeacherPilotCohortQuery, useGetTeacherPilotMembersQuery,
} from 'src/redux/hr/teacher-performance-pilot-api';

import { PilotFacts, PilotTable, PilotPageFrame, firstPilotPage, PilotFormDialog, PilotQueryError, freshPilotQuery } from './teacher-pilot-ui';

import type { PilotField } from './teacher-pilot-ui';

const memberColumns: IColumn[] = [
  { id: 'teacherName', label: 'Teacher', rowHeader: true },
  { id: 'mentorName', label: 'Mentor' },
  { id: 'closed', label: 'Enrollment', render: (closed: boolean) => closed ? 'Closed' : 'Active' },
];

function CohortForm({ cohort, cpd, close, refresh }: {
  cohort: PilotCohort | null;
  cpd: boolean;
  close: () => void;
  refresh: () => Promise<unknown>;
}) {
  const years = useGetTeacherPilotYearsQuery(undefined, freshPilotQuery);
  const initialYear = cohort?.academicYearId;
  const [search, setSearch] = useState('');
  const [write] = useWriteTeacherPilotMutation();
  const staff = useGetTeacherPilotStaffQuery(initialYear && cpd
    ? { academicYearId: initialYear, search } : skipToken, freshPilotQuery);
  const officerOptions = (staff.currentData?.items ?? []).map((person) => ({ value: person.userId, label: person.name.trim() || person.code }));
  if (cohort?.worksheetOfficerUserId && !officerOptions.some((person) => person.value === cohort.worksheetOfficerUserId)) {
    officerOptions.unshift({ value: cohort.worksheetOfficerUserId, label: 'Current worksheet officer' });
  }
  const fields: PilotField[] = [
    { name: 'name', label: 'Cohort name', required: true, maxLength: 160 },
    { name: 'academicYearId', label: 'Academic year', required: true,
      options: (years.currentData ?? []).map(({ id, name }) => ({ value: id, label: name })) },
    ...[
      ['startsOn', 'Coaching start date'], ['endsOn', 'Coaching end date'],
      ['cpdStartsOn', 'CPD reporting start date'], ['cpdEndsOn', 'CPD reporting end date'],
    ].map(([name, label]): PilotField => ({ name, label, type: 'date', required: true })),
    { name: 'goalPrompt', label: 'School goal prompt', multiline: true, maxLength: 500 },
    { name: 'gujaratiPrompt', label: 'શાળાનું માર્ગદર્શન (Gujarati prompt)', multiline: true, maxLength: 500 },
    { name: 'worksheetReference', label: 'Approved worksheet reference', required: cpd, maxLength: 160 },
  ];
  if (initialYear && cpd) fields.push({
    name: 'worksheetOfficerUserId', label: 'Worksheet officer',
    options: [{ value: '', label: 'Unassigned' }, ...officerOptions],
  });

  return (
    <PilotFormDialog
      title={cohort ? 'Edit Pilot Cohort' : 'Set Up Pilot Cohort'} fields={fields}
      initial={{
        name: cohort?.name ?? '', academicYearId: cohort?.academicYearId ?? '',
        startsOn: cohort?.startsOn ?? '', endsOn: cohort?.endsOn ?? '',
        cpdStartsOn: cohort?.cpdStartsOn ?? '', cpdEndsOn: cohort?.cpdEndsOn ?? '',
        goalPrompt: cohort?.goalPrompt ?? '', gujaratiPrompt: cohort?.gujaratiPrompt ?? '',
        worksheetReference: cohort?.worksheetReference ?? '', worksheetOfficerUserId: cohort?.worksheetOfficerUserId ?? '',
      }}
      close={close}
      refreshAfterSave={refresh}
      submit={(values, requestId) => write({ method: 'PUT', path: '/cohort',
        body: { ...values, requestId, expectedRevision: cohort?.revision ?? 0, worksheetOfficerUserId: values.worksheetOfficerUserId || null },
      }).unwrap()}
    >
      {years.isError && <PilotQueryError error={years.error} retry={years.refetch} />}
      {years.isLoading && <LinearProgress aria-label="Loading academic years" />}
      {!cohort && cpd && <Alert severity="info">Save the cohort before assigning a worksheet officer.</Alert>}
      {initialYear && cpd && (
        <TextField label="Find worksheet officer" value={search} onChange={(event) => setSearch(event.target.value)} />
      )}
    </PilotFormDialog>
  );
}

function EnrollmentForm({ cohort, member, close, refresh }: {
  cohort: PilotCohort;
  member?: PilotMember;
  close: () => void;
  refresh: () => Promise<unknown>;
}) {
  const [teacherSearch, setTeacherSearch] = useState('');
  const [mentorSearch, setMentorSearch] = useState('');
  const [write] = useWriteTeacherPilotMutation();
  const teacherOptions = useGetTeacherPilotStaffQuery(member
    ? skipToken : { academicYearId: cohort.academicYearId, search: teacherSearch }, freshPilotQuery);
  const mentorOptions = useGetTeacherPilotStaffQuery({ academicYearId: cohort.academicYearId, search: mentorSearch }, freshPilotQuery);
  const staffChoices = (query: typeof mentorOptions) => (query.isError ? [] : query.currentData?.items ?? [])
    .map((person) => ({ value: person.id, label: [person.name.trim(), person.code].filter(Boolean).join(' · ') }));
  const fields: PilotField[] = [{ name: 'mentorEmployeeId', label: 'Mentor', options: staffChoices(mentorOptions), required: true }];
  if (member) fields.push({ name: 'reason', label: 'Reason for reassignment', required: true, maxLength: 500, multiline: true });
  else fields.unshift({ name: 'teacherEmployeeId', label: 'Teacher', options: staffChoices(teacherOptions), required: true });
  return (
    <PilotFormDialog
      title={member ? 'Reassign Mentor' : 'Enroll Teacher'} fields={fields} initial={{}}
      submitLabel={member ? 'Reassign mentor' : 'Enroll teacher'} close={close}
      refreshAfterSave={refresh}
      submit={(values, requestId) => write({
        method: 'POST', path: member ? `/cohort/members/${member.id}/reassign-mentor` : '/cohort/members',
        body: { ...values, requestId, expectedRevision: member?.revision ?? cohort.revision },
      }).unwrap()}
    >
      {member && <Alert severity="warning">The previous mentor loses access. Any observation they have yet to share is discarded.</Alert>}
      {teacherOptions.isError && <PilotQueryError error={teacherOptions.error} retry={teacherOptions.refetch} />}
      {mentorOptions.isError && <PilotQueryError error={mentorOptions.error} retry={mentorOptions.refetch} />}
      {!member && <TextField label="Find teacher by name or code" value={teacherSearch} onChange={(event) => setTeacherSearch(event.target.value)} />}
      <TextField label="Find mentor by name or code" value={mentorSearch} onChange={(event) => setMentorSearch(event.target.value)} />
      {(teacherOptions.isFetching || mentorOptions.isFetching) && <LinearProgress aria-label="Searching staff" />}
    </PilotFormDialog>
  );
}

function PilotSetupContent({ paused, cpd }: { paused: boolean; cpd: boolean }) {
  const [page, setPage] = useState(firstPilotPage);
  const [selected, setSelected] = useState('');
  const [form, setForm] = useState<'cohort' | 'enroll' | 'reassign' | 'close'>();
  const cohortQuery = useGetTeacherPilotCohortQuery(undefined, freshPilotQuery);
  const members = useGetTeacherPilotMembersQuery(cohortQuery.currentData ? page : skipToken, freshPilotQuery);
  const [write] = useWriteTeacherPilotMutation();
  if (cohortQuery.isError) return <PilotQueryError error={cohortQuery.error} retry={cohortQuery.refetch} />;
  if (cohortQuery.isLoading) return <LinearProgress aria-label="Loading pilot cohort" />;
  const cohort = cohortQuery.currentData ?? null;
  const rows = members.isError ? [] : members.currentData?.items ?? [];
  const member = rows.find((item) => item.id === selected);
  const close = () => setForm(undefined);
  return (
    <Stack spacing={2.5}>
      <Card variant="outlined">
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="h6">{cohort?.name ?? 'School Cohort'}</Typography>
            {cohort ? <PilotFacts items={[
              { label: 'Coaching period', value: `${cohort.startsOn} to ${cohort.endsOn}` },
              { label: 'CPD reporting period', value: `${cohort.cpdStartsOn} to ${cohort.cpdEndsOn}` },
              { label: 'School goal prompt', value: cohort.goalPrompt },
              { label: 'શાળાનું માર્ગદર્શન', value: cohort.gujaratiPrompt },
              { label: 'Approved worksheet', value: cohort.worksheetReference },
            ]} /> : <Typography color="text.secondary">Set the school’s dates and prompts before enrolling teachers.</Typography>}
            {!paused && <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap>
              <Button variant={cohort ? 'outlined' : 'contained'} disabled={cohortQuery.isFetching} onClick={() => setForm('cohort')}>
                {cohort ? 'Edit cohort' : 'Set up cohort'}
              </Button>
              {cohort && <Button variant="contained" disabled={cohortQuery.isFetching} onClick={() => setForm('enroll')}>Enroll teacher</Button>}
            </Stack>}
          </Stack>
        </CardContent>
      </Card>
      {members.isError && <PilotQueryError error={members.error} retry={members.refetch} />}
      {cohort && !members.isError && (
        <PilotTable id="teacher-pilot-members" columns={memberColumns} rows={rows}
          total={members.currentData?.totalCount ?? 0} page={page} setPage={setPage}
          loading={members.isLoading} empty="No teachers have been enrolled."
          onRow={(row) => { setSelected(row.id); close(); }}
        />
      )}
      {member && !paused && !member.closed && <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap>
        <Typography sx={{ alignSelf: 'center' }}>{member.teacherName}</Typography>
        <Button variant="outlined" disabled={members.isFetching} onClick={() => setForm('reassign')}>Reassign mentor</Button>
        <Button variant="outlined" disabled={members.isFetching} onClick={() => setForm('close')}>Close enrollment</Button>
      </Stack>}
      {!paused && form === 'cohort' && <CohortForm cohort={cohort} cpd={cpd} close={close} refresh={cohortQuery.refetch} />}
      {!paused && cohort && (form === 'enroll' || (member && form === 'reassign')) &&
        <EnrollmentForm cohort={cohort} member={form === 'reassign' ? member : undefined} close={close}
          refresh={form === 'reassign' ? members.refetch : () => Promise.all([cohortQuery.refetch(), members.refetch()])} />}
      {!paused && member && form === 'close' && (
        <PilotFormDialog title="Close Enrollment" initial={{}} fields={[]} close={close} submitLabel="Close enrollment" refreshAfterSave={members.refetch}
          submit={(_values, requestId) => write({ method: 'POST', path: `/cohort/members/${member.id}/close`,
            body: { requestId, expectedRevision: member.revision } }).unwrap()}>
          <Alert severity="warning">Closing enrollment stops new work for this teacher and revokes their mentor’s access.</Alert>
        </PilotFormDialog>
      )}
    </Stack>
  );
}

export default function TeacherPilotSetup() {
  return (
    <PilotPageFrame title="Pilot Setup" description="Configure the school cohort, teacher prompts, and mentor assignments.">
      {(context) => <PilotSetupContent paused={context.paused} cpd={context.cpd} />}
    </PilotPageFrame>
  );
}

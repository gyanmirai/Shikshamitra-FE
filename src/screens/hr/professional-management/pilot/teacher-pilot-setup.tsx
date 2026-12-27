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

import type { PilotField, PilotTableData } from './teacher-pilot-ui';

const memberColumns: IColumn[] = [
  { id: 'teacherName', label: 'Teacher', rowHeader: true },
  { id: 'mentorName', label: 'Mentor', render: (name: string) => name || 'Self-directed' },
  { id: 'closed', label: 'Status', render: (closed: boolean) => closed ? 'Closed' : 'Active' },
];

function DevelopmentTable(data: PilotTableData<PilotMember>) {
  return (
    <PilotTable
      id="teacher-pilot-members"
      title="Development records"
      columns={memberColumns}
      empty="No development records yet."
      {...data}
    />
  );
}

function DevelopmentLoading() {
  return (
    <Stack spacing={2} aria-busy="true" aria-label="Loading development period">
      <Typography variant="h6">School development</Typography>
      <DevelopmentTable rows={[]} total={0} page={firstPilotPage} loading />
    </Stack>
  );
}

function CohortForm({ owner, cohort, cpd, close }: {
  cohort: PilotCohort | null;
  cpd: boolean;
  close: () => void;
  owner: string;
}) {
  const years = useGetTeacherPilotYearsQuery(owner, freshPilotQuery);
  const initialYear = cohort?.academicYearId;
  const yearOptions = (years.currentData ?? []).map(({ id, name }) => ({ value: id, label: name }));
  if (initialYear && !yearOptions.some((year) => year.value === initialYear)) {
    yearOptions.unshift({ value: initialYear, label: 'Current cohort year' });
  }
  const [search, setSearch] = useState('');
  const [write] = useWriteTeacherPilotMutation();
  const staff = useGetTeacherPilotStaffQuery(initialYear && cpd
    ? { owner, academicYearId: initialYear, search } : skipToken, freshPilotQuery);
  const officerOptions = (staff.currentData?.items ?? []).map((person) => ({ value: person.userId, label: person.name.trim() || person.code }));
  if (cohort?.worksheetOfficerUserId && !officerOptions.some((person) => person.value === cohort.worksheetOfficerUserId)) {
    officerOptions.unshift({ value: cohort.worksheetOfficerUserId, label: 'Current worksheet officer' });
  }
  const fields: PilotField[] = [
    { name: 'name', label: 'Period name', required: true, maxLength: 160 },
    { name: 'academicYearId', label: 'Academic year', required: true, options: yearOptions },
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
      title={cohort ? 'Edit Development Period' : 'Set Up Development Period'} fields={fields}
      initial={{
        name: cohort?.name ?? '', academicYearId: cohort?.academicYearId ?? '',
        startsOn: cohort?.startsOn ?? '', endsOn: cohort?.endsOn ?? '',
        cpdStartsOn: cohort?.cpdStartsOn ?? '', cpdEndsOn: cohort?.cpdEndsOn ?? '',
        goalPrompt: cohort?.goalPrompt ?? '', gujaratiPrompt: cohort?.gujaratiPrompt ?? '',
        worksheetReference: cohort?.worksheetReference ?? '', worksheetOfficerUserId: cohort?.worksheetOfficerUserId ?? '',
      }}
      close={close}
      submit={(values, requestId) => write({ owner, method: 'PUT', path: '/cohort',
        body: { ...values, requestId, expectedRevision: cohort?.revision ?? 0, worksheetOfficerUserId: values.worksheetOfficerUserId || null },
      }).unwrap()}
    >
      {years.currentData?.length === 0 && <Alert severity="info">Set up the current academic year before continuing.</Alert>}
      {cohort && <Alert severity="info">Dates and worksheet reference are fixed once a staff record exists. You can still update prompts and the worksheet officer.</Alert>}
      {years.isError && <PilotQueryError error={years.error} retry={years.refetch} />}
      {years.isLoading && <LinearProgress aria-label="Loading academic years" />}
      {!cohort && cpd && <Alert severity="info">Save the period before assigning a worksheet officer.</Alert>}
      {initialYear && cpd && (
        <TextField label="Find worksheet officer" value={search} onChange={(event) => setSearch(event.target.value)} />
      )}
    </PilotFormDialog>
  );
}

function EnrollmentForm({ owner, cohort, member, close }: {
  cohort: PilotCohort;
  member?: PilotMember;
  close: () => void;
  owner: string;
}) {
  const [teacherSearch, setTeacherSearch] = useState('');
  const [mentorSearch, setMentorSearch] = useState('');
  const [write] = useWriteTeacherPilotMutation();
  const teacherOptions = useGetTeacherPilotStaffQuery(member
    ? skipToken : { owner, academicYearId: cohort.academicYearId, search: teacherSearch }, freshPilotQuery);
  const mentorOptions = useGetTeacherPilotStaffQuery({ owner, academicYearId: cohort.academicYearId, search: mentorSearch }, freshPilotQuery);
  const staffChoices = (query: typeof mentorOptions) => (query.isError ? [] : query.currentData?.items ?? [])
    .map((person) => ({ value: person.id, label: [person.name.trim(), person.code].filter(Boolean).join(' · ') }));
  const fields: PilotField[] = [{ name: 'mentorEmployeeId', label: 'Mentor', options: staffChoices(mentorOptions), required: true }];
  if (member) fields.push({ name: 'reason', label: 'Reason for reassignment', required: true, maxLength: 500, multiline: true });
  else fields.unshift({ name: 'teacherEmployeeId', label: 'Teacher', options: staffChoices(teacherOptions), required: true });
  return (
    <PilotFormDialog
      title={member ? 'Reassign Mentor' : 'Assign Mentor'} fields={fields} initial={{}}
      submitLabel={member ? 'Reassign mentor' : 'Assign mentor'} close={close}
      submit={(values, requestId) => write({
        owner,
        method: 'POST', path: member ? `/cohort/members/${member.id}/reassign-mentor` : '/cohort/members',
        body: { ...values, requestId, expectedRevision: member?.revision ?? cohort.revision },
      }).unwrap()}
    >
      {member?.mentorEmployeeId && <Alert severity="warning">The previous mentor loses access. Any observation they have yet to share is discarded.</Alert>}
      {member && !member.mentorEmployeeId && <Alert severity="info">This staff member started independently. Their assigned mentor will see their goal and practice notes.</Alert>}
      {teacherOptions.isError && <PilotQueryError error={teacherOptions.error} retry={teacherOptions.refetch} />}
      {mentorOptions.isError && <PilotQueryError error={mentorOptions.error} retry={mentorOptions.refetch} />}
      {!member && <TextField label="Find teacher by name or code" value={teacherSearch} onChange={(event) => setTeacherSearch(event.target.value)} />}
      <TextField label="Find mentor by name or code" value={mentorSearch} onChange={(event) => setMentorSearch(event.target.value)} />
      {(teacherOptions.isFetching || mentorOptions.isFetching) && <LinearProgress aria-label="Searching staff" />}
    </PilotFormDialog>
  );
}

function PilotSetupContent({ owner, paused, cpd }: { owner: string; paused: boolean; cpd: boolean }) {
  const [page, setPage] = useState(firstPilotPage);
  const [selected, setSelected] = useState('');
  const [form, setForm] = useState<'cohort' | 'enroll' | 'reassign' | 'close'>();
  const cohortQuery = useGetTeacherPilotCohortQuery(owner, freshPilotQuery);
  const members = useGetTeacherPilotMembersQuery(cohortQuery.currentData ? { owner, ...page } : skipToken, freshPilotQuery);
  const [write] = useWriteTeacherPilotMutation();
  if (cohortQuery.isError) return <PilotQueryError error={cohortQuery.error} retry={cohortQuery.refetch} />;
  if (cohortQuery.isLoading) return <DevelopmentLoading />;
  const cohort = cohortQuery.currentData ?? null;
  const rows = members.isError ? [] : members.currentData?.items ?? [];
  const member = cohort ? rows.find((item) => item.id === selected) : undefined;
  const close = () => setForm(undefined);
  return (
    <Stack spacing={2.5}>
      <Card variant="outlined">
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="h6">{cohort?.name ?? 'School development'}</Typography>
            {cohort ? <PilotFacts items={[
              { label: 'Coaching period', value: `${cohort.startsOn} to ${cohort.endsOn}` },
              { label: 'CPD reporting period', value: `${cohort.cpdStartsOn} to ${cohort.cpdEndsOn}` },
              { label: 'School goal prompt', value: cohort.goalPrompt },
              { label: 'શાળાનું માર્ગદર્શન', value: cohort.gujaratiPrompt },
              { label: 'Approved worksheet', value: cohort.worksheetReference },
            ]} /> : <Typography color="text.secondary">Staff can start directly in My Work. Set dates and prompts here before the first plan if you want custom defaults.</Typography>}
            {!paused && <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap>
              <Button variant={cohort ? 'outlined' : 'contained'} disabled={cohortQuery.isFetching} onClick={() => setForm('cohort')}>
                {cohort ? 'Edit period' : 'Set up period'}
              </Button>
              {cohort && <Button variant="contained" disabled={cohortQuery.isFetching} onClick={() => setForm('enroll')}>Assign mentor</Button>}
            </Stack>}
          </Stack>
        </CardContent>
      </Card>
      {members.isError && <PilotQueryError error={members.error} retry={members.refetch} />}
      {!cohort ? (
        <DevelopmentTable rows={[]} total={0} page={firstPilotPage} loading={false} />
      ) : !members.isError && (
        <DevelopmentTable rows={rows}
          total={members.currentData?.totalCount ?? 0} page={page} setPage={setPage}
          loading={members.isFetching && !members.currentData}
          onRow={(row) => { setSelected(row.id); close(); }}
        />
      )}
      {member && !paused && !member.closed && <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap>
        <Typography sx={{ alignSelf: 'center' }}>{member.teacherName}</Typography>
        <Button variant="outlined" disabled={members.isFetching} onClick={() => setForm('reassign')}>Reassign mentor</Button>
        <Button variant="outlined" disabled={members.isFetching} onClick={() => setForm('close')}>Close record</Button>
      </Stack>}
      {!paused && form === 'cohort' && <CohortForm owner={owner} cohort={cohort} cpd={cpd} close={close} />}
      {!paused && cohort && (form === 'enroll' || (member && form === 'reassign')) &&
        <EnrollmentForm owner={owner} cohort={cohort} member={form === 'reassign' ? member : undefined} close={close} />}
      {!paused && member && form === 'close' && (
        <PilotFormDialog title="Close Record" initial={{}} fields={[]} close={close} submitLabel="Close record"
          submit={(_values, requestId) => write({ owner, method: 'POST', path: `/cohort/members/${member.id}/close`,
            body: { requestId, expectedRevision: member.revision } }).unwrap()}>
          <Alert severity="warning">This permanently stops new work on this record for the academic year and revokes mentor access.</Alert>
        </PilotFormDialog>
      )}
    </Stack>
  );
}

export default function TeacherPilotSetup() {
  return (
    <PilotPageFrame pending={<DevelopmentLoading />} title="Development Setup" description="Configure staff development dates, prompts and mentor assignments.">
      {(context, owner) => <PilotSetupContent owner={owner} paused={context.paused} cpd={context.cpd} />}
    </PilotPageFrame>
  );
}

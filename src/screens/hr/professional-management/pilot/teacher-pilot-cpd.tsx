'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';
import type { CpdClaim } from 'src/redux/hr/teacher-performance-pilot-api';

import { useState } from 'react';
import { Card, Alert, Stack, Button, Typography, CardContent } from '@mui/material';
import {
  ClaimKind, ClaimStatus, DeliveryMode, useGetTeacherCpdClaimsQuery, useWriteTeacherPilotMutation,
} from 'src/redux/hr/teacher-performance-pilot-api';

import { PilotFacts, PilotTable, firstPilotPage, PilotFormDialog, PilotQueryError, freshPilotQuery } from './teacher-pilot-ui';

import type { PilotField, PilotTableData } from './teacher-pilot-ui';

export const channelNames = ['Board or government', 'School or school complex', 'School learning only'];
export const domainNames = ['Ethics', 'Knowledge and practice', 'Professional growth'];
export const deliveryNames = ['In person', 'Online', 'Blended', 'Contribution'];
const claimStatusNames = ['Draft', 'Submitted', 'Needs correction', 'Rejected', 'Verified', 'Reversed'];
const options = (labels: string[]) => labels.map((label, index) => ({ label, value: String(index) }));
const verificationChoice = (values: Record<string, string>) => Number(values.decision) === ClaimStatus.Verified;
const isAttendance = (kind: string) => Number(kind) === ClaimKind.Attendance;
const intOrNull = (value?: string) => value ? Number(value) : null;

const claimFields: PilotField[] = [
  { name: 'activity', label: 'Activity', required: true, maxLength: 160 },
  { name: 'provider', label: 'Provider', required: true, maxLength: 160 },
  { name: 'sessionReference', label: 'Session reference', maxLength: 160 },
  { name: 'completedOn', label: 'Date completed', type: 'date', required: true },
  { name: 'kind', label: 'Claim type', options: options(['Attendance', 'Prescribed contribution']), required: true },
  { name: 'mode', label: 'Delivery mode', options: options(deliveryNames.slice(0, 3)), required: true, visible: (values) => isAttendance(values.kind) },
  { name: 'claimedAttendanceMinutes', label: 'Attendance minutes', type: 'number', required: true, visible: (values) => isAttendance(values.kind) },
];
const claimColumns: IColumn[] = [
  { id: 'activity', label: 'Activity', rowHeader: true },
  { id: 'provider', label: 'Provider' },
  { id: 'completedOn', label: 'Completed on' },
  { id: 'status', label: 'Status', render: (value: number) => claimStatusNames[value] },
  { id: 'creditedMinutes', label: 'Credited minutes' },
];
const verifierColumns: IColumn[] = [{ id: 'teacherName', label: 'Teacher' }, ...claimColumns];

function getClaimValues(item?: CpdClaim) {
  return {
    activity: item?.activity ?? '', provider: item?.provider ?? '', sessionReference: item?.sessionReference ?? '',
    completedOn: item?.completedOn ?? '', kind: String(item?.kind ?? ClaimKind.Attendance),
    mode: String(item?.mode === DeliveryMode.Contribution ? DeliveryMode.InPerson : item?.mode ?? DeliveryMode.InPerson),
    claimedAttendanceMinutes: item?.claimedAttendanceMinutes?.toString() ?? '',
  };
}

function decisionFields(claim: CpdClaim): PilotField[] {
  const choices = claim.status === ClaimStatus.Submitted
    ? [ClaimStatus.Verified, ClaimStatus.NeedsCorrection, ClaimStatus.Rejected]
    : [ClaimStatus.Verified, ClaimStatus.Reversed];
  return [
    { name: 'decision', label: 'Decision', options: choices.map((choice) => ({ label: claimStatusNames[choice], value: String(choice) })), required: true },
    { name: 'verifiedAttendanceMinutes', label: 'Verified attendance minutes', type: 'number',
      required: true, visible: (values) => verificationChoice(values) && claim.kind === ClaimKind.Attendance },
    { name: 'creditedMinutes', label: 'Awarded minutes', type: 'number', required: true, visible: verificationChoice },
    { name: 'channel', label: 'Credit source', options: options(channelNames), required: true, visible: verificationChoice },
    { name: 'domain', label: 'CPD domain', options: options(domainNames), required: true, visible: verificationChoice },
    { name: 'note', label: 'Decision or completion basis shared with the teacher', multiline: true, required: true },
    { name: 'evidenceReference', label: 'Restricted evidence reference', maxLength: 160 },
  ];
}

export function ClaimsTable({ verify, ...data }: PilotTableData<CpdClaim> & { verify: boolean }) {
  return (
    <PilotTable
      title={verify ? 'CPD verification' : 'My CPD claims'}
      id={verify ? 'teacher-cpd-verification' : 'teacher-cpd-claims'}
      columns={verify ? verifierColumns : claimColumns}
      empty={verify ? 'No submitted claims are available in your scope.' : 'You have no CPD claims yet.'}
      {...data}
    />
  );
}

export function TeacherPilotClaims({ owner, paused, verify, canCreate = true }: {
  owner: string;
  paused: boolean;
  verify: boolean;
  canCreate?: boolean;
}) {
  const [page, setPage] = useState(firstPilotPage);
  const [selected, setSelected] = useState<string>();
  const [mode, setMode] = useState<'create' | 'edit' | 'submit' | 'decide'>();
  const query = useGetTeacherCpdClaimsQuery({ owner, ...page, verify }, freshPilotQuery);
  const [write] = useWriteTeacherPilotMutation();
  if (query.isError) return <PilotQueryError error={query.error} retry={query.refetch} />;
  const rows = query.currentData?.items ?? [];
  const current = rows.find((row) => row.id === selected);
  const editable = current && (current.status === ClaimStatus.Draft || current.status === ClaimStatus.NeedsCorrection);

  return (
    <Stack spacing={2}>
      {!paused && !verify && canCreate && (
        <Stack direction="row" justifyContent="flex-end">
          <Button variant="contained" disabled={query.isFetching} onClick={() => setMode('create')}>Add claim</Button>
        </Stack>
      )}
      <ClaimsTable verify={verify}
        rows={rows} total={query.currentData?.totalCount ?? 0}
        page={page} setPage={setPage} loading={query.isFetching && !query.currentData}
        onRow={(row) => { setSelected(row.id); setMode(undefined); }}
      />
      {current && (
        <Card variant="outlined">
          <CardContent>
            <Stack spacing={2}>
              <Typography variant="h6">{current.activity}</Typography>
              <PilotFacts items={[
                { label: 'Teacher', value: verify ? current.teacherName : null },
                { label: 'Provider', value: current.provider }, { label: 'Status', value: claimStatusNames[current.status] },
                { label: 'Delivery mode', value: deliveryNames[current.mode] }, { label: 'Recorded attendance', value: current.claimedAttendanceMinutes },
                { label: 'Verified attendance', value: current.verifiedAttendanceMinutes },
                { label: 'Awarded minutes', value: current.status === ClaimStatus.Verified ? current.creditedMinutes : null },
                { label: 'Credit source', value: current.channel == null ? null : channelNames[current.channel] },
                { label: 'CPD domain', value: current.domain == null ? null : domainNames[current.domain] },
                { label: 'School worksheet', value: current.profileReference }, { label: 'Decision note', value: current.note },
                { label: 'Restricted evidence reference', value: current.evidenceReference },
              ]} />
              {!paused && (
                <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap>
                  {verify && current.canDecide && <Button variant="outlined" disabled={query.isFetching} onClick={() => setMode('decide')}>Record decision</Button>}
                  {!verify && canCreate && editable && <>
                    <Button variant="outlined" disabled={query.isFetching} onClick={() => setMode('edit')}>Edit claim</Button>
                    <Button variant="contained" disabled={query.isFetching} onClick={() => setMode('submit')}>Submit claim</Button>
                  </>}
                </Stack>
              )}
            </Stack>
          </CardContent>
        </Card>
      )}
      {!paused && (mode === 'create' || (mode === 'edit' && current)) && (
        <PilotFormDialog
          title={mode === 'create' ? 'Add CPD Claim' : 'Edit CPD Claim'} fields={claimFields}
          initial={getClaimValues(mode === 'edit' ? current : undefined)} submitLabel="Save draft"
          close={() => setMode(undefined)}
          submit={(values, requestId) => write({
            owner,
            path: `/cpd/claims${mode === 'edit' ? `/${current?.id}` : ''}`, method: mode === 'edit' ? 'PUT' : 'POST',
            body: { requestId, expectedRevision: mode === 'edit' ? current?.revision ?? 0 : 0,
              activity: values.activity, provider: values.provider, sessionReference: values.sessionReference,
              completedOn: values.completedOn, kind: Number(values.kind),
              mode: isAttendance(values.kind) ? Number(values.mode) : DeliveryMode.Contribution,
              claimedAttendanceMinutes: isAttendance(values.kind) ? intOrNull(values.claimedAttendanceMinutes) : null },
          }).unwrap()}
        />
      )}
      {!paused && mode === 'submit' && current && (
        <PilotFormDialog
          title="Submit CPD Claim" fields={[]} initial={{}} submitLabel="Submit claim"
          close={() => setMode(undefined)}
          submit={(_values, requestId) => write({ owner, path: `/cpd/claims/${current.id}/submit`,
            method: 'POST', body: { requestId, expectedRevision: current.revision } }).unwrap()}
        >
          <Alert severity="info">Your school verifier will review this claim and assign any eligible credit.</Alert>
        </PilotFormDialog>
      )}
      {!paused && mode === 'decide' && current?.canDecide && (
        <PilotFormDialog
          title="Record CPD Decision" fields={decisionFields(current)} submitLabel="Record decision"
          initial={{ decision: String(ClaimStatus.Verified), verifiedAttendanceMinutes: (current.verifiedAttendanceMinutes ?? current.claimedAttendanceMinutes)?.toString() ?? '',
            creditedMinutes: current.creditedMinutes?.toString() ?? '', channel: current.channel?.toString() ?? '',
            domain: current.domain?.toString() ?? '', note: '', evidenceReference: current.evidenceReference ?? '' }}
          close={() => setMode(undefined)}
          submit={(values, requestId) => write({
            owner,
            path: `/cpd/claims/${current.id}/decision`, method: 'POST',
            body: { requestId, expectedRevision: current.revision, decision: Number(values.decision),
              verifiedAttendanceMinutes: verificationChoice(values) && current.kind === ClaimKind.Attendance ? intOrNull(values.verifiedAttendanceMinutes) : null,
              creditedMinutes: verificationChoice(values) ? Number(values.creditedMinutes) : 0,
              channel: verificationChoice(values) ? Number(values.channel) : null,
              domain: verificationChoice(values) ? Number(values.domain) : null,
              note: values.note, evidenceReference: values.evidenceReference },
          }).unwrap()}
        >
          <Alert severity="info">Use the school-approved worksheet to award credit. Keep supporting documents in approved school storage.</Alert>
        </PilotFormDialog>
      )}
    </Stack>
  );
}

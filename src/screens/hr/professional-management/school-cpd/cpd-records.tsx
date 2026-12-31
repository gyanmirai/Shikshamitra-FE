'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';
import type { CpdAccess, CpdPeriod, CpdRecord } from 'src/redux/hr/school-cpd-api';

import { useState } from 'react';
import { Card, Alert, Stack, Button, Typography, CardContent } from '@mui/material';
import { useSaveSchoolCpdMutation, useGetSchoolCpdRecordsQuery } from 'src/redux/hr/school-cpd-api';
import { ClaimKind, ClaimStatus, CreditDomain, DeliveryMode } from 'src/redux/hr/teacher-performance-pilot-api';

import {
  PilotFacts, PilotTable, firstPilotPage, PilotFormDialog, PilotQueryError,
} from '../pilot/teacher-pilot-ui';
import {
  modeOptions, activityBody, domainOptions, periodOptions, activityFields, booleanOptions, channelOptions, creditStatuses,
} from './cpd-fields';

import type { PilotTableData } from '../pilot/teacher-pilot-ui';

const columns: IColumn[] = [
  { id: 'activity', label: 'Activity', rowHeader: true },
  { id: 'provider', label: 'Provider' },
  { id: 'completedOn', label: 'Completed on' },
  { id: 'status', label: 'Status', render: (value: ClaimStatus) => creditStatuses[value] },
  { id: 'creditedMinutes', label: 'Credited minutes' },
];
const staffColumns: IColumn[] = [{ id: 'name', label: 'Staff member' }, ...columns];

function TrainingRecordsTable({ own, empty, ...data }: PilotTableData<CpdRecord> & { own: boolean; empty?: string }) {
  return (
    <PilotTable
      id={own ? 'my-school-cpd' : 'school-cpd-records'}
      title={own ? 'My school CPD' : 'School CPD records'}
      columns={own ? columns : staffColumns}
      empty={empty ?? (own ? 'You have no training records.' : 'No training records match this period.')}
      {...data}
    />
  );
}

export function TrainingPeriodRequired() {
  return <TrainingRecordsTable own={false} rows={[]} total={0} page={firstPilotPage} loading={false}
    empty="Set up a reporting period and its eligible staff to start recording training." />;
}

export function TrainingRecordsLoading({ own }: { own: boolean }) {
  return <TrainingRecordsTable own={own} rows={[]} total={0} page={firstPilotPage} loading />;
}

type Dialog = 'own' | 'review' | 'attribute' | 'correct';

const asOption = (value: ClaimStatus, label: string) => ({ value: String(value), label });
const originLabels = ['Legacy pilot', 'School roster', 'Coordinator entry', 'Staff claim'];
const reviewChoices = (record: CpdRecord) => record.status === ClaimStatus.Submitted
  ? [asOption(ClaimStatus.Verified, 'Award credit'), asOption(ClaimStatus.NeedsCorrection, 'Return for correction'), asOption(ClaimStatus.Rejected, 'Reject')]
  : [asOption(ClaimStatus.Verified, 'Correct credit'), asOption(ClaimStatus.Reversed, 'Reverse credit')];
const verificationChoice = (values: Record<string, string>) => Number(values.decision) === ClaimStatus.Verified;
const numberOrNull = (value: string | undefined) => value ? Number(value) : null;

export function CpdRecords({
  owner, access, periods, periodId, own = false, unassigned = false,
}: {
  owner: string; access: CpdAccess; periods: CpdPeriod[]; periodId?: string; own?: boolean; unassigned?: boolean;
}) {
  const [page, setPage] = useState(firstPilotPage);
  const [selected, setSelected] = useState<string>();
  const [dialog, setDialog] = useState<Dialog>();
  const rows = useGetSchoolCpdRecordsQuery({ owner, own, unassigned, periodId, ...page }, {
    refetchOnMountOrArgChange: true, refetchOnFocus: true,
  });
  const [save] = useSaveSchoolCpdMutation();
  const record = rows.currentData?.items.find((item) => item.id === selected);
  const recordPeriod = periods.find((item) => item.id === record?.periodId);
  const claimPeriods = periods.filter((item) => item.allowOwnClaims);
  const close = () => setDialog(undefined);
  if (rows.isError) return <PilotQueryError error={rows.error} retry={rows.refetch} />;

  return (
    <Stack spacing={2}>
      {own && !!claimPeriods.length && (
        <Button variant="contained" sx={{ alignSelf: 'start' }} onClick={() => { setSelected(undefined); setDialog('own'); }}>
          Submit outside training
        </Button>
      )}
      {unassigned && <Alert severity="info">Assign each legacy record to an eligible period. Unassigned records stay outside inspection totals.</Alert>}
      <TrainingRecordsTable own={own}
        rows={rows.currentData?.items ?? []} total={rows.currentData?.totalCount ?? 0} page={page} setPage={setPage}
        loading={rows.isFetching && !rows.currentData}
        onRow={(item) => { setSelected(item.id); close(); }} />
      {record && (
        <Card variant="outlined">
          <CardContent><Stack spacing={2}>
            <Typography variant="h6">{record.activity}</Typography>
            <PilotFacts items={[
              { label: 'Staff member', value: own ? null : record.name },
              { label: 'Status', value: creditStatuses[record.status] },
              { label: 'Entry origin', value: originLabels[record.entryOrigin] },
              { label: 'Credit review', value: record.status === ClaimStatus.Verified
                ? record.rosterAttestation ? 'School roster attestation' : 'Independent review' : undefined },
              { label: 'Delivery', value: modeOptions.find((item) => Number(item.value) === record.mode)?.label },
              { label: 'Actual minutes', value: record.verifiedMinutes ?? record.claimedMinutes },
              { label: 'Credited minutes', value: record.creditedMinutes },
              { label: 'Credit source', value: channelOptions.find((item) => Number(item.value) === record.channel)?.label },
              { label: 'Training domain', value: domainOptions.find((item) => Number(item.value) === record.domain)?.label },
              { label: 'Evidence reference', value: record.evidenceReference },
              { label: 'Credit basis', value: record.classificationReference },
              { label: 'Decision policy reference', value: record.decisionPolicyReference },
              { label: 'Decision note', value: record.note },
              { label: 'Official-duty nomination only', value: record.nominationReference },
              { label: 'Duty interval', value: record.dutyStartsAt && record.dutyEndsAt
                ? `${record.dutyStartsAt} to ${record.dutyEndsAt}` : undefined },
            ]} />
            {record.dutyNominee && <Alert severity="info">The school follows up on official duty through its attendance process.</Alert>}
            {record.canReview && access.review &&
              <Button sx={{ alignSelf: 'start' }} variant="outlined" onClick={() => setDialog('review')}>Review credit</Button>}
            {unassigned && access.setup &&
              <Button sx={{ alignSelf: 'start' }} variant="outlined" onClick={() => setDialog('attribute')}>Assign reporting period</Button>}
            {own && record.canCorrect && recordPeriod?.allowOwnClaims &&
              <Button sx={{ alignSelf: 'start' }} variant="outlined" onClick={() => setDialog('own')}>Correct and resubmit</Button>}
            {!own && record.canCorrect &&
              <Button sx={{ alignSelf: 'start' }} variant="outlined" onClick={() => setDialog('correct')}>Add evidence and resubmit</Button>}
          </Stack></CardContent>
        </Card>
      )}
      {dialog === 'own' && (
        <PilotFormDialog title={record ? 'Correct training claim' : 'Submit outside training'}
          fields={[
            { name: 'periodId', label: 'Reporting period', required: true, options: periodOptions(recordPeriod ? [recordPeriod] : claimPeriods) },
            ...activityFields,
          ]}
          initial={{
            periodId: record?.periodId ?? claimPeriods[0]?.id ?? '',
            activity: record?.activity ?? '', provider: record?.provider ?? '', sessionReference: record?.sessionReference ?? '',
            completedOn: record?.completedOn ?? '', mode: String(record?.mode ?? DeliveryMode.InPerson),
            minutes: String(record?.claimedMinutes ?? ''), evidenceReference: record?.evidenceReference ?? '',
          }}
          submit={(values, requestId) => save({ owner, path: record ? `records/my/${record.id}` : 'records/my',
            body: { ...activityBody(values), periodId: values.periodId, requestId, expectedRevision: record?.revision ?? 0 },
          }).unwrap()} close={close} />
      )}
      {dialog === 'review' && record && (
        <PilotFormDialog title="Review training credit"
          fields={[
            { name: 'decision', label: 'Decision', required: true,
              options: unassigned ? [asOption(ClaimStatus.Reversed, 'Reverse legacy credit')] : reviewChoices(record) },
            { name: 'verifiedMinutes', label: 'Verified attendance minutes', type: 'number', required: true,
              visible: (values) => verificationChoice(values) && record.kind === ClaimKind.Attendance },
            { name: 'credit', label: 'Awarded minutes', type: 'number', required: true, visible: verificationChoice },
            { name: 'channel', label: 'Credit source', options: channelOptions, required: true,
              visible: (values) => recordPeriod?.isCbse === true && verificationChoice(values) },
            { name: 'domain', label: 'CPD domain', options: domainOptions, required: true,
              visible: (values) => recordPeriod?.isCbse === true && verificationChoice(values) },
            { name: 'subjectSpecific', label: 'Subject specific', options: booleanOptions, required: true,
              visible: (values) => recordPeriod?.isCbse === true && verificationChoice(values) && Number(values.domain) === CreditDomain.KnowledgeAndPractice },
            { name: 'classificationReference', label: 'Credit basis or school classification', maxLength: 160,
              required: record.kind === ClaimKind.PrescribedContribution, visible: verificationChoice },
            { name: 'evidenceReference', label: 'Additional school-held evidence reference', maxLength: 160, visible: verificationChoice },
            { name: 'note', label: 'Decision reason shared with staff', required: true, multiline: true },
          ]}
          initial={{
            decision: String(unassigned ? ClaimStatus.Reversed : ClaimStatus.Verified),
            verifiedMinutes: String(record.verifiedMinutes ?? record.claimedMinutes ?? ''),
            credit: String(record.creditedMinutes || record.claimedMinutes || ''), channel: String(record.channel ?? ''),
            domain: String(record.domain ?? ''), classificationReference: record.classificationReference,
            subjectSpecific: record.subjectSpecific === null ? '' : String(record.subjectSpecific),
          }}
          submit={(values, requestId) => {
            const verified = verificationChoice(values);
            return save({ owner, path: `records/${record.id}/review`, body: {
              decision: Number(values.decision), requestId, expectedRevision: record.revision, note: values.note,
              verifiedAttendanceMinutes: verified && record.kind === ClaimKind.Attendance ? numberOrNull(values.verifiedMinutes) : null,
              creditedMinutes: verified ? Number(values.credit) : 0,
              channel: verified && recordPeriod?.isCbse ? numberOrNull(values.channel) : null,
              domain: verified && recordPeriod?.isCbse ? numberOrNull(values.domain) : null,
              subjectSpecific: verified && values.subjectSpecific ? values.subjectSpecific === 'true' : null,
              classificationReference: verified ? values.classificationReference : null,
              evidenceReference: verified ? values.evidenceReference : null,
            } }).unwrap();
          }} close={close} />
      )}
      {dialog === 'attribute' && record && (
        <PilotFormDialog title="Assign a legacy record"
          fields={[{ name: 'periodId', label: 'Reporting period', required: true, options: periodOptions(periods) }]}
          initial={{ periodId: '' }}
          submit={(values) => save({ owner, path: `records/${record.id}/attribute`,
            body: { periodId: values.periodId, expectedRevision: record.revision },
          }).unwrap()} close={close} />
      )}
      {dialog === 'correct' && record && (
        <PilotFormDialog title="Correct school-held evidence"
          fields={[{ name: 'evidenceReference', label: 'Evidence reference for this attendee', required: true, maxLength: 160 }]}
          initial={{ evidenceReference: '' }}
          submit={(values, requestId) => save({ owner, path: `records/${record.id}/correct-evidence`,
            body: { evidenceReference: values.evidenceReference, requestId, expectedRevision: record.revision },
          }).unwrap()} close={close} />
      )}
    </Stack>
  );
}

'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';
import type { GrowthPlan } from 'src/redux/hr/teacher-performance-pilot-api';

import { useState } from 'react';
import { Card, Alert, Stack, Button, Typography, CardContent } from '@mui/material';
import {
  GoalStatus, GrowthOperation, useWriteTeacherPilotMutation, useGetTeacherGrowthPlansQuery,
} from 'src/redux/hr/teacher-performance-pilot-api';

import { PilotFacts, PilotTable, firstPilotPage, PilotFormDialog, PilotQueryError, freshPilotQuery } from './teacher-pilot-ui';

import type { PilotField, PilotTableData } from './teacher-pilot-ui';

const statusNames = ['Proposed', 'Agreed', 'Completed', 'Deferred'];
const columns: IColumn[] = [
  { id: 'teacherName', label: 'Teacher', rowHeader: true },
  { id: 'status', label: 'Goal status', render: (value: number | null) => value == null ? 'Goal pending' : statusNames[value] },
  { id: 'dueOn', label: 'Goal due' },
  { id: 'followUpDueOn', label: 'Follow-up due' },
];

const narrative = (name: string, label: string, required = true): PilotField =>
  ({ name, label, required, multiline: true, maxLength: 2000 });

const workflows: Record<GrowthOperation, { title: string; fields: PilotField[]; action?: string; prompt?: string }> = {
  [GrowthOperation.Propose]: {
    title: 'Propose Growth Goal',
    fields: [narrative('text', 'Goal'), narrative('action', 'Practice to try'), narrative('support', 'Support needed', false),
      { name: 'date', label: 'Goal due date', type: 'date', required: true }],
  },
  [GrowthOperation.Agree]: { title: 'Agree Goal', fields: [], action: 'Agree goal', prompt: 'Confirm this goal with the teacher before agreeing.' },
  [GrowthOperation.DraftObservation]: {
    title: 'Draft Observation', action: 'Save draft', fields: [narrative('text', 'Teaching context'),
      narrative('support', 'Observed strength'), narrative('action', 'Next action'),
      { name: 'date', label: 'Follow-up due date', type: 'date', required: true }],
  },
  [GrowthOperation.ShareObservation]: {
    title: 'Share Observation', fields: [], action: 'Share observation', prompt: 'The teacher will see the saved observation.',
  },
  [GrowthOperation.TeacherContext]: { title: 'Add Teacher Context', fields: [narrative('text', 'Your context')] },
  [GrowthOperation.Handover]: {
    title: 'Share Handover', action: 'Share handover', fields: [narrative('text', 'Summary for your current mentor')],
    prompt: 'Your current mentor will see only the handover text you enter here.',
  },
  [GrowthOperation.FollowUp]: {
    title: 'Record Follow-Up', fields: [narrative('text', 'Practice and outcome'),
      { name: 'date', label: 'Follow-up date', type: 'date', required: true }],
  },
  [GrowthOperation.Complete]: { title: 'Complete Goal', fields: [narrative('text', 'Closing reflection', false)], action: 'Complete goal' },
  [GrowthOperation.Defer]: { title: 'Defer Goal', fields: [narrative('text', 'Reason for deferral')], action: 'Defer goal' },
};

function availableActions(record: GrowthPlan): GrowthOperation[] {
  if (record.closed || record.status === GoalStatus.Completed || record.status === GoalStatus.Deferred) return [];
  if (record.isTeacher) {
    if (record.status === null || record.status === GoalStatus.Proposed) return [GrowthOperation.Propose];
    if (record.selfDirected) return [
      record.followedUpOn ? GrowthOperation.Complete : GrowthOperation.FollowUp, GrowthOperation.Defer,
    ];
    if (!record.observationShared) return record.followedUpOn
      ? [GrowthOperation.Complete, GrowthOperation.Defer] : [GrowthOperation.Defer];
    return [GrowthOperation.TeacherContext, ...(record.needsHandover ? [GrowthOperation.Handover] : []),
      record.followedUpOn ? GrowthOperation.Complete : GrowthOperation.FollowUp, GrowthOperation.Defer];
  }
  if (record.status === GoalStatus.Proposed) return [GrowthOperation.Agree];
  if (record.status !== GoalStatus.Agreed) return [];
  if (record.observationShared) return record.followedUpOn || record.needsHandover ? [] : [GrowthOperation.FollowUp];
  return [GrowthOperation.DraftObservation, ...(record.followUpDueOn ? [GrowthOperation.ShareObservation] : [])];
}

function editValues(operation: GrowthOperation, record: GrowthPlan): Record<string, string> {
  if (operation === GrowthOperation.Propose) return {
    text: record.goal ?? '', action: record.action ?? '', support: record.support ?? '', date: record.dueOn ?? '',
  };
  if (operation === GrowthOperation.DraftObservation) return {
    text: record.observationContext ?? '', action: record.nextAction ?? '', support: record.strength ?? '', date: record.followUpDueOn ?? '',
  };
  if (operation === GrowthOperation.TeacherContext) return { text: record.teacherContext ?? '' };
  return {};
}

export function GrowthTable(data: PilotTableData<GrowthPlan>) {
  return (
    <PilotTable
      title="Teacher growth goals"
      id="teacher-pilot-growth" columns={columns}
      empty="No coaching assignments are available in your scope."
      {...data}
    />
  );
}

export function TeacherPilotGrowth({ paused, owner }: { paused: boolean; owner: string }) {
  const [page, setPage] = useState(firstPilotPage);
  const [selected, setSelected] = useState<string>();
  const [operation, setOperation] = useState<GrowthOperation>();
  const query = useGetTeacherGrowthPlansQuery({ owner, ...page }, freshPilotQuery);
  const [write] = useWriteTeacherPilotMutation();
  if (query.isError) return <PilotQueryError error={query.error} retry={query.refetch} />;
  const rows = query.currentData?.items ?? [];
  const active = rows.find((row) => row.memberId === selected) ?? (rows.length === 1 ? rows[0] : undefined);
  const flow = operation == null ? undefined : workflows[operation];

  return (
    <Stack spacing={2}>
      <GrowthTable
        rows={rows} total={query.currentData?.totalCount ?? 0}
        page={page} setPage={setPage} loading={query.isFetching && !query.currentData}
        onRow={(row) => { setSelected(row.memberId); setOperation(undefined); }}
      />
      {active && (
        <Card variant="outlined">
          <CardContent>
            <Stack spacing={2}>
              <Typography variant="h6">{active.isTeacher ? 'My Growth Goal' : active.teacherName}</Typography>
              {active.selfDirected && <Alert severity="info">Self-directed goal. Record your follow-up before completing the goal.</Alert>}
              {active.needsHandover && !active.isTeacher && <Alert severity="info">The teacher can share a handover before you record follow-up.</Alert>}
              <PilotFacts items={[
                { label: 'School prompt', value: active.goalPrompt }, { label: 'શાળાનું માર્ગદર્શન', value: active.gujaratiPrompt },
                { label: 'Goal', value: active.goal }, { label: 'Practice to try', value: active.action },
                { label: 'Support needed', value: active.support }, { label: 'Teaching context', value: active.observationContext },
                { label: 'Observed strength', value: active.strength }, { label: 'Next action', value: active.nextAction },
                { label: 'Teacher context', value: active.teacherContext }, { label: 'Shared handover', value: active.handover },
                { label: 'Follow-up recorded', value: active.followedUpOn }, { label: 'Practice and outcome', value: active.followUp },
                { label: 'Closing reflection', value: active.closureReason },
              ]} />
              {!paused && (
                <Stack direction="row" gap={1} useFlexGap flexWrap="wrap">
                  {availableActions(active).map((item) => (
                    <Button key={item} variant="outlined" disabled={query.isFetching} onClick={() => setOperation(item)}>
                      {active.selfDirected && item === GrowthOperation.Propose ? 'Set growth goal' : workflows[item].action ?? workflows[item].title}
                    </Button>
                  ))}
                </Stack>
              )}
            </Stack>
          </CardContent>
        </Card>
      )}
      {!paused && active && flow && operation != null && (
        <PilotFormDialog
          key={`${active.memberId}:${operation}`}
          title={active.selfDirected && operation === GrowthOperation.Propose ? 'Set growth goal' : flow.title} fields={flow.fields} initial={editValues(operation, active)} submitLabel={flow.action}
          close={() => setOperation(undefined)}
          submit={(values, requestId) => write({
            owner,
            path: `/growth/${active.memberId}/transition`, method: 'POST',
            body: { requestId, expectedRevision: active.revision, mentorRevision: active.mentorRevision,
              operation, text: values.text, action: values.action, support: values.support, date: values.date || null },
          }).unwrap()}
        >
          {flow.prompt && <Alert severity="info">{flow.prompt}</Alert>}
        </PilotFormDialog>
      )}
    </Stack>
  );
}

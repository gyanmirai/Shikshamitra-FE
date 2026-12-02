'use client';

import type { CpdPeriod, CpdParticipant, CpdRosterResult } from 'src/redux/hr/school-cpd-api';

import { useState } from 'react';
import { CreditDomain, DeliveryMode } from 'src/redux/hr/teacher-performance-pilot-api';
import {
  Box, Alert, Stack, Button, Checkbox, MenuItem, TextField, Typography, FormControlLabel,
} from '@mui/material';
import {
  useSaveSchoolCpdMutation, useGetSchoolCpdParticipantsQuery, usePreviewSchoolCpdRosterMutation,
} from 'src/redux/hr/school-cpd-api';

import { pilotErrorMessage } from '../pilot/teacher-pilot-ui';
import { activityBody, formatPeriod, domainOptions, activityFields, booleanOptions } from './cpd-fields';

type Attendee = {
  participant: CpdParticipant; periodId: string; rosterEvidenceCoversAttendee: boolean;
  domain?: number; subjectSpecific?: boolean; dutyNominee: boolean;
  actualMinutes?: number; confirmDistinctEvent?: boolean;
};

const outcomeLabels: Record<string, string> = {
  ReadyToAttest: 'Ready to credit from signed roster',
  Attested: 'Credited from signed roster',
  PendingReview: 'Needs independent review',
  OutsidePopulation: 'Outside eligible staff or dates',
  PossibleDuplicate: 'Possible duplicate. Supply a distinct event reference and confirm for review.',
  Duplicate: 'Already recorded for this event.',
};

function dutyDate(value: string) {
  return value ? `${value}:00+05:30` : null;
}

export function CpdRoster({ owner, periods }: { owner: string; periods: CpdPeriod[] }) {
  const [schoolRun, setSchoolRun] = useState(true);
  const [periodId, setPeriodId] = useState('');
  const activePeriodId = periodId || periods[0]?.id || '';
  const [employeeId, setEmployeeId] = useState('');
  const [rosterCodes, setRosterCodes] = useState('');
  const [unmatchedCodes, setUnmatchedCodes] = useState<string[]>([]);
  const [defaultDomain, setDefaultDomain] = useState<number>();
  const [defaultSubject, setDefaultSubject] = useState<boolean>();
  const [fields, setFields] = useState<Record<string, string>>({ mode: String(DeliveryMode.InPerson) });
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [preview, setPreview] = useState<{ result: CpdRosterResult; key: string; requestId: string }>();
  const [result, setResult] = useState<CpdRosterResult>();
  const [failure, setFailure] = useState<unknown>();
  const [save, { isLoading: saving }] = useSaveSchoolCpdMutation();
  const [previewRoster, { isLoading: previewing }] = usePreviewSchoolCpdRosterMutation();
  const population = useGetSchoolCpdParticipantsQuery({ owner, periodId: activePeriodId }, { skip: !activePeriodId });
  const eligible = (population.currentData ?? []).filter((person) =>
    !attendees.some((row) => row.participant.employeeId === person.employeeId)
    && (!fields.completedOn || (person.startsOn <= fields.completedOn && person.endsOn >= fields.completedOn))
  );
  const updateField = (name: string, value: string) => setFields((current) => ({ ...current, [name]: value }));
  const updateAttendee = (id: string, values: Partial<Attendee>) => setAttendees((current) =>
    current.map((row) => row.participant.employeeId === id ? { ...row, ...values } : row));
  const nominationReference = fields.nominationReference?.trim() || null;
  const updateNominationReference = (value: string) => {
    if (value.trim()) {
      updateField('nominationReference', value);
      return;
    }
    setFields((current) => ({ ...current, nominationReference: value, dutyStartsAt: '', dutyEndsAt: '' }));
    setAttendees((current) => current.map((row) => row.dutyNominee ? { ...row, dutyNominee: false } : row));
  };
  const body = {
    ...activityBody(fields),
    schoolRun,
    nominationReference,
    dutyStartsAt: dutyDate(fields.dutyStartsAt),
    dutyEndsAt: dutyDate(fields.dutyEndsAt),
    attendees: attendees.map(({ participant, ...options }) => ({ employeeId: participant.employeeId, ...options })),
  };
  const key = JSON.stringify(body);
  const previewMatches = preview?.key === key;
  const makeAttendee = (participant: CpdParticipant): Attendee => ({
    participant, periodId: activePeriodId, rosterEvidenceCoversAttendee: schoolRun, dutyNominee: false,
    domain: periods.find((item) => item.id === activePeriodId)?.isCbse ? defaultDomain : undefined,
    subjectSpecific: defaultDomain === CreditDomain.KnowledgeAndPractice ? defaultSubject : undefined,
  });
  const addAttendee = () => {
    const participant = eligible.find((person) => person.employeeId === employeeId);
    if (!participant) return;
    setAttendees((current) => [...current, makeAttendee(participant)]);
    setEmployeeId('');
  };
  const addRosterCodes = () => {
    const codes = [...new Set(rosterCodes.split(/[\n,;\t]+/).map((code) => code.trim().toLowerCase()).filter(Boolean))];
    const existingCodes = new Set(attendees.map((row) => row.participant.code.toLowerCase()));
    const unmatched: string[] = [];
    const matched: Attendee[] = [];
    codes.filter((code) => !existingCodes.has(code)).forEach((code) => {
      const matches = eligible.filter((person) => person.code.toLowerCase() === code);
      if (matches.length !== 1 || matched.length + attendees.length >= 250) unmatched.push(code);
      else matched.push(makeAttendee(matches[0]));
    });
    setAttendees((current) => [...current, ...matched]);
    setUnmatchedCodes(unmatched);
    setRosterCodes(unmatched.join('\n'));
  };

  async function requestPreview() {
    setFailure(undefined);
    setResult(undefined);
    try {
      const requestId = previewMatches ? preview.requestId : crypto.randomUUID();
      const response = await previewRoster({ owner, body: { ...body, requestId } }).unwrap();
      setPreview({ result: response, key, requestId });
    } catch (error) {
      setFailure(error);
    }
  }

  async function confirm() {
    if (!previewMatches) return;
    setFailure(undefined);
    try {
      const response = await save({ owner, path: 'roster', body: { ...body, requestId: preview.requestId } }).unwrap();
      setResult(response as CpdRosterResult);
      setPreview(undefined);
    } catch (error) {
      setFailure(error);
    }
  }

  return (
    <Box component="form" onSubmit={(event) => { event.preventDefault(); requestPreview(); }}>
      <Stack spacing={2}>
        <Typography variant="h6" component="h2">Record training</Typography>
        <TextField select label="Entry type" value={schoolRun ? 'roster' : 'external'} onChange={(event) => {
          setSchoolRun(event.target.value === 'roster');
          setAttendees([]);
          setRosterCodes('');
          setUnmatchedCodes([]);
          setFields({ mode: String(DeliveryMode.InPerson) });
          setResult(undefined);
        }}>
          <MenuItem value="roster">School-run session</MenuItem>
          <MenuItem value="external">Outside training on behalf of staff</MenuItem>
        </TextField>
        <Stack sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' }, gap: 2 }}>
          {activityFields.filter((field) => !field.visible || field.visible(fields)).map((field) => (
            <TextField
              key={field.name} label={field.label} type={field.type} required={field.required}
              select={Boolean(field.options)} value={fields[field.name] ?? ''}
              onChange={(event) => updateField(field.name, event.target.value)}
              slotProps={{ inputLabel: { shrink: field.type === 'date' ? true : undefined }, htmlInput: { maxLength: field.maxLength } }}
            >
              {field.options?.filter((item) => !schoolRun || Number(item.value) !== DeliveryMode.Contribution)
                .map((item) => <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>)}
            </TextField>
          ))}
          <TextField label="Official-duty nomination reference" value={fields.nominationReference ?? ''}
            onChange={(event) => updateNominationReference(event.target.value)} />
          {nominationReference && (['dutyStartsAt', 'dutyEndsAt'] as const).map((field, index) => (
            <TextField key={field} label={index ? 'Duty ends (India time)' : 'Duty starts (India time)'} type="datetime-local"
              value={fields[field] ?? ''} required onChange={(event) => updateField(field, event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }} />
          ))}
        </Stack>
        <Stack direction={{ xs: 'column', md: 'row' }} gap={2}>
          <TextField select label="Reporting period" value={activePeriodId} fullWidth
            onChange={(event) => { setPeriodId(event.target.value); setEmployeeId(''); setUnmatchedCodes([]); }}>
            {periods.map((item) => <MenuItem key={item.id} value={item.id}>{formatPeriod(item)}</MenuItem>)}
          </TextField>
          <TextField select label="Eligible staff" fullWidth value={employeeId}
            onChange={(event) => setEmployeeId(event.target.value)} disabled={population.isFetching || !activePeriodId}>
            {eligible.map((item) => <MenuItem key={`${item.employeeId}/${item.startsOn}`} value={item.employeeId}>
              {item.name} · {item.code}
            </MenuItem>)}
          </TextField>
          <Button variant="outlined" sx={{ minWidth: 120 }}
            disabled={!employeeId || attendees.length >= 250 || (!schoolRun && !!attendees.length)} onClick={addAttendee}>
            Add attendee
          </Button>
        </Stack>
        {schoolRun && (
          <Stack spacing={1.5}>
            {periods.find((item) => item.id === activePeriodId)?.isCbse && (
              <Stack direction={{ xs: 'column', md: 'row' }} gap={1.5}>
                <TextField select fullWidth label="CPD domain for new attendees" value={defaultDomain ?? ''}
                  onChange={(event) => setDefaultDomain(event.target.value === '' ? undefined : Number(event.target.value))}>
                  <MenuItem value="">Set individually</MenuItem>
                  {domainOptions.map((item) => <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>)}
                </TextField>
                {defaultDomain === CreditDomain.KnowledgeAndPractice && (
                  <TextField select fullWidth label="Subject specific for new attendees"
                    value={defaultSubject === undefined ? '' : String(defaultSubject)}
                    onChange={(event) => setDefaultSubject(event.target.value === '' ? undefined : event.target.value === 'true')}>
                    <MenuItem value="">Set individually</MenuItem>
                    {booleanOptions.map((item) => <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>)}
                  </TextField>
                )}
              </Stack>
            )}
            <TextField label="Staff codes from the signed roster" multiline minRows={2} value={rosterCodes}
              onChange={(event) => setRosterCodes(event.target.value)}
              helperText="Paste one code per line, or separate codes with commas. Matches use the selected period." />
            <Button variant="outlined" sx={{ alignSelf: 'start' }} onClick={addRosterCodes}
              disabled={!activePeriodId || !rosterCodes.trim() || population.isFetching || attendees.length >= 250}>
              Add matched attendees
            </Button>
            {!!unmatchedCodes.length && <Alert severity="warning">
              {unmatchedCodes.length} code entries could not be added. Check the codes, selected period, dates and roster limit.
            </Alert>}
          </Stack>
        )}
        {population.isError && <Alert severity="error">Eligible staff could not be loaded.</Alert>}
        {attendees.map((attendee) => {
          const period = periods.find((item) => item.id === attendee.periodId);
          const id = attendee.participant.employeeId;
          return (
            <Stack key={id} direction={{ xs: 'column', md: 'row' }} alignItems={{ md: 'center' }} flexWrap="wrap" gap={1}
              sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}>
              <Typography sx={{ flexGrow: 1 }}>{attendee.participant.name} · {period?.boardName}</Typography>
              {schoolRun && <FormControlLabel label="On signed roster" control={
                <Checkbox checked={attendee.rosterEvidenceCoversAttendee}
                  onChange={(event) => updateAttendee(id, { rosterEvidenceCoversAttendee: event.target.checked })} />
              } />}
              {period?.isCbse && schoolRun && (
                <TextField select label="CPD domain" value={attendee.domain ?? ''} sx={{ minWidth: 180 }}
                  onChange={(event) => updateAttendee(id, { domain: Number(event.target.value) })}>
                  {domainOptions.map((item) => <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>)}
                </TextField>
              )}
              {attendee.domain === CreditDomain.KnowledgeAndPractice && (
                <TextField select label="Subject specific" sx={{ minWidth: 150 }}
                  value={attendee.subjectSpecific === undefined ? '' : String(attendee.subjectSpecific)}
                  onChange={(event) => updateAttendee(id, { subjectSpecific: event.target.value === 'true' })}>
                  {booleanOptions.map((item) => <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>)}
                </TextField>
              )}
              {schoolRun && (
                <TextField label="Attendee minutes" type="number" sx={{ minWidth: 135 }}
                  value={attendee.actualMinutes ?? ''} placeholder={fields.minutes}
                  slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: 1, max: Number(fields.minutes) || undefined } }}
                  onChange={(event) => updateAttendee(id, { actualMinutes: event.target.value ? Number(event.target.value) : undefined })} />
              )}
              {period?.isCbse && nominationReference && (
                <FormControlLabel label="Nominated for duty" control={<Checkbox checked={attendee.dutyNominee}
                  onChange={(event) => updateAttendee(id, { dutyNominee: event.target.checked })} />} />
              )}
              <Button onClick={() => setAttendees((current) => current.filter((row) => row.participant.employeeId !== id))}>
                Remove
              </Button>
            </Stack>
          );
        })}
        {failure !== undefined && <Alert severity="error">{pilotErrorMessage(failure)}</Alert>}
        {(result ?? (previewMatches ? preview.result : undefined))?.rows.map((item) => (
          <Alert key={item.employeeId} severity={item.status === 'Attested' ? 'success' : 'info'}>
            {attendees.find((value) => value.participant.employeeId === item.employeeId)?.participant.name}
            {' · '}{outcomeLabels[item.status] ?? item.status}
            {item.status === 'PossibleDuplicate' && (
              <Button size="small" disabled={!fields.sessionReference?.trim()}
                onClick={() => updateAttendee(item.employeeId, { confirmDistinctEvent: true })}>
                Send distinct event for review
              </Button>
            )}
          </Alert>
        ))}
        <Stack direction="row" gap={1}>
          <Button type="submit" variant="outlined" disabled={!attendees.length || saving} loading={previewing}>Preview roster</Button>
          <Button variant="contained" loading={saving} disabled={!previewMatches || previewing ||
            !preview.result.rows.some((row) => row.status === 'ReadyToAttest' || row.status === 'PendingReview')}
            onClick={() => confirm()}>Save eligible rows</Button>
        </Stack>
      </Stack>
    </Box>
  );
}

'use client';

import type { RootState } from 'src/redux/store';
import type { RecordsLegacyOverride } from 'src/redux/student/records/student-records-types';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { hasGrantedPermission } from 'src/utils/permissions';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  Alert, Button, Checkbox, DialogActions, FormControlLabel, LinearProgress, Stack, TextField, Typography,
} from '@mui/material';
import {
  useLazyGetStudentRecordsMigrationReviewQuery,
  useApproveStudentRecordsMigrationReviewChunkMutation,
} from 'src/redux/student/records/student-records-api';

import LegacyRecordEntry from './legacy-record-entry';

export default function HistoricalReviewActions() {
  const { permissions, user } = useSelector((state: RootState) => state.auth);
  const [open, setOpen] = useState<'historical' | 'migration' | null>(null);
  const canView = hasGrantedPermission(permissions, 'Students.Records.StudentList.View') &&
    hasGrantedPermission(permissions, 'Students.Records.Overrides.View');
  if (!canView) return null;
  const canApprove = hasGrantedPermission(permissions, 'Students.Records.Overrides.Add');
  const owner = user?.tenantid && user?.sub ? `${user.tenantid}:${user.sub}` : '';

  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
      <Typography variant="subtitle2" sx={{ flexGrow: 1 }}>Historical student records</Typography>
      <Button variant="outlined" onClick={() => setOpen('historical')}>Review requests</Button>
      {canApprove && owner && (
        <Button variant="contained" onClick={() => setOpen('migration')}>Review imported batch</Button>
      )}
      {open === 'historical' && <LegacyRecordEntry open onClose={() => setOpen(null)} />}
      {open === 'migration' && canApprove && owner && (
        <MigrationReviewDialog key={owner} owner={owner} onClose={() => setOpen(null)} />
      )}
    </Stack>
  );
}

function MigrationReviewDialog({ owner, onClose }: { owner: string; onClose: () => void }) {
  const reviewerId = owner.split(':')[1];
  const [fingerprint, setFingerprint] = useState('');
  const [expected, setExpected] = useState('');
  const [remarks, setRemarks] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [batch, setBatch] = useState<RecordsLegacyOverride[] | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState<{ severity: 'success' | 'error'; text: string } | null>(null);
  const [load, loadState] = useLazyGetStudentRecordsMigrationReviewQuery();
  const [approveChunk] = useApproveStudentRecordsMigrationReviewChunkMutation();
  const pending = batch?.filter(item => item.status === 'Pending') ?? [];
  const blocked = pending.filter(item => item.requestedByUserId === reviewerId || !item.concurrencyStamp);
  const alreadyApproved = batch?.filter(item => item.status === 'Approved').length ?? 0;
  const expectedCount = Number(expected);
  const matchingCount = batch?.length === expectedCount && expectedCount > 0;
  const uniqueRecords = batch && new Set(batch.map(item => item.evidenceReference)).size === batch.length;
  const validBatch = matchingCount && uniqueRecords && !blocked.length && pending.length + alreadyApproved === batch?.length;
  const canLoad = /^[a-f0-9]{64}$/i.test(fingerprint.trim()) && Number.isSafeInteger(expectedCount) && expectedCount > 0;

  const loadBatch = async () => {
    setBatch(null);
    setMessage(null);
    setConfirmed(false);
    setProgress(0);
    try {
      const result = await load({ fingerprint: fingerprint.trim().toLowerCase(), owner }).unwrap();
      setBatch(result);
    } catch {
      setMessage({ severity: 'error', text: 'Historical migration requests could not be loaded. Check your permissions and try again.' });
    }
  };

  const apply = async () => {
    if (!validBatch || !confirmed || remarks.trim().length < 10 || !pending.length || running) return;
    setRunning(true);
    setMessage(null);
    let approved = 0;
    try {
      for (let offset = 0; offset < pending.length; offset += 48) {
        const items = pending.slice(offset, offset + 48).map(({ id, concurrencyStamp, requestedByUserId }) => ({ id, concurrencyStamp, requestedByUserId }));
        const result = await approveChunk({ owner, items, remarks: remarks.trim() }).unwrap();
        approved += result.approved;
        setProgress(approved);
        if (result.failed) throw new Error('Some requests could not be approved');
      }
      setMessage({ severity: 'success', text: `${approved.toLocaleString()} historical requests approved. Refresh Student List and the dashboard.` });
      setBatch(null);
    } catch {
      setMessage({ severity: 'error', text: `${approved.toLocaleString()} requests approved before review paused. Reload the batch to resume the remaining requests.` });
      setBatch(null);
    } finally {
      setRunning(false);
      setConfirmed(false);
    }
  };

  return (
    <CustomDialog open handleClose={() => !running && onClose()} title="Review imported student records" hasForm={false} maxWidth="sm" disableClose={running}>
      <DialogScrollContent>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            Enter the CSV fingerprint and expected record count from the migration review report. Approve only after verifying the source data and its exceptions as an independent reviewer.
          </Typography>
          <TextField label="CSV SHA-256 fingerprint" value={fingerprint} disabled={running || loadState.isFetching} onChange={event => { setFingerprint(event.target.value); setBatch(null); setConfirmed(false); }} fullWidth />
          <TextField label="Expected student records" type="number" value={expected} disabled={running || loadState.isFetching} onChange={event => { setExpected(event.target.value); setConfirmed(false); }} fullWidth />
          <Button variant="outlined" disabled={!canLoad || running || loadState.isFetching} loading={loadState.isFetching} onClick={loadBatch}>Load migration batch</Button>
          {batch && (
            <Stack spacing={1}>
              <Typography variant="subtitle2">{batch.length.toLocaleString()} matching requests · {pending.length.toLocaleString()} pending · {alreadyApproved.toLocaleString()} approved</Typography>
              {!validBatch && <Alert severity="warning">Review the expected count, request versions, and independent-reviewer eligibility before continuing.</Alert>}
              <TextField label="Review remarks" value={remarks} disabled={running} onChange={event => setRemarks(event.target.value)} multiline minRows={2} inputProps={{ maxLength: 2000 }} fullWidth />
              <FormControlLabel control={<Checkbox checked={confirmed} disabled={running || !validBatch} onChange={event => setConfirmed(event.target.checked)} />} label="I reviewed the migration report and authorize these pending historical entries." />
              {running && <Stack spacing={0.5}><LinearProgress variant="determinate" value={pending.length ? (progress / pending.length) * 100 : 0} /><Typography variant="caption" role="status">{progress.toLocaleString()} of {pending.length.toLocaleString()} approved</Typography></Stack>}
            </Stack>
          )}
          {message && <Alert severity={message.severity}>{message.text}</Alert>}
        </Stack>
      </DialogScrollContent>
      <DialogActions>
        <Button disabled={running} onClick={onClose}>Close</Button>
        <Button variant="contained" disabled={running || !validBatch || !confirmed || remarks.trim().length < 10 || !pending.length} loading={running} onClick={apply}>Approve {pending.length.toLocaleString()} pending requests</Button>
      </DialogActions>
    </CustomDialog>
  );
}

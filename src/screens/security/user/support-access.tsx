import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { useState, useEffect, useCallback, useRef } from 'react';
import { sendPrivateRequest } from 'src/redux/user/authenticator';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Stack, Alert, Button, TextField, Typography, Divider } from '@mui/material';

type Grant = {
  id: string;
  operatorId: string;
  caseId: string;
  schoolId: string;
  expiresAtUtc: string;
  revokedAtUtc?: string | null;
  readCount: number;
};
type Result = { setupCompleted: boolean; academicStructureReady: boolean; expiresAtUtc: string };
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

export default function SupportAccess({ platform = false }: { platform?: boolean }) {
  const context = useSelector((s: RootState) => s.auth.sessionContext);
  const actor = useSelector((s: RootState) => s.auth.user);
  const [opened, setOpened] = useState('');
  if (!actor?.sub || !context) return null;
  const allowed = platform
    ? context.accountMode === 'host' &&
      !actor.tenantid &&
      context.tenantId === null &&
      context.canRequestSchoolDiagnostics === true
    : context.accountMode === 'tenant' &&
      !!actor.tenantid &&
      context.tenantId === actor.tenantid &&
      context.canManageSchoolDiagnostics === true;
  if (!allowed) return null;
  const owner = `${actor.tenantid ?? ''}:${actor.sub}`;
  return (
    <>
      <Button size="small" variant="outlined" onClick={() => setOpened(owner)}>
        Support access
      </Button>
      {opened === owner && (
        <AccessDialog
          key={owner}
          owner={owner}
          school={actor.tenantid || ''}
          close={() => setOpened('')}
        />
      )}
    </>
  );
}

function AccessDialog({
  owner,
  school,
  close,
}: {
  owner: string;
  school: string;
  close: () => void;
}) {
  const [caseId, setCase] = useState('');
  const [party, setParty] = useState('');
  const [ticket, setTicket] = useState('');
  const [issued, setIssued] = useState<{ operatorId: string; ticket: string }>();
  const [grants, setGrants] = useState<Grant[]>([]);
  const [result, setResult] = useState<Result & { id: string }>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [now, setNow] = useState(Date.now);
  const run = useCallback(
    async (task?: () => Promise<void>) => {
      if (pending.current) return;
      pending.current = true;
      setBusy(true);
      setError('');
      setResult(undefined);
      try {
        await task?.();
        const items = await sendPrivateRequest<Grant[]>(
          owner,
          school ? 'support-access/school' : 'support-access/mine'
        );
        setGrants(items.filter((g) => uuid.test(g.id) && (!school || g.schoolId === school)));
        setNow(Date.now());
      } catch {
        setGrants([]);
        setError(
          'Could not confirm access. Refresh the list and check your sign-in and case details.'
        );
      } finally {
        pending.current = false;
        setBusy(false);
      }
    },
    [owner, school]
  );

  useEffect(() => {
    const refresh = () => {
      run();
    };
    refresh();
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.removeEventListener('focus', refresh);
      window.clearInterval(timer);
    };
  }, [run]);

  useEffect(() => {
    if (!issued) return undefined;
    const timer = window.setTimeout(() => setIssued(undefined), 900000);
    return () => window.clearTimeout(timer);
  }, [issued]);

  const submit = () =>
    run(async () => {
      if (school) {
        await sendPrivateRequest(owner, 'support-access/approve', {
          caseId,
          operatorId: party,
          ticket,
        });
        setTicket('');
        setParty('');
        setCase('');
      } else {
        const request = await sendPrivateRequest<{ operatorId: string; ticket: string }>(
          owner,
          'support-access/request',
          { caseId, schoolId: party }
        );
        setIssued(request);
      }
    });

  return (
    <CustomDialog open title="Support access" maxWidth="sm" handleClose={close}>
      <DialogScrollContent>
        <Stack spacing={2} sx={{ p: 2, overflowWrap: 'anywhere' }}>
          <Typography variant="body2">
            Support can check whether setup is complete and the academic structure is ready. Each
            approval lasts 30 minutes and records every check. School records stay private.
          </Typography>
          {school && <Typography variant="body2">School ID {school}</Typography>}
          {error && <Alert severity="error">{error}</Alert>}
          {issued ? (
            <>
              <Alert severity="info">
                Send the operator ID and ticket to the school through the verified case channel
                within 15 minutes.
              </Alert>
              <Typography variant="body2">
                Case {caseId} · School {party} · Operator {issued.operatorId}
              </Typography>
              <TextField
                label="Approval ticket"
                value={issued.ticket}
                multiline
                maxRows={3}
                slotProps={{ input: { readOnly: true } }}
              />
              <Button onClick={() => setIssued(undefined)}>Clear ticket</Button>
            </>
          ) : (
            <>
              <TextField
                label="Case UUID"
                autoComplete="off"
                disabled={busy}
                value={caseId}
                onChange={(e) => setCase(e.target.value.trim())}
              />
              <TextField
                label={school ? 'Operator UUID' : 'School UUID'}
                autoComplete="off"
                disabled={busy}
                value={party}
                onChange={(e) => setParty(e.target.value.trim())}
              />
              {school && (
                <TextField
                  label="Approval ticket"
                  type="password"
                  autoComplete="off"
                  disabled={busy}
                  value={ticket}
                  onChange={(e) => setTicket(e.target.value.trim())}
                />
              )}
              <Button
                variant="contained"
                disabled={busy || !uuid.test(caseId) || !uuid.test(party) || (!!school && !ticket)}
                onClick={submit}
              >
                {school ? 'Approve 30 minutes of access' : 'Create approval ticket'}
              </Button>
            </>
          )}
          <Divider />
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <Typography variant="subtitle1">
              {school ? 'Access history' : 'Active approvals'}
            </Typography>
            <Button disabled={busy} onClick={() => run()}>
              Refresh
            </Button>
          </Stack>
          {!busy && !error && !grants.length && (
            <Typography variant="body2">No approvals to show.</Typography>
          )}
          {grants.map((g) => {
            const active = !g.revokedAtUtc && Date.parse(g.expiresAtUtc) > now;
            return (
              <Stack key={g.id} spacing={1}>
                <Typography variant="body2">Case {g.caseId}</Typography>
                <Typography variant="body2">
                  {school ? 'Operator' : 'School'} {school ? g.operatorId : g.schoolId}
                </Typography>
                <Typography variant="caption">
                  {g.revokedAtUtc ? 'Revoked' : active ? 'Expires' : 'Expired'}{' '}
                  {new Date(g.revokedAtUtc || g.expiresAtUtc).toLocaleString()} · Checks{' '}
                  {g.readCount}
                </Typography>
                {active && (
                  <Button
                    variant="outlined"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        if (school)
                          await sendPrivateRequest(owner, `support-access/${g.id}/revoke`, {});
                        else {
                          const data = await sendPrivateRequest<Result>(
                            owner,
                            `support-access/${g.id}/diagnostics`,
                            {}
                          );
                          setResult({ ...data, id: g.id });
                        }
                      })
                    }
                  >
                    {school ? 'Revoke access' : 'Check setup'}
                  </Button>
                )}
                {active &&
                  !busy &&
                  result?.id === g.id &&
                  Date.parse(result.expiresAtUtc) > now && (
                    <Alert severity="info">
                      {result.setupCompleted ? 'Setup complete.' : 'Setup incomplete.'}{' '}
                      {result.academicStructureReady
                        ? 'Academic structure ready.'
                        : 'Academic structure pending.'}
                    </Alert>
                  )}
              </Stack>
            );
          })}
        </Stack>
      </DialogScrollContent>
    </CustomDialog>
  );
}

'use client';

import type { RootState } from 'src/redux/store';
import type { ServiceMilestone } from 'src/redux/hr/staff-service-book-api';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import CustomDialog from 'src/components/customDialog';
import { hasGrantedPermission } from 'src/utils/permissions';
import { EmployeeStatusType } from 'src/enums/employee-status-type';
import { Box, Card, Chip, Alert, Stack, Button, Skeleton, Typography } from '@mui/material';
import { fetchProtectedPreview } from 'src/components/preview-document/fetch-protected-preview';
import {
  staffServiceBookPath,
  serviceMilestoneLabels,
  useGetStaffServiceBookQuery,
} from 'src/redux/hr/staff-service-book-api';

import ChangeStatusForm from './chnage-status-form';
import { StaffExitChecklist } from './staff-exit-checklist';
import { StaffFinalSettlement } from './staff-final-settlement';
import { StaffExitCorrections } from './staff-exit-corrections';
import { isTerminalEmployeeStatus } from './change-status-utils';
import StaffServiceMilestoneDialog from './staff-service-milestone-dialog';

const partSize = 500;
const pageSize = 25;
const pagesPerPart = partSize / pageSize;

export default function StaffServiceBook({ employeeId }: { employeeId: string }) {
  return <StaffServiceRecord key={employeeId} employeeId={employeeId} />;
}

function StaffServiceRecord({ employeeId }: { employeeId: string }) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canView = hasGrantedPermission(permissions, 'HR.Employee.EmployeeList.View');
  const canEdit = hasGrantedPermission(permissions, 'HR.Employee.EmployeeList.Edit');
  const [page, setPage] = useState(0);
  const offset = Math.floor(page / pagesPerPart) * partSize;
  const pageStart = (page % pagesPerPart) * pageSize;
  const [dialog, setDialog] = useState<ServiceMilestone | 'create' | 11 | 12 | null>(null);
  const [statusOpen, setStatusOpen] = useState(false);
  const [download, setDownload] = useState('');
  const [downloadError, setDownloadError] = useState('');
  const [inspectionOpen, setInspectionOpen] = useState(false);
  const result = useGetStaffServiceBookQuery(
    { employeeId, offset },
    { skip: !employeeId || !canView }
  );
  const book = result.currentData;
  const lastWorkingDay = book?.lastWorkingDay;
  const status = book?.staffStatus as keyof typeof EmployeeStatusType | undefined;
  const operationalStatus = status && EmployeeStatusType[status];
  const exited = typeof operationalStatus === 'number' && isTerminalEmployeeStatus(operationalStatus);
  const canChangeStatus = canEdit && typeof operationalStatus === 'number' && !exited;
  const path = `/api${staffServiceBookPath(employeeId)}`;

  const downloadFile = async (target: string, filename: string) => {
    if (download) return;
    setDownload(target);
    setDownloadError('');
    try {
      const blob = await fetchProtectedPreview(target, AbortSignal.timeout(30_000));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setDownloadError('Could not download this file. Check your access or try again.');
    } finally {
      setDownload('');
    }
  };

  if (!canView)
    return <Alert severity="info">You do not have access to the staff service book.</Alert>;
  if (result.isError)
    return (
      <Alert severity="error" action={<Button onClick={() => result.refetch()}>Retry</Button>}>
        The service book could not be loaded.
      </Alert>
    );
  if (!book) return <Skeleton variant="rounded" height={220} />;

  const pageEnd = Math.min(pageStart + pageSize, book.entries.length);
  const visibleEntries = book.entries.slice(pageStart, pageEnd);
  const hasNextPage = pageEnd < book.entries.length || book.hasMore;

  return (
    <Stack spacing={2} sx={{ p: { xs: 1, md: 2 } }}>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={2}>
        <Box>
          <Typography variant="h5">Service Book</Typography>
          <Typography variant="body2" color="text.secondary">
            Record milestones from the school’s signed paper service book.
          </Typography>
        </Box>
        <Stack direction="row" flexWrap="wrap" gap={1}>
          <Button variant="outlined" onClick={() => setInspectionOpen(true)}>
            Inspection summary
          </Button>
          {canChangeStatus && (
            <Button variant="outlined" onClick={() => setStatusOpen(true)}>
              Open Staff Status
            </Button>
          )}
          {canEdit && (
            <Button variant="contained" onClick={() => setDialog('create')}>
              Record milestone
            </Button>
          )}
        </Stack>
      </Stack>
      {downloadError && <Alert severity="error">{downloadError}</Alert>}
      {book.probationDueDate && (
        <Alert severity={book.probationDueDate < book.today ? 'warning' : 'info'}>
          {book.probationDueDate < book.today
            ? 'Probation decision overdue'
            : 'Probation decision due'}{' '}
          · {book.probationDueDate}
        </Alert>
      )}
      {(exited || lastWorkingDay) && (
        <Card variant="outlined" sx={{ p: 2 }}>
          <Stack spacing={1} alignItems="flex-start">
            <Typography variant="subtitle1">Exit and clearance</Typography>
            <Typography variant="body2">Recorded last working day · {lastWorkingDay || 'Unavailable'}</Typography>
            <Typography variant="body2">
              Saved staff status · {book.staffStatus || 'Unknown'}
              {book.statusEffectiveDate && ` (${book.statusEffectiveDate})`}
            </Typography>
            {((status !== 'Left' && status !== 'Retired') ||
              book.statusEffectiveDate !== lastWorkingDay) && (
              <Alert severity="warning">
                Review Staff Status. The saved status or effective date differs from the exit.
              </Alert>
            )}
          </Stack>
        </Card>
      )}
      {exited && (
        <StaffExitChecklist
          employeeId={employeeId}
          onReview={canEdit && lastWorkingDay && lastWorkingDay === book.statusEffectiveDate ? setDialog : undefined}
        />
      )}
      {exited && <StaffFinalSettlement employeeId={employeeId} employeeName={book.employeeName} />}
      <StaffExitCorrections
        employeeId={employeeId}
        employeeName={book.employeeName}
        exited={exited}
        lastDay={book.statusEffectiveDate}
        today={book.today}
      />
      {!book.entries.length && (
        <Alert severity="info">No service milestones have been recorded yet.</Alert>
      )}
      {visibleEntries.length > 0 && (page > 0 || hasNextPage) && (
        <Stack
          component="nav"
          aria-label="Service milestone pages"
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          flexWrap="wrap"
          gap={1}
        >
          <Typography variant="body2" color="text.secondary" role="status">
            Milestones {offset + pageStart + 1} to {offset + pageEnd}
          </Typography>
          <Stack direction="row" spacing={1}>
            <Button size="small" disabled={page === 0} onClick={() => setPage(page - 1)}>
              Previous page
            </Button>
            <Button size="small" disabled={!hasNextPage} onClick={() => setPage(page + 1)}>
              Next page
            </Button>
          </Stack>
        </Stack>
      )}
      {visibleEntries.map((entry) => (
        <Card component="article" key={entry.id} variant="outlined" sx={{ p: 2 }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 3fr) minmax(0, 2fr)' },
              gap: 2,
              overflowWrap: 'anywhere',
            }}
          >
            <Stack spacing={0.5}>
              <Stack direction="row" spacing={1} flexWrap="wrap" alignItems="center" useFlexGap>
                <Typography variant="subtitle1">{serviceMilestoneLabels[entry.type]}</Typography>
                {entry.historical && <Chip size="small" label="Historical" />}
                {entry.superseded && <Chip size="small" label="Superseded" />}
                {entry.correctsEntryId && <Chip size="small" label="Correction" />}
              </Stack>
              <Typography variant="body2">{entry.summary}</Typography>
              {entry.joiningDate && (
                <Typography variant="body2">Joining date · {entry.joiningDate}</Typography>
              )}
              {entry.employmentBasis && (
                <Typography variant="body2">Employment basis · {entry.employmentBasis}</Typography>
              )}
              {entry.roleOrPosting && (
                <Typography variant="body2">Role or posting · {entry.roleOrPosting}</Typography>
              )}
              {entry.noticeDays != null && (
                <Typography variant="body2">Agreed notice · {entry.noticeDays} days</Typography>
              )}
              {entry.correctionReason && (
                <Typography variant="body2">
                  Correction reason · {entry.correctionReason}
                </Typography>
              )}
            </Stack>
            <Stack spacing={0.5}>
              <Typography variant="body2" color="text.secondary">
                Effective · {entry.effectiveDate || 'Unknown'} · Recorded ·{' '}
                {entry.recordedAt.slice(0, 10)} · Authority · {entry.authority}
              </Typography>
              {entry.historicalPeriodStart && (
                <Typography variant="body2">
                  Prior employment start · {entry.historicalPeriodStart}
                </Typography>
              )}
              {entry.paperReference && (
                <Typography variant="body2">Paper reference · {entry.paperReference}</Typography>
              )}
              {!entry.documentVersionId && !entry.paperReference && (
                <Typography variant="body2" color="text.secondary">
                  {entry.evidenceUnavailable
                    ? 'Evidence unavailable'
                    : 'No evidence reference recorded'}
                </Typography>
              )}
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {entry.documentVersionId && (
                  <Button
                    size="small"
                    disabled={!!download}
                    onClick={() =>
                      downloadFile(
                        `${path}/evidence/${entry.documentVersionId}`,
                        entry.evidenceFileName || 'staff-evidence'
                      )
                    }
                  >
                    {entry.type === 10 ? 'Download issued document' : 'Download linked version'}
                  </Button>
                )}
                {canEdit && !entry.superseded && entry.type !== 13 && (
                  <Button size="small" onClick={() => setDialog(entry)}>
                    Correct
                  </Button>
                )}
              </Stack>
            </Stack>
          </Box>
        </Card>
      ))}
      {dialog && canEdit && (
        <StaffServiceMilestoneDialog
          employeeId={employeeId}
          original={typeof dialog === 'object' ? dialog : undefined}
          reviewType={typeof dialog === 'number' ? dialog : undefined}
          exited={exited}
          lastWorkingDay={lastWorkingDay ?? null}
          today={book.today}
          onClose={() => setDialog(null)}
        />
      )}
      {statusOpen && canChangeStatus && (
        <CustomDialog title="Change Status" open handleClose={() => setStatusOpen(false)}>
          {lastWorkingDay && (
            <Alert severity="info">
              Use the recorded last working day, {lastWorkingDay}, and a brief operational reason.
            </Alert>
          )}
          <ChangeStatusForm
            employeeId={employeeId}
            employeeName={book.employeeName}
            status={operationalStatus}
            lastWorkingDay={lastWorkingDay ?? undefined}
            awaitingRehireApproval={book.awaitingRehireApproval}
            handleClose={() => setStatusOpen(false)}
          />
        </CustomDialog>
      )}
      {inspectionOpen && (
        <CustomDialog
          title="Inspection summary"
          open
          hasForm={false}
          handleClose={() => setInspectionOpen(false)}
        >
          <Stack spacing={2} alignItems="flex-start">
            <Typography>
              {book.employeeName} · {book.staffCode}
            </Typography>
            <Typography variant="body2">
              Includes {book.entries.length}{' '}
              {book.entries.length === 1 ? 'milestone' : 'milestones'} from this part of the
              timeline with recorded evidence references. Download an individual scan from its
              milestone.
            </Typography>
            {downloadError && <Alert severity="error">{downloadError}</Alert>}
            <Button
              variant="contained"
              disabled={!!download}
              onClick={() =>
                downloadFile(`${path}/inspection?offset=${offset}`, 'staff-service-summary.pdf')
              }
            >
              Download PDF
            </Button>
          </Stack>
        </CustomDialog>
      )}
    </Stack>
  );
}

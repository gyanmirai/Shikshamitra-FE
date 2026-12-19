import { useRef, useState } from 'react';
import { LoadingButton } from '@mui/lab';
import { Iconify } from 'src/components/iconify';
import { useGetHrAuditEventsQuery } from 'src/redux/hr/hr-policy-api';
import { HrAuditValueView } from 'src/screens/hr/components/HrAuditValueView';
import { HrNotice, HrLoadingNotice } from 'src/screens/hr/components/hr-notice';
import { Box, Card, Chip, Alert, Stack, Drawer, Button, Divider, Typography } from '@mui/material';
import {
  toHrAuditLabel,
  formatHrAuditText,
  formatHrAuditActor,
  parseHrAuditContext,
  formatHrAuditDateTime,
} from 'src/utils/hr-audit-format';

import { DrawerHeader } from '../../policies/components/HRPolicySharedUI';

const PAYROLL_ACTIVITY_PAGE_SIZE = 20;

type Props = {
  academicYearId: string;
  month: string;
  monthLabel: string;
  canViewPayrollAudit: boolean;
  canInspectPayroll: boolean;
  inspectionGuidanceId?: string;
};

export function PayrollActivity({
  academicYearId,
  month,
  monthLabel,
  canViewPayrollAudit,
  canInspectPayroll,
  inspectionGuidanceId,
}: Props) {
  const [open, setOpen] = useState(false);
  const [auditPage, setAuditPage] = useState(0);
  const auditResultsRef = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);

  const audit = useGetHrAuditEventsQuery(
    {
      entityType: 'payroll_run',
      payrollMonth: month,
      academicYearId,
      skipCount: auditPage * PAYROLL_ACTIVITY_PAGE_SIZE,
      maxResultCount: PAYROLL_ACTIVITY_PAGE_SIZE,
    },
    {
      skip: !open || !month || !academicYearId || !canViewPayrollAudit,
      refetchOnMountOrArgChange: true,
    }
  );
  const payrollAuditEvents = audit.isError ? undefined : audit.currentData;

  return (
    <>
      {canViewPayrollAudit ? (
        <LoadingButton
          size="small"
          variant="outlined"
          disabled={!canInspectPayroll}
          aria-describedby={inspectionGuidanceId}
          aria-haspopup="dialog"
          aria-expanded={open}
          startIcon={<Iconify icon="solar:history-linear" />}
          onClick={() => {
            setAuditPage(0);
            setOpen(true);
          }}
        >
          Payroll activity
        </LoadingButton>
      ) : null}
      <Drawer
        anchor="right"
        open={open}
        onClose={close}
        slotProps={{
          paper: {
            'aria-label': 'Payroll Activity',
            sx: { width: { xs: '100%', sm: 'min(760px, 92vw)' } },
          },
        }}
      >
        <Stack sx={{ height: '100%', minHeight: 0 }}>
          <DrawerHeader
            title="Payroll Activity"
            subtitle={monthLabel}
            helpText="See who reviewed, removed reviews, or locked payroll this month."
            onClose={close}
          />

          <Divider />
          <Stack
            spacing={1}
            sx={{ p: 2, flex: 1, minHeight: 0, overflow: 'auto' }}
            ref={auditResultsRef}
            tabIndex={-1}
            aria-busy={audit.isFetching}
          >
            {!canViewPayrollAudit ? (
              <Alert severity="warning">
                You do not have permission to view payroll audit events.
              </Alert>
            ) : audit.isError ? (
              <Alert
                severity="error"
                action={
                  <Button size="small" onClick={() => audit.refetch()}>
                    Retry
                  </Button>
                }
              >
                {audit.error && 'status' in audit.error && audit.error.status === 403
                  ? 'Payroll activity requires school-wide HR access.'
                  : 'Payroll activity could not be loaded.'}
              </Alert>
            ) : audit.isFetching && !payrollAuditEvents ? (
              <HrLoadingNotice>Loading payroll activity...</HrLoadingNotice>
            ) : payrollAuditEvents?.items?.length ? (
              payrollAuditEvents.items.map((event) => {
                const context = parseHrAuditContext(event.contextJson);
                return (
                  <Card key={event.id} variant="outlined" sx={{ p: 1.25 }}>
                    <Stack spacing={0.75}>
                      <Stack
                        direction="row"
                        spacing={1}
                        alignItems="center"
                        flexWrap="wrap"
                        useFlexGap
                      >
                        <Chip
                          size="small"
                          label={event.actionLabel || toHrAuditLabel(event.action)}
                          variant="outlined"
                        />
                        <Typography variant="caption" color="text.secondary">
                          {formatHrAuditDateTime(event.occurredAt, event.occurredAtDisplay)}
                        </Typography>
                      </Stack>
                      <Typography variant="body2" fontWeight={600}>
                        {formatHrAuditText(event.summary)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Actor:{' '}
                        {formatHrAuditActor(
                          event.actorDisplayName ||
                            event.actorNameSnapshot ||
                            event.actorUserId,
                          'System'
                        )}
                      </Typography>
                      {context ? (
                        <Stack spacing={0.75}>
                          {Object.entries(context)
                            .slice(0, 8)
                            .map(([key, value]) => (
                              <Box
                                key={key}
                                sx={{
                                  p: 0.75,
                                  border: '1px solid',
                                  borderColor: 'divider',
                                  borderRadius: 1,
                                }}
                              >
                                <HrAuditValueView
                                  value={value}
                                  label={toHrAuditLabel(key)}
                                  dense
                                />
                              </Box>
                            ))}
                        </Stack>
                      ) : null}
                    </Stack>
                  </Card>
                );
              })
            ) : (
              <HrNotice severity="info">
                No payroll activity has been recorded for this month.
              </HrNotice>
            )}
          </Stack>
          {Boolean(
            payrollAuditEvents?.totalCount &&
            (payrollAuditEvents.totalCount > PAYROLL_ACTIVITY_PAGE_SIZE || auditPage > 0)
          ) && (
            <Stack
              direction="row"
              spacing={1}
              justifyContent="flex-end"
              alignItems="center"
              sx={{ p: 2 }}
            >
              <Button
                size="small"
                disabled={auditPage === 0 || audit.isFetching}
                onClick={() => {
                  auditResultsRef.current?.focus();
                  setAuditPage(auditPage - 1);
                }}
              >
                Previous
              </Button>
              <Typography variant="caption">Page {auditPage + 1}</Typography>
              <Button
                size="small"
                disabled={
                  audit.isFetching ||
                  (auditPage + 1) * PAYROLL_ACTIVITY_PAGE_SIZE >=
                    (payrollAuditEvents?.totalCount ?? 0)
                }
                onClick={() => {
                  auditResultsRef.current?.focus();
                  setAuditPage(auditPage + 1);
                }}
              >
                Next
              </Button>
            </Stack>
          )}
        </Stack>
      </Drawer>
    </>
  );
}

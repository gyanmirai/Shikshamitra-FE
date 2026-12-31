import dayjs from 'dayjs';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { TransportStatus } from 'src/enums/trasnport-status';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Grid, Alert, Stack, Button, Skeleton, Typography } from '@mui/material';
import StudentIdentityCard from 'src/screens/student/components/student-identity-card';
import {
  useGetRouteStopDataQuery,
  useRetryTransportRequestFinanceMutation,
} from 'src/redux/transport/vehicle-management/routeStopApi';

import { formatFare, serviceLabel } from '../request-fare';
import {
  normalizeService,
  requestStatusColor,
  requestStatusLabel,
  requestErrorMessage,
} from '../../request-workflow';

import type { ITransportApplicationPayload } from '../../type';

type Props = {
  academicYearId: string;
  request: ITransportApplicationPayload;
  showFinanceDetails?: boolean;
  canRetryFinance?: boolean;
};

const displayDate = (value?: string | null) =>
  value ? dayjs(value).format('DD/MM/YYYY') : undefined;

const financeStatusLabels: Record<string, string> = {
  farepending: 'Fare pending',
  pending: 'Finance update pending',
  applied: 'Applied to Finance',
  actionrequired: 'Finance action required',
};

function Details({ items }: { items: [string, string | null | undefined][] }) {
  return (
    <Grid component="dl" container spacing={2} sx={{ m: 0 }}>
      {items.map(([label, value]) => (
        <Grid key={label} size={{ xs: 12, sm: 6 }}>
          <Typography component="dt" variant="caption" color="text.secondary">
            {label}
          </Typography>
          <Typography
            component="dd"
            variant="body2"
            sx={{ m: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
          >
            {value || '—'}
          </Typography>
        </Grid>
      ))}
    </Grid>
  );
}

export default function TransportApplicationDetail({
  academicYearId,
  request,
  showFinanceDetails = true,
  canRetryFinance = true,
}: Props) {
  const query = useGetRouteStopDataQuery(
    { applicationId: request.id, academicYearId },
    { skip: !request.id }
  );
  const [retryFinance, financeMutation] = useRetryTransportRequestFinanceMutation();
  const detail: ITransportApplicationPayload | undefined = query.currentData;
  const record = { ...request, ...detail };
  const financeStatus = String(record.financeSyncStatus ?? '')
    .replace(/\s/g, '')
    .toLowerCase();
  const allowsFinanceRetry =
    canRetryFinance && (financeStatus === 'farepending' || financeStatus === 'actionrequired');
  const fare = record.estimatedFeeAmount ?? record.feeAmount;
  const retry = async () => {
    if (!request.id) return;
    try {
      const result = await retryFinance({ applicationId: request.id, academicYearId }).unwrap();
      const status = String(result?.financeSyncStatus ?? '').toLowerCase();
      if (status === 'applied')
        shikshaMitraToast.success({ message: 'The transport fee was applied to Finance.' });
      else
        shikshaMitraToast.info({ message: 'Finance sync retried. Check the current fee status.' });
    } catch (error) {
      shikshaMitraToast.error({
        message: requestErrorMessage(error, 'Could not retry the Finance update.'),
      });
    }
  };

  return (
    <Stack spacing={2} sx={{ flex: 1, minHeight: 0, px: 1, pb: 2, overflowY: 'auto' }}>
      <StudentIdentityCard
        name={record.name}
        studentId={record.studentId}
        hasPhoto={Boolean(record.photoUrl || record.avatarUrl)}
        ariaLabel="Transport request member"
        metadata={[
          record.memberType === 1 ? record.role || 'Employee' : 'Student',
          [record.class, record.division].filter(Boolean).join(' '),
          record.grNo,
        ]
          .filter(Boolean)
          .join(' · ')}
        actions={
          <Label color={requestStatusColor(record.status)}>
            {requestStatusLabel(record.status)}
          </Label>
        }
      />
      {query.isFetching && !detail && (
        <Skeleton variant="rounded" height={160} aria-label="Loading request details" />
      )}
      {query.isError && (
        <Alert
          severity="error"
          action={
            <Button size="small" color="inherit" onClick={() => query.refetch()}>
              Retry
            </Button>
          }
        >
          Could not load the full request details.
        </Alert>
      )}
      {detail && (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: showFinanceDetails ? 8 : 12 }}>
            <Stack spacing={2}>
              <FormSectionCard title="Request Details" icon={GlobalIcons.admissionDetails}>
                <Details
                  items={[
                    ['Service', serviceLabel(normalizeService(record.pickupType))],
                    ['Route', record.assignedRouteName || record.preferredRouteName],
                    ['Requested start date', displayDate(record.requestedStartDate)],
                    ['Effective start date', displayDate(record.effectiveStartDate)],
                    [
                      'Pickup stop',
                      record.assignedPickupStopName ||
                        record.requestedPickupStopName ||
                        (normalizeService(record.pickupType) !== 'drop'
                          ? record.assignedStopName || record.requestedStopName
                          : undefined),
                    ],
                    [
                      'Drop stop',
                      record.assignedDropStopName ||
                        record.requestedDropStopName ||
                        (normalizeService(record.pickupType) !== 'pickup'
                          ? record.assignedStopName || record.requestedStopName
                          : undefined),
                    ],
                    ['Landmark', record.landmark],
                    ['Area or locality', record.areaLocality],
                    ['Address', record.addressLine1],
                    [
                      record.applicationType === 2 ? 'Transfer reason' : 'Notes',
                      record.description,
                    ],
                    ...(record.applicationType === 2
                      ? [
                          [
                            'Parent confirmation',
                            record.parentConfirmationMethod === 'InPerson'
                              ? 'In person'
                              : record.parentConfirmationMethod || 'Pending',
                          ] as [string, string],
                        ]
                      : []),
                  ]}
                />
              </FormSectionCard>
              <FormSectionCard title="Request History" icon={GlobalIcons.calendar}>
                <Details
                  items={[
                    ['Received', displayDate(record.creationTime)],
                    ['Last reviewed', displayDate(record.reviewedAt)],
                    ['Status', requestStatusLabel(record.status)],
                    ['Review notes', record.statusRemarks],
                  ]}
                />
              </FormSectionCard>
            </Stack>
          </Grid>
          {showFinanceDetails && (
            <Grid size={{ xs: 12, md: 4 }}>
              <FormSectionCard title="Transport Fare" icon={GlobalIcons.transportFare}>
                <Typography variant="h6">
                  {fare == null ? 'Fare pending' : formatFare(fare)}
                </Typography>
                {record.status === TransportStatus.Approve &&
                  financeStatusLabels[financeStatus] && (
                    <Box>
                      <Typography variant="subtitle2">
                        {financeStatusLabels[financeStatus]}
                      </Typography>
                      {record.financeSyncReason && (
                        <Typography variant="body2" color="text.secondary">
                          {record.financeSyncReason}
                        </Typography>
                      )}
                      {allowsFinanceRetry && (
                        <Button
                          size="small"
                          variant="outlined"
                          color="inherit"
                          startIcon={<Iconify icon={GlobalIcons.resetIcon} />}
                          loading={financeMutation.isLoading}
                          onClick={retry}
                          sx={{ mt: 1 }}
                        >
                          Retry Finance update
                        </Button>
                      )}
                    </Box>
                  )}
              </FormSectionCard>
            </Grid>
          )}
        </Grid>
      )}
    </Stack>
  );
}


import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatNumber } from 'src/utils/formate_number';
import { Stack, Button, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';

import { TransportFields, TransportStatus } from './transport-detail-fields';

import type { StudentTransportFeeView } from './types';

export function TransportFeeCard({
  fee,
  estimated = false,
  onViewFee,
}: {
  fee: StudentTransportFeeView;
  estimated?: boolean;
  onViewFee?: () => void;
}) {
  const hasAmount = typeof fee.amount === 'number' && Number.isFinite(fee.amount);
  return (
    <FormSectionCard
      title={estimated ? 'Estimated Fare' : 'Transport Fee'}
      icon={GlobalIcons.transportFare}
      descriptionTooltip={
        estimated
          ? 'The fare estimate for the requested service. Approval confirms the applicable fare and billing details.'
          : 'The transport fare and billing details associated with the student assignment.'
      }
      action={estimated ? <Label color="default">Estimated</Label> : undefined}
      sx={{ minWidth: 0, containerType: 'inline-size' }}
    >
      <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
        <Typography variant="h6">
          {hasAmount
            ? formatNumber(fee.amount!, 'INR')
            : estimated
              ? 'Estimate unavailable'
              : 'Fare unavailable'}
        </Typography>
        {hasAmount && fee.period && (
          <Typography variant="body2" color="text.secondary">
            / {fee.period}
          </Typography>
        )}
        {fee.model && <Label>{fee.model}</Label>}
      </Stack>
      {estimated ? (
        <Typography variant="body2" color="text.secondary">
          Final fare is confirmed during approval.
        </Typography>
      ) : (
        <>
          {(fee.effectiveFrom || fee.financeStatus) && (
            <TransportFields
              fields={[
                ...(fee.effectiveFrom
                  ? [{ label: 'Effective from', value: fee.effectiveFrom }]
                  : []),
                ...(fee.financeStatus
                  ? [
                      {
                        label: 'Finance status',
                        value: <TransportStatus status={fee.financeStatus} />,
                      },
                    ]
                  : []),
              ]}
            />
          )}
          {onViewFee && (
            <Stack direction="row" justifyContent="flex-end">
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                onClick={onViewFee}
                endIcon={<Iconify icon={GlobalIcons.arrowRight} width={16} />}
              >
                View fee details
              </Button>
            </Stack>
          )}
        </>
      )}
    </FormSectionCard>
  );
}

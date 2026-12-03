import type { ReactNode } from 'react';
import type {
  ConcessionEligibleDueFee,
  ConcessionRequestPreview,
} from 'src/redux/finance/ConcessionManagement/types';

import { useId, useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatNumber } from 'src/utils/formate_number';
import { Box, Stack, Button, Divider, Typography } from '@mui/material';
import { DetailField } from 'src/screens/finance/components/detail-view';
import { FormSectionCard, FormSectionHeader } from 'src/components/form-section-card';

import ConcessionImpactSummary from './ConcessionImpactSummary';
import { concessionInstallmentLabel } from './concessionInstallmentLabel';
import ConcessionFeeHeadSelection, {
  type ConcessionSelectableFeeHead,
} from './ConcessionFeeHeadSelection';

type Props = {
  policyFields: ReactNode;
  policyRetryAction?: ReactNode;
  feeHeads: ConcessionSelectableFeeHead[];
  installments: ConcessionEligibleDueFee[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  preview?: ConcessionRequestPreview | null;
  loading?: boolean;
  feeSelectionMessage?: ReactNode;
  valueFields?: ReactNode;
  allowance?: ReactNode;
  renderFeeValueFields?: (feeHeadId: string, breakdownFooter: ReactNode) => ReactNode;
  documents?: ReactNode;
};

export default function ConcessionRequestWorkspace({
  policyFields,
  policyRetryAction,
  feeHeads,
  installments,
  selectedIds,
  onToggle,
  preview,
  loading = false,
  feeSelectionMessage,
  valueFields,
  allowance,
  renderFeeValueFields,
  documents,
}: Props) {
  const detailsId = useId();
  const [openFeeId, setOpenFeeId] = useState<string | null>();
  const expandedId =
    openFeeId === undefined
      ? feeHeads.find((head) => selectedIds.includes(head.feeHeadId))?.feeHeadId
      : openFeeId;

  const expandFee = (id: string) => {
    if (expandedId === id) {
      setOpenFeeId(null);
      return;
    }
    setOpenFeeId(id);
    // Opening an editable fee starts its draft; policy-set fees still require explicit inclusion.
    if (renderFeeValueFields && !selectedIds.includes(id)) onToggle(id);
  };

  const renderFeeFacts = (head: ConcessionSelectableFeeHead, lines: ConcessionEligibleDueFee[]) => {
    const result = selectedIds.includes(head.feeHeadId)
      ? preview?.feeHeadConcessions.find((item) => item.feeHeadId === head.feeHeadId)
      : undefined;

    return (
      <>
        <Divider />
        <Box
          aria-busy={loading}
          sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1 }}
        >
          {[
            {
              label: 'Original fee',
              value: lines.length
                ? formatNumber(
                    lines.reduce((total, line) => total + line.originalAmount, 0),
                    'INR'
                  )
                : '—',
            },
            {
              label: 'Already paid',
              value: lines.length
                ? formatNumber(
                    lines.reduce((total, line) => total + line.paidAmount, 0),
                    'INR'
                  )
                : '—',
            },
            {
              label: 'Concession',
              value: result ? `−${formatNumber(result.discountAmount, 'INR')}` : '—',
            },
          ].map((item) => (
            <DetailField key={item.label} label={item.label} value={item.value} />
          ))}
        </Box>
      </>
    );
  };

  const renderFeeDetails = (head: ConcessionSelectableFeeHead, included: boolean) => {
    const lines = installments.filter((line) => line.feeHeadId === head.feeHeadId);
    const feeAction = !renderFeeValueFields && (
      <Button
        type="button"
        size="small"
        color="inherit"
        variant="outlined"
        sx={{ flexShrink: 0 }}
        startIcon={
          <Iconify
            icon={included ? GlobalIcons.cancel : GlobalIcons.addIcon}
            width={18}
            aria-hidden
          />
        }
        onClick={() => onToggle(head.feeHeadId)}
      >
        {included ? 'Remove fee' : 'Include fee'}
      </Button>
    );

    return (
      <Stack spacing={1.25} sx={{ minWidth: 0, color: 'text.primary' }}>
        {included && renderFeeValueFields ? (
          <>
            <FormSectionHeader
              title="Enter the Concession"
              titleTypographyProps={{ component: 'h3', variant: 'subtitle1', fontWeight: 600 }}
              icon={GlobalIcons.edit}
              iconContainerSize={28}
              descriptionTooltip="Enter a value by installment or apply a bulk action to checked installments."
              action={expandedId === head.feeHeadId && allowance}
              actionFullWidthOnMobile
            />
            {renderFeeValueFields(head.feeHeadId, renderFeeFacts(head, lines))}
          </>
        ) : (
          <Stack spacing={0.75}>
            {feeAction && <Box sx={{ alignSelf: 'flex-end' }}>{feeAction}</Box>}
            {lines.length > 0 && (
              <Stack
                component="ul"
                aria-label={`${head.feeHeadName} installments`}
                spacing={0.5}
                sx={{ m: 0, p: 0, listStyle: 'none' }}
              >
                {lines.map((line) => (
                  <Stack
                    component="li"
                    direction="row"
                    justifyContent="space-between"
                    gap={1}
                    key={line.dueFeeId}
                  >
                    <Typography variant="body2">
                      {concessionInstallmentLabel(line.installmentLabel, line.year)}
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}
                    >
                      {formatNumber(line.eligibleConcessionAmount, 'INR')}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            )}
            {renderFeeFacts(head, lines)}
          </Stack>
        )}
      </Stack>
    );
  };

  return (
    <Box sx={{ minWidth: 0, containerType: 'inline-size', containerName: 'concession-details' }}>
      <Stack spacing={1}>
        <FormSectionCard
          title="Concession Details"
          titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
          icon={GlobalIcons.receiptIcon}
          iconContainerSize={28}
          contentSpacing={1}
          descriptionTooltip="Select a policy, concession type and eligible fees. Enter installment values when the policy allows them."
          action={policyRetryAction}
          sx={{ p: { xs: 1.25, sm: 1.25 }, minWidth: 0, bgcolor: 'background.paper' }}
        >
          {policyFields}
        </FormSectionCard>
        <Box
          sx={{
            display: 'grid',
            minWidth: 0,
            alignItems: 'start',
            gap: 1,
            gridTemplateColumns: 'minmax(0, 1fr)',
            '@container concession-details (min-width: 850px)': {
              gridTemplateColumns: 'minmax(0, 1fr) 280px',
            },
          }}
        >
          <Stack spacing={1} sx={{ minWidth: 0 }}>
            <FormSectionCard
              title="Choose Eligible Fees"
              titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
              icon={GlobalIcons.receiptIcon}
              iconContainerSize={28}
              contentSpacing={1}
              descriptionTooltip="Open each fee to see its installments and enter a concession when the policy allows it."
              action={
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="flex-end"
                  flexWrap="wrap"
                  gap={1}
                >
                  <Label color="default">
                    {selectedIds.length} selected fee{selectedIds.length === 1 ? '' : 's'}
                  </Label>
                  <Typography variant="caption" color="text.secondary">
                    {feeHeads.length} fee{feeHeads.length === 1 ? '' : 's'} available
                  </Typography>
                </Stack>
              }
              sx={{ p: { xs: 1.25, sm: 1.25 }, minWidth: 0, bgcolor: 'background.paper' }}
            >
              <Box>
                {feeSelectionMessage || (
                  <ConcessionFeeHeadSelection
                    feeHeads={feeHeads}
                    installments={installments}
                    selectedIds={selectedIds}
                    detailsId={detailsId}
                    expandedId={expandedId}
                    renderDetails={renderFeeDetails}
                    onExpand={expandFee}
                  />
                )}
              </Box>
              {valueFields}
            </FormSectionCard>
          </Stack>
          <Stack
            component="aside"
            aria-label={
              documents ? 'Concession impact and supporting documents' : 'Concession impact'
            }
            spacing={1}
            sx={{
              minWidth: 0,
              '@container concession-details (min-width: 850px)': { position: 'sticky', top: 0 },
            }}
          >
            <ConcessionImpactSummary
              preview={preview}
              selectedFeeHeadCount={selectedIds.length}
              loading={loading}
            />
            {documents && (
              <FormSectionCard
                title="Supporting Documents"
                titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
                icon={GlobalIcons.doc}
                iconContainerSize={28}
                contentSpacing={1}
                sx={{ p: { xs: 1.25, sm: 1.25 }, bgcolor: 'background.paper' }}
                descriptionTooltip="Review accepted file formats and size limits using the info icon beside each document."
              >
                {documents}
              </FormSectionCard>
            )}
          </Stack>
        </Box>
      </Stack>
    </Box>
  );
}

import type { ReactNode } from 'react';
import type {
  ConcessionEligibleDueFee,
  ConcessionEligibleFeeHead,
} from 'src/redux/finance/ConcessionManagement/types';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatNumber } from 'src/utils/formate_number';
import CustomAccordion from 'src/components/custom-accordian';
import { Stack, Typography, AccordionSummary } from '@mui/material';
import { DetailField } from 'src/screens/finance/components/detail-view';

export type ConcessionSelectableFeeHead = Pick<
  ConcessionEligibleFeeHead,
  'feeHeadId' | 'feeHeadName'
> & { amount: number };

export default function ConcessionFeeHeadSelection({
  feeHeads,
  installments,
  selectedIds,
  expandedId,
  onExpand,
  detailsId,
  renderDetails,
}: {
  feeHeads: ConcessionSelectableFeeHead[];
  installments: ConcessionEligibleDueFee[];
  selectedIds: string[];
  expandedId?: string | null;
  onExpand: (id: string) => void;
  detailsId: string;
  renderDetails: (head: ConcessionSelectableFeeHead, included: boolean) => ReactNode;
}) {
  return (
    <Stack
      component="ul"
      aria-label="Eligible fee heads"
      spacing={0.75}
      sx={{ m: 0, p: 0, listStyle: 'none' }}
    >
      {feeHeads.map((head) => {
        const count = installments.filter((line) => line.feeHeadId === head.feeHeadId).length;
        const included = selectedIds.includes(head.feeHeadId);
        const headDetailsId = `${detailsId}-${head.feeHeadId}`;
        return (
          <Stack
            component="li"
            key={head.feeHeadId}
            sx={{
              border: 1,
              borderColor: 'divider',
              borderRadius: 1.5,
              overflow: 'hidden',
              minWidth: 0,
              '& > .MuiAccordion-root': { m: 0, borderRadius: 0 },
            }}
          >
            <CustomAccordion
              title={head.feeHeadName}
              expanded={expandedId === head.feeHeadId}
              onChange={() => onExpand(head.feeHeadId)}
              summary={
                <AccordionSummary
                  id={`${headDetailsId}-toggle`}
                  aria-controls={headDetailsId}
                  aria-label={head.feeHeadName}
                  aria-describedby={included ? `${headDetailsId}-included` : undefined}
                  expandIcon={<Iconify icon={GlobalIcons.expandMore} width={18} />}
                  sx={{
                    px: 1.25,
                    minHeight: 44,
                    '&.Mui-expanded': { minHeight: 44, borderBottom: 1, borderColor: 'divider' },
                    '& .MuiAccordionSummary-content, & .MuiAccordionSummary-content.Mui-expanded': {
                      my: 0.75,
                      minWidth: 0,
                    },
                    '& .MuiAccordionSummary-expandIconWrapper': { ml: 1 },
                  }}
                >
                  <Stack direction="row" alignItems="center" gap={1} sx={{ width: 1, minWidth: 0 }}>
                    <Stack sx={{ minWidth: 0, flex: 1 }}>
                      <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.5}>
                        <Typography
                          component="span"
                          variant="body2"
                          color="text.primary"
                          sx={{ overflowWrap: 'anywhere' }}
                        >
                          {head.feeHeadName}
                        </Typography>
                        {included && (
                          <Label id={`${headDetailsId}-included`} color="default">
                            Included
                          </Label>
                        )}
                      </Stack>
                      <Typography component="span" variant="caption" color="text.secondary">
                        {count} installment{count === 1 ? '' : 's'}
                      </Typography>
                    </Stack>
                    <Stack sx={{ flexShrink: 0, textAlign: 'right' }}>
                      <DetailField
                        label="Eligible amount"
                        value={formatNumber(head.amount, 'INR')}
                      />
                    </Stack>
                  </Stack>
                </AccordionSummary>
              }
              content={renderDetails(head, included)}
            />
          </Stack>
        );
      })}
    </Stack>
  );
}

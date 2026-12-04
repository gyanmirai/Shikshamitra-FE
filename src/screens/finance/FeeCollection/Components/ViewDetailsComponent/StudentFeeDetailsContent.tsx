import type { StudentFeeDetailsDto } from 'src/redux/feeCollection/feeCollection';

import { useId } from 'react';
import { useTabs } from 'src/hooks/use-tabs';
import { Iconify } from 'src/components/iconify';
import { Box, Tab, Card, Stack } from '@mui/material';
import { CustomTabs } from 'src/components/custom-tabs';
import { formatNumber } from 'src/utils/formate_number';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { DetailGrid, DetailField } from 'src/screens/finance/components/detail-view';

import PaymentHistory from './PaymentHistory';
import FeeOverview from './FeeOverviewDetails';
import ConcessionsCard from './concessionDetails';
import { FeeTermsTable } from './FeeTermsViewDetails';
import { StudentFeesSummaryView } from './StudentFeesSummaryView';

export function StudentFeeDetailsContent({ details }: { details: StudentFeeDetailsDto }) {
  const id = useId();
  const { value: selected, setValue: setSelected, onChange } = useTabs('fee-heads');
  const { student, feeOverview: overview, payments, concessions, charges, feeHeads = [] } = details;
  const adjustedHeads = feeHeads.filter((head) => head.adjustmentCreditAmount > 0);
  const adjustmentTotal = overview?.adjustmentCreditAmount ?? 0;

  const tabs = [
    {
      value: 'fee-heads',
      label: 'Fee Breakdown',
      icon: 'mdi:format-list-bulleted',
      help: 'Principal fees by fee head, with applied payments and pending balances.',
      content: <FeeTermsTable section="feeHeads" feeHeads={feeHeads} />,
    },
    ...(concessions?.length
      ? [
          {
            value: 'concessions',
            label: 'Concessions',
            icon: 'mdi:tag-outline',
            help: 'Approved concessions for this academic year after any reversals.',
            content: <ConcessionsCard concessions={concessions} embedded />,
          },
        ]
      : []),
    ...(charges?.length
      ? [
          {
            value: 'charges',
            label: 'Additional Charges',
            icon: 'mdi:receipt',
            help: 'Additional charges and late fees with their payments and outstanding balances.',
            content: <FeeTermsTable section="charges" charges={charges} />,
          },
        ]
      : []),
    ...(adjustmentTotal > 0 || adjustedHeads.length > 0
      ? [
          {
            value: 'adjustments',
            label: 'Adjustments',
            icon: 'mdi:swap-horizontal',
            help: 'Applied non-cash credits that reduce the net fee for this academic year.',
            content: (
              <DetailGrid>
                {adjustmentTotal > 0 && (
                  <DetailField
                    label="Applied credit"
                    value={formatNumber(adjustmentTotal, 'INR')}
                  />
                )}
                {adjustedHeads.map((head) => (
                  <DetailField
                    key={head.feeHeadId}
                    label={head.feeHeadName}
                    value={formatNumber(head.adjustmentCreditAmount, 'INR')}
                  />
                ))}
              </DetailGrid>
            ),
          },
        ]
      : []),
  ];
  const active = tabs.find(({ value }) => value === selected) ?? tabs[0];
  if (selected !== active.value) setSelected(active.value);

  return (
    <Stack spacing={1}>
      <Card
        component="section"
        aria-label="Student and fee summary"
        variant="outlined"
        sx={{ p: 1, borderRadius: 2, minWidth: 0, containerType: 'inline-size' }}
      >
        <Box
          sx={{
            display: 'grid',
            alignItems: 'center',
            gap: 1,
            '@container (min-width: 880px)': {
              gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 2.2fr)',
              gap: 2,
            },
          }}
        >
          <StudentFeesSummaryView student={student} />
          <Box
            sx={{
              minWidth: 0,
              pt: 1,
              borderTop: 1,
              borderColor: 'divider',
              '@container (min-width: 880px)': {
                pt: 0,
                pl: 2,
                borderTop: 0,
                borderLeft: 1,
                borderColor: 'divider',
              },
            }}
          >
            <FeeOverview
              total={overview?.totalFee ?? 0}
              paid={overview?.paidFee ?? 0}
              pending={overview?.pendingFee ?? 0}
              overdue={overview?.overdueFee ?? 0}
              concession={overview?.concessionAmount ?? 0}
              netFee={overview?.netFee}
              grossPaid={overview?.grossPaidAmount}
              refunded={overview?.refundedAmount}
              overpayment={overview?.overpaymentAmount}
              adjustment={adjustmentTotal}
            />
          </Box>
        </Box>
      </Card>
      <PaymentHistory payments={payments} compact />
      <Card
        component="section"
        aria-label="Fee details by category"
        variant="outlined"
        sx={{ minWidth: 0, borderRadius: 2, containerType: 'inline-size' }}
      >
        <Stack
          direction="row"
          alignItems="center"
          sx={{ borderBottom: 1, borderColor: 'divider', pr: 1 }}
        >
          <CustomTabs
            aria-label="Fee details by category"
            value={active.value}
            onChange={onChange}
            variant="scrollable"
            scrollButtons="auto"
            allowScrollButtonsMobile
            guardUnsavedChanges={false}
            slotProps={{ flexContainer: { gap: 1.5 } }}
            sx={{ flex: 1, minWidth: 0 }}
          >
            {tabs.map(({ value, label, icon }) => (
              <Tab
                key={value}
                value={value}
                label={label}
                icon={<Iconify icon={icon} width={20} aria-hidden />}
                iconPosition="start"
                id={`${id}-tab-${value}`}
                aria-controls={`${id}-panel-${value}`}
              />
            ))}
          </CustomTabs>
          <InfoTooltipIcon title={active.help} label={`${active.label} information`} />
        </Stack>
        {tabs.map(({ value, content }) => (
          <Box
            key={value}
            id={`${id}-panel-${value}`}
            role="tabpanel"
            aria-labelledby={`${id}-tab-${value}`}
            hidden={value !== active.value}
            tabIndex={0}
            sx={{ p: 1 }}
          >
            {content}
          </Box>
        ))}
      </Card>
    </Stack>
  );
}

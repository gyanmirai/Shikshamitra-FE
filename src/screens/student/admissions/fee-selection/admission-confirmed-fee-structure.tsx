import type { Ref, ReactNode } from 'react';
import type { AdmissionFeeSelection } from 'src/redux/student/admissions/admission-fee-selection-types';

import { fDateTime } from 'src/utils/format-time';
import { Box, Stack, Typography } from '@mui/material';

import { AdmissionDialogTitle } from '../admission-dialog-title';
import { AdmissionFeeHeads } from './admission-fee-selection-summary';
import { ADMISSION_DATE_TIME_FORMAT } from '../admission-date-formats';
import { AdmissionPaymentDisclosure } from './admission-payment-disclosure';

type Props = {
  selection: NonNullable<AdmissionFeeSelection['selection']>;
  ownerStageName?: string | null;
  isLocked: boolean;
  action?: ReactNode;
  children?: ReactNode;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  toggleRef?: Ref<HTMLButtonElement>;
};

export function AdmissionConfirmedFeeStructure({
  selection,
  ownerStageName,
  isLocked,
  action,

  children,
  expanded,
  onExpandedChange,
  toggleRef,
}: Props) {
  return (
    <AdmissionPaymentDisclosure
      title="Fee Structure"
      icon="mdi:file-document-outline"
      help="Review the confirmed fee heads, joining date, policies, and service dates."
      action={action}
      defaultExpanded={false}
      expanded={expanded}
      onExpandedChange={onExpandedChange}
      toggleRef={toggleRef}
      summary={
        <AdmissionFeeStructureSummary
          selection={selection}
          ownerStageName={ownerStageName}
          isLocked={isLocked}
        />
      }
    >
      <Stack spacing={2}>
        <AdmissionFeeHeads heads={selection.heads} currency={selection.currency} />
        {children}
      </Stack>
    </AdmissionPaymentDisclosure>
  );
}

export function AdmissionFeeStructureSummary({
  selection,
  ownerStageName,
  isLocked,
}: Pick<Props, 'selection' | 'ownerStageName' | 'isLocked'>) {
  const savedAt = fDateTime(selection.savedAt, ADMISSION_DATE_TIME_FORMAT);

  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
        <AdmissionDialogTitle
          title={`${selection.structureName} · Revision ${selection.revisionNumber}`}
          helpLabel="Fee Selection Details"
          helpText={`Fee structure confirmed ${savedAt}${ownerStageName ? ` in ${ownerStageName}` : ''}.${isLocked ? ' Payment has been recorded. The fee structure is locked. Ask Finance to review any adjustment or refund.' : ''}`}
        />
      </Typography>
    </Box>
  );
}

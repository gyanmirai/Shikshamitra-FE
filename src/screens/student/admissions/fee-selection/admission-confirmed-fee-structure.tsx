import type { ReactNode } from 'react';
import type { AdmissionFeeSelection } from 'src/redux/student/admissions/admission-fee-selection-types';

import { fDateTime } from 'src/utils/format-time';
import { Box, Stack, Typography } from '@mui/material';
import CustomAccordion from 'src/components/custom-accordian';

import { AdmissionDialogTitle } from '../admission-dialog-title';
import { AdmissionFeeHeads } from './admission-fee-selection-summary';
import { ADMISSION_DATE_TIME_FORMAT } from '../admission-date-formats';

type Props = {
  selection: NonNullable<AdmissionFeeSelection['selection']>;
  ownerStageName?: string | null;
  isLocked: boolean;
  action?: ReactNode;
};

export function AdmissionConfirmedFeeStructure({
  selection,
  ownerStageName,
  isLocked,
  action,
}: Props) {
  const savedAt = fDateTime(selection.savedAt, ADMISSION_DATE_TIME_FORMAT);

  return (
    <Stack spacing={1}>
      <Box sx={{ minWidth: 0 }}>
        <Typography component="h3" variant="caption" color="text.secondary">
          Confirmed Fee Structure
        </Typography>
        <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
          <AdmissionDialogTitle
            title={`${selection.structureName} · Revision ${selection.revisionNumber}`}
            helpLabel="Fee Selection Details"
            helpText={`Fee structure confirmed ${savedAt}${ownerStageName ? ` in ${ownerStageName}` : ''}.${isLocked ? ' Payment has been recorded. The fee structure is locked. Ask Finance to review any adjustment or refund.' : ''}`}
          />
        </Typography>
      </Box>
      <CustomAccordion
        title="View fee structure"
        content={
          <Stack spacing={1}>
            <Typography variant="body2" color="text.secondary">
              Finance uses these published charges, the joining date, and applicable policies to
              calculate the amount due.
            </Typography>
            <AdmissionFeeHeads heads={selection.heads} currency={selection.currency} />
            {action && <Box alignSelf="flex-start">{action}</Box>}
          </Stack>
        }
      />
    </Stack>
  );
}

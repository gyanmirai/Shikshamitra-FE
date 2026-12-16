import type { CompensationRevision } from 'src/redux/hr/compensation-revision-api';

import { memo } from 'react';
import { ExpandMore } from '@mui/icons-material';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import {
  Box,
  Chip,
  Paper,
  Accordion,
  Typography,
  AccordionDetails,
  AccordionSummary,
} from '@mui/material';

import { contractLabel } from './salary-structure-builder-utils';
import { formatPayrollMonth } from '../setting/esi-statutory-utils';

type Props = {
  revisions: CompensationRevision[];
  currentRevision?: CompensationRevision;
};

export const SalaryRevisionHistory = memo(({
  revisions,
  currentRevision,
}: Props) => (
    <Accordion
      disableGutters
      elevation={0}
      sx={{ border: 1, borderColor: 'divider', '&:before': { display: 'none' } }}
    >
      <AccordionSummary expandIcon={<ExpandMore />}>
        <Box>
          <Typography variant="subtitle1">Salary history</Typography>
          <Typography variant="caption" color="text.secondary">
            {currentRevision
              ? `Current from ${formatPayrollMonth(currentRevision.effectiveMonth.slice(0, 7))}`
              : 'No effective salary'}{' '}
            · {revisions.filter((item) => item.isScheduled).length} scheduled
          </Typography>
        </Box>
      </AccordionSummary>
      <AccordionDetails>
        <Box display="grid" gap={1}>
          {revisions.map((revision) => (
            <Paper
              key={revision.id}
              variant="outlined"
              sx={{
                p: 1.5,
                display: 'flex',
                gap: 1.5,
                justifyContent: 'space-between',
                flexWrap: 'wrap',
              }}
            >
              <Box>
                <Typography variant="subtitle2">
                  Revision {revision.revisionNumber} -{' '}
                  {formatPayrollMonth(revision.effectiveMonth.slice(0, 7))}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Template version {revision.sourceSalaryTemplateVersion || 'Legacy'}
                </Typography>
              </Box>
              <Box display="flex" gap={1} alignItems="center">
                {revision.isCurrent ? <Chip size="small" color="success" label="Current" /> : null}
                {revision.isScheduled ? <Chip size="small" color="info" label="Scheduled" /> : null}
                {revision.isCustomized ? (
                  <Chip size="small" color="warning" label="Customized" />
                ) : null}
                <Chip size="small" label={contractLabel(revision.status)} />
                <Typography fontWeight={700}>
                  {formatPayrollCurrency(revision.netSalary)}
                </Typography>
              </Box>
            </Paper>
          ))}
        </Box>
      </AccordionDetails>
    </Accordion>
  ));

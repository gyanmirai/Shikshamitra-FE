'use client';

import type { ReactNode } from 'react';

import { useId, useState } from 'react';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import CustomAccordion from 'src/components/custom-accordian';
import { Stack, Paper, Typography, AccordionSummary } from '@mui/material';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';

interface Props {
  title: string;
  helpText?: string;
  helpLabel?: string;
  children: ReactNode;
  expanded?: boolean;
  onChange?: () => void;
  defaultExpanded?: boolean;
  compact?: boolean;
}

export default function VersionHistorySection({
  title,
  helpText,
  helpLabel = `${title} information`,
  children,
  expanded,
  onChange,
  defaultExpanded = false,
  compact = false,
}: Props) {
  const id = useId();
  const [internalExpanded, setInternalExpanded] = useState(defaultExpanded);
  const isExpanded = expanded ?? internalExpanded;
  const padding = compact ? 1.25 : { xs: 1.5, sm: 2 };

  return (
    <Paper
      variant="outlined"
      sx={{
        borderRadius: 2,
        overflow: 'hidden',
        '& > .MuiAccordion-root': { m: 0, borderRadius: 0 },
        [`& [id="${id}-content"] > .MuiAccordionDetails-root`]: {
          px: padding,
          pb: padding,
          pt: 0,
          color: 'text.primary',
        },
      }}
    >
      <CustomAccordion
        title={title}
        expanded={isExpanded}
        onChange={onChange ?? (() => setInternalExpanded((value) => !value))}
        summary={
          <Stack
            id={`${id}-header`}
            aria-labelledby={`${id}-title`}
            aria-controls={`${id}-content`}
            direction="row"
            alignItems="center"
            sx={{
              position: 'relative',
              pl: padding,
              pr: 4,
              '& > .MuiIconButton-root': { zIndex: 1 },
            }}
          >
            <AccordionSummary
              aria-controls={`${id}-content`}
              aria-labelledby={`${id}-title`}
              expandIcon={<ExpandMoreIcon sx={{ fontSize: 18 }} />}
              sx={{
                alignSelf: 'stretch',
                position: 'static',
                minWidth: 0,
                p: 0,
                ...(helpText && {
                  width: 'auto',
                  // Keep the toggle's click area across the header while the help sits by the title.
                  '&::before': { content: '""', position: 'absolute', inset: 0 },
                }),
                minHeight: 44,
                '&.Mui-expanded': { minHeight: 44 },
                '& .MuiAccordionSummary-content': {
                  alignItems: 'center',
                  my: 0,
                  '&.Mui-expanded': { my: 0 },
                },
                '& .MuiAccordionSummary-expandIconWrapper': {
                  position: 'absolute',
                  right: { xs: 12, sm: 16 },
                },
              }}
            >
              <Typography
                id={`${id}-title`}
                variant="subtitle1"
                component="h3"
                color="text.primary"
                sx={{ overflowWrap: 'anywhere' }}
              >
                {title}
              </Typography>
            </AccordionSummary>
            {helpText && <InfoTooltipIcon title={helpText} label={helpLabel} compact nearIcon />}
          </Stack>
        }
        content={isExpanded ? children : null}
      />
    </Paper>
  );
}

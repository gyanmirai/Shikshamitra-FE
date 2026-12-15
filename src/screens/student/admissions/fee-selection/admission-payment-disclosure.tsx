import type { Ref, ReactNode } from 'react';

import { useId, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import CustomAccordion from 'src/components/custom-accordian';
import { FormSectionHeader } from 'src/components/form-section-card';
import { Box, Stack, Paper, Tooltip, IconButton } from '@mui/material';

export function AdmissionPaymentDisclosure({
  title,
  icon,
  help,
  summary,
  action,
  children,
  defaultExpanded = true,
  expanded: controlledExpanded,
  onExpandedChange,
  toggleRef,
}: {
  title: string;
  icon: string;
  help?: string;
  summary?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  defaultExpanded?: boolean;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  toggleRef?: Ref<HTMLButtonElement>;
}) {
  const [localExpanded, setLocalExpanded] = useState(defaultExpanded);
  const expanded = controlledExpanded ?? localExpanded;
  const id = useId();
  const contentId = `${id}-content`;
  const toggleLabel = `${expanded ? 'Collapse' : 'Expand'} ${title}`;

  return (
    <Paper
      component="section"
      aria-label={title}
      variant="outlined"
      sx={{ minWidth: 0, borderRadius: 2, overflow: 'hidden' }}
    >
      <CustomAccordion
        title={title}
        expanded={expanded}
        summary={
          <Stack
            id={`${id}-summary`}
            role="group"
            aria-label={`${title} details`}
            aria-controls={contentId}
            spacing={0.5}
            sx={{ p: { xs: 1.5, sm: 2 } }}
          >
            <FormSectionHeader
              title={title}
              titleTypographyProps={{ component: 'h3', color: 'text.primary' }}
              icon={icon}
              iconSize={16}
              iconContainerSize={28}
              descriptionTooltip={help}
              action={
                <Stack direction="row" alignItems="center" spacing={1}>
                  {action}
                  <Tooltip title={toggleLabel}>
                    <IconButton
                      ref={toggleRef}
                      size="small"
                      aria-label={toggleLabel}
                      aria-expanded={expanded}
                      aria-controls={contentId}
                      onClick={() => {
                        setLocalExpanded(!expanded);
                        onExpandedChange?.(!expanded);
                      }}
                    >
                      <Iconify
                        icon={expanded ? 'mdi:chevron-up' : 'mdi:chevron-down'}
                        aria-hidden
                      />
                    </IconButton>
                  </Tooltip>
                </Stack>
              }
            />
            {summary}
          </Stack>
        }
        content={
          <Box sx={{ px: { xs: 0.5, sm: 1 }, pb: { xs: 0.5, sm: 1 }, color: 'text.primary' }}>
            {children}
          </Box>
        }
      />
    </Paper>
  );
}

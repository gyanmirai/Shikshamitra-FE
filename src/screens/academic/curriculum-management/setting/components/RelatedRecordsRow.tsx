import { useId, useState } from 'react';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import CustomAccordion from 'src/components/custom-accordian';
import { Box, Chip, Stack, Typography, AccordionSummary } from '@mui/material';

interface RelatedRecordsRowProps {
  title: string;
  labels: string[];
}

export function RelatedRecordsRow({ title, labels }: RelatedRecordsRowProps) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const previewLabels = labels.slice(0, 2);
  const remainingCount = labels.length - previewLabels.length;

  return (
    <CustomAccordion
      title={title}
      expanded={expanded}
      onChange={() => setExpanded((current) => !current)}
      summary={
        <AccordionSummary
          id={`${id}-heading`}
          aria-controls={`${id}-content`}
          aria-label={`${title} (${labels.length})`}
          expandIcon={<Iconify icon="mdi:chevron-down" width={18} aria-hidden />}
          sx={{
            px: 0,
            gap: 1,
            minHeight: 44,
            '&.Mui-expanded': { minHeight: 44 },
            '&.Mui-focusVisible': { bgcolor: 'action.focus' },
            '& .MuiAccordionSummary-content, & .MuiAccordionSummary-content.Mui-expanded': {
              minWidth: 0,
              my: 1,
            },
          }}
        >
          <Stack component="span" spacing={0.25} sx={{ flex: 1, minWidth: 0 }}>
            <Typography component="span" variant="subtitle2" color="text.primary">
              {title}
            </Typography>
            {!expanded && (
              <Typography
                component="span"
                variant="caption"
                color="text.secondary"
                sx={{ overflowWrap: 'anywhere' }}
              >
                {previewLabels.join(' · ')}
                {remainingCount > 0 && ` · +${remainingCount} more`}
              </Typography>
            )}
          </Stack>
          <Label sx={{ alignSelf: 'center', flexShrink: 0, ml: 1 }}>{labels.length}</Label>
        </AccordionSummary>
      }
      content={
        <Box
          component="ul"
          sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, listStyle: 'none', m: 0, p: 0 }}
        >
          {labels.map((label, index) => (
            <Box component="li" key={`${index}-${label}`} sx={{ minWidth: 0, maxWidth: '100%' }}>
              <Chip
                size="small"
                label={label}
                variant="outlined"
                sx={{
                  maxWidth: '100%',
                  height: 'auto',
                  minHeight: 24,
                  '& .MuiChip-label': { whiteSpace: 'normal', overflowWrap: 'anywhere' },
                }}
              />
            </Box>
          ))}
        </Box>
      }
    />
  );
}
